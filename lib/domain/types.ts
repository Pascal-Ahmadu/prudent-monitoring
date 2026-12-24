/**
 * Framework-free domain contracts. These are the shapes the pure calculation
 * and rule functions in lib/domain operate on. The data layer maps DB rows
 * into these; nothing here imports Drizzle, Next, or React.
 */

/** Integer kobo. ₦1 = 100 kobo. Never store or compute money as floats. */
export type Kobo = number;

export type Role = 'prudent' | 'investor' | 'investee';

export type ReportStatus = 'draft' | 'verified' | 'published';

export type MilestoneStatus = 'pending' | 'done';

export type AlertSeverity = 'low' | 'medium' | 'high';

export type AlertStatus = 'open' | 'acknowledged' | 'resolved';

export type AlertRule =
  | 'procurement_shortfall'
  | 'milestone_overdue'
  | 'adverse_price_move'
  | 'stale_market_data';

export type CommodityCode = 'sesame' | 'soybeans' | 'lithium';

/** The authenticated principal. `partyId` is the investor or investee id; null for Prudent staff. */
export interface Session {
  userId: string;
  role: Role;
  partyId: string | null;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  partyId: string | null;
}

export interface InvestorProfile {
  id: string;
  name: string;
}

export interface InvesteeProfile {
  id: string;
  name: string;
  sector: string;
}

export interface Transaction {
  id: string;
  investeeId: string;
  investorId: string;
  commodity: CommodityCode;
  sector: string;
  /** ISO 8601 date (YYYY-MM-DD) */
  startDate: string;
  /** ISO 8601 date (YYYY-MM-DD) */
  endDate: string;
  /** Capital deployed by the investor, in kobo. */
  capitalDeployedKobo: Kobo;
  /** Expected procurement volume in `volumeUnit`. */
  expectedVolume: number;
  volumeUnit: string;
  /** Agreed procurement cost per unit, in kobo. */
  procurementPricePerUnitKobo: Kobo;
  /** Projected selling price per unit, in kobo. */
  projectedSellingPricePerUnitKobo: Kobo;
  /** Fraction, e.g. 0.1 for 10%. */
  deviationThreshold: number;
}

export interface Repayment {
  id: string;
  transactionId: string;
  amountKobo: Kobo;
  /** ISO 8601 */
  paidAt: string;
}

export interface ObservedMetric {
  label: string;
  value: string;
}

export interface MonitoringReport {
  id: string;
  transactionId: string;
  status: ReportStatus;
  title: string;
  narrative: string;
  /** Volume verified during the monitoring exercise, if recorded. */
  verifiedActualVolume: number | null;
  /** Other metrics observed on the visit (stock on hand, moisture, sale price achieved). */
  observedMetrics: ObservedMetric[];
  /** Incremented on every amendment after publication. Starts at 1. */
  version: number;
  /** ISO 8601 */
  createdAt: string;
  createdBy: string;
  verifiedAt: string | null;
  verifiedBy: string | null;
  /** ISO 8601, set only once published. */
  publishedAt: string | null;
  publishedBy: string | null;
}

export type ReportEventType = 'created' | 'verified' | 'published' | 'amended';

/** Traceable history of a report: who did what, when, and at which version. */
export interface ReportEvent {
  id: string;
  reportId: string;
  type: ReportEventType;
  version: number;
  actorUserId: string;
  /** ISO 8601 */
  at: string;
  note: string | null;
}

export interface Evidence {
  id: string;
  reportId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  /** Object key in blob storage (R2). Never a public URL. */
  storageKey: string;
  uploadedAt: string;
  uploadedBy: string;
}

export interface Recommendation {
  id: string;
  transactionId: string;
  /** Optional link to the alert this recommendation addresses. */
  alertId: string | null;
  text: string;
  createdAt: string;
  createdBy: string;
}

export interface AuditEntry {
  id: string;
  /** User id, or 'system' for scheduled jobs. */
  actorUserId: string;
  /** Dotted verb, e.g. 'transaction.created', 'report.published'. */
  action: string;
  entityType: string;
  entityId: string;
  /** ISO 8601 */
  at: string;
  details: Record<string, unknown>;
}

export interface FxRate {
  id: string;
  base: string;
  quote: string;
  rate: number;
  source: string;
  fetchedAt: string;
}

export interface Milestone {
  id: string;
  transactionId: string;
  title: string;
  /** ISO 8601 date (YYYY-MM-DD) */
  dueDate: string;
  /** What the milestone is expected to reach, in words, e.g. "100 MT procured". */
  expectedValue: string | null;
  status: MilestoneStatus;
}

export interface PriceSnapshot {
  id: string;
  commodity: CommodityCode;
  /** Price per `unit` in `currency`, as a decimal number (not kobo). */
  pricePerUnit: number;
  currency: string;
  unit: string;
  source: string;
  /** ISO 8601 */
  fetchedAt: string;
  isSimulated: boolean;
}

export interface Alert {
  id: string;
  transactionId: string;
  rule: AlertRule;
  severity: AlertSeverity;
  status: AlertStatus;
  message: string;
  /** Rule-specific numbers captured when the alert was raised. */
  data: Record<string, number | string | null>;
  /** ISO 8601 */
  createdAt: string;
  resolvedAt: string | null;
  resolutionNote: string | null;
}

/** A rule evaluation result that the data layer may persist as a new Alert. */
export interface AlertCandidate {
  transactionId: string;
  rule: AlertRule;
  severity: AlertSeverity;
  message: string;
  /** Rule-specific numbers for display and auditing. */
  data: Record<string, number | string | null>;
}
