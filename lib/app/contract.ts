/**
 * The application-layer contract: every use case the portals need, expressed
 * without HTTP, React or a database. `lib/app/monitoring-app.ts` implements
 * it against the ports in `./ports.ts`. The BDD suite in tests/bdd drives this
 * contract directly through in-memory ports.
 *
 * Conventions
 * - Every method takes the caller's Session first and enforces access itself.
 * - Writes are Prudent-only and throw AccessDeniedError otherwise.
 * - Out-of-scope reads throw NotFoundError, so existence is never leaked.
 * - Bad input throws ValidationError; illegal state changes throw InvalidTransitionError.
 * - Every successful write appends an AuditEntry.
 * - publishReport re-evaluates the performance rules whose inputs it changes
 *   (procurement_shortfall) for that transaction. Repayments change no rule
 *   input, so they do not evaluate. evaluateRisks() is the scheduled path:
 *   all rules (including milestone_overdue and the market rules) across all
 *   transactions.
 */

import type { PortfolioSummary } from '@/lib/domain/portfolio';
import type {
  Alert,
  AuditEntry,
  CommodityCode,
  Evidence,
  InvesteeProfile,
  InvestorProfile,
  Kobo,
  Milestone,
  MonitoringReport,
  ObservedMetric,
  Recommendation,
  Repayment,
  ReportEvent,
  Role,
  Session,
  Transaction,
  User,
} from '@/lib/domain/types';
import type { Clock, IdGenerator, Store } from './ports';

// ---------- Errors ----------

export class AppError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class AccessDeniedError extends AppError {
  constructor(message = 'Access denied') {
    super(message, 'ACCESS_DENIED');
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Not found') {
    super(message, 'NOT_FOUND');
  }
}

export class ValidationError extends AppError {
  constructor(
    message = 'Invalid input',
    public readonly issues: string[] = [],
  ) {
    super(message, 'VALIDATION');
  }
}

export class InvalidTransitionError extends AppError {
  constructor(message = 'Invalid state transition') {
    super(message, 'INVALID_TRANSITION');
  }
}

// ---------- Inputs ----------

export interface NewInvestorInput {
  name: string;
}

export interface NewInvesteeInput {
  name: string;
  sector: string;
}

/**
 * A portal login. Investors and investees must belong to an existing party
 * of the matching kind; Prudent staff have no party. Credentials are set by
 * the auth service after the user exists, so the app layer never sees a
 * password.
 */
export interface NewUserInput {
  email: string;
  name: string;
  role: Role;
  partyId?: string | null;
}

export interface NewTransactionInput {
  investeeId: string;
  investorId: string;
  commodity: CommodityCode;
  sector: string;
  startDate: string;
  endDate: string;
  capitalDeployedKobo: Kobo;
  expectedVolume: number;
  volumeUnit: string;
  procurementPricePerUnitKobo: Kobo;
  projectedSellingPricePerUnitKobo: Kobo;
  /** Defaults to 0.1 (10%). */
  deviationThreshold?: number;
}

export interface NewMilestoneInput {
  transactionId: string;
  title: string;
  /** YYYY-MM-DD */
  dueDate: string;
  /** What the milestone should reach, in words. */
  expectedValue?: string | null;
}

export interface NewReportInput {
  transactionId: string;
  title: string;
  narrative: string;
  verifiedActualVolume?: number | null;
  observedMetrics?: ObservedMetric[];
}

export type DraftReportPatch = Partial<Pick<NewReportInput, 'title' | 'narrative' | 'verifiedActualVolume' | 'observedMetrics'>>;

export interface AmendReportInput {
  narrative: string;
  /** Why the published record is being changed. Stored on the 'amended' event. */
  note: string;
}

export interface NewEvidenceInput {
  reportId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  /** Object key the upload adapter stored the file under. */
  storageKey: string;
}

export interface NewRepaymentInput {
  transactionId: string;
  amountKobo: Kobo;
  /** ISO 8601 */
  paidAt: string;
}

export interface NewRecommendationInput {
  transactionId: string;
  alertId?: string | null;
  text: string;
}

// ---------- Views ----------

export interface TransactionMetrics {
  totalRepaidKobo: Kobo;
  outstandingPrincipalKobo: Kobo;
  verifiedActualVolume: number | null;
  /** Fraction; 0.2 means a 20% shortfall. Null when no volume is verified. */
  procurementDeviation: number | null;
  estimatedGrossMargin: number;
  /** Fraction relative to projected selling price. Null without a market price. */
  priceExposure: number | null;
  marketValueOfStockKobo: Kobo | null;
}

export interface MarketPriceView {
  pricePerUnitKobo: Kobo;
  /** Original quote, before conversion. */
  quotedPrice: number;
  quotedCurrency: string;
  unit: string;
  source: string;
  fetchedAt: string;
  isSimulated: boolean;
  isStale: boolean;
}

export interface TransactionView {
  transaction: Transaction;
  investee: InvesteeProfile;
  investor: InvestorProfile;
  metrics: TransactionMetrics;
  milestones: Milestone[];
  /** Scoped: Prudent sees all statuses, everyone else only published. */
  reports: MonitoringReport[];
  /** Evidence belonging to the reports above. */
  evidence: Evidence[];
  repayments: Repayment[];
  alerts: Alert[];
  recommendations: Recommendation[];
  /** Null when no snapshot exists for the commodity. */
  marketPrice: MarketPriceView | null;
}

export interface InvestorDashboard {
  investor: InvestorProfile;
  summary: PortfolioSummary;
  transactions: TransactionView[];
  openAlerts: Alert[];
}

export interface InvesteeDashboard {
  investee: InvesteeProfile;
  transactions: TransactionView[];
  totalOutstandingKobo: Kobo;
  openAlerts: Alert[];
  investorsWithAccess: InvestorProfile[];
}

export interface PublishResult {
  report: MonitoringReport;
  alertsRaised: Alert[];
}

// ---------- The app ----------

export interface MonitoringApp {
  // Prudent-only writes
  createInvestor(session: Session, input: NewInvestorInput): Promise<InvestorProfile>;
  createInvestee(session: Session, input: NewInvesteeInput): Promise<InvesteeProfile>;
  createUser(session: Session, input: NewUserInput): Promise<User>;
  createTransaction(session: Session, input: NewTransactionInput): Promise<Transaction>;
  assignInvestor(session: Session, transactionId: string, investorId: string): Promise<Transaction>;
  addMilestone(session: Session, input: NewMilestoneInput): Promise<Milestone>;
  completeMilestone(session: Session, milestoneId: string): Promise<Milestone>;
  createDraftReport(session: Session, input: NewReportInput): Promise<MonitoringReport>;
  updateDraftReport(session: Session, reportId: string, patch: DraftReportPatch): Promise<MonitoringReport>;
  addEvidence(session: Session, input: NewEvidenceInput): Promise<Evidence>;
  verifyReport(session: Session, reportId: string): Promise<MonitoringReport>;
  publishReport(session: Session, reportId: string): Promise<PublishResult>;
  amendPublishedReport(session: Session, reportId: string, input: AmendReportInput): Promise<MonitoringReport>;
  recordRepayment(session: Session, input: NewRepaymentInput): Promise<Repayment>;
  recordRecommendation(session: Session, input: NewRecommendationInput): Promise<Recommendation>;
  acknowledgeAlert(session: Session, alertId: string): Promise<Alert>;
  resolveAlert(session: Session, alertId: string, note: string): Promise<Alert>;

  // Scheduled / system path (no session; audited as 'system')
  evaluateRisks(): Promise<Alert[]>;

  // Scoped reads
  listTransactions(session: Session): Promise<TransactionView[]>;
  getTransaction(session: Session, transactionId: string): Promise<TransactionView>;
  getInvestorDashboard(session: Session): Promise<InvestorDashboard>;
  getInvesteeDashboard(session: Session): Promise<InvesteeDashboard>;
  getReportHistory(session: Session, reportId: string): Promise<ReportEvent[]>;
  listAlerts(session: Session): Promise<Alert[]>;
  listAuditLog(session: Session): Promise<AuditEntry[]>;
}

export interface MonitoringAppDeps {
  store: Store;
  clock: Clock;
  ids: IdGenerator;
}

export type CreateMonitoringApp = (deps: MonitoringAppDeps) => MonitoringApp;

/** Evidence constraints, shared with the upload route so the UI and the app agree. */
export const EVIDENCE_MAX_BYTES = 10 * 1024 * 1024;
export const EVIDENCE_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const;
