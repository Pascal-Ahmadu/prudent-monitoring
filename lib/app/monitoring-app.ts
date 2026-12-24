/**
 * The application service: every use case behind the three portals.
 * Depends only on the ports in ./ports.ts and the pure domain/access modules,
 * so it runs identically against the in-memory store (tests) and D1 (prod).
 */

import {
  canViewAuditLog,
  canViewReport,
  canViewTransaction,
  canWrite,
  investorsWithAccess,
  type Scope,
  scopeFor,
  visibleTransactions,
} from '@/lib/access/scope';
import { ALL_ALERT_RULES, evaluateAlertRules, PERFORMANCE_RULES } from '@/lib/domain/alerts';
import { portfolioSummary } from '@/lib/domain/portfolio';
import {
  estimatedGrossMargin,
  marketValueOfStockKobo,
  outstandingPrincipalKobo,
  priceExposure,
  procurementDeviation,
  totalRepaidKobo,
  verifiedActualVolume,
} from '@/lib/domain/transactions';
import type {
  Alert,
  AlertCandidate,
  AlertRule,
  AuditEntry,
  CommodityCode,
  MonitoringReport,
  ReportEventType,
  Session,
  Transaction,
} from '@/lib/domain/types';
import { KOBO_PER_NAIRA } from '@/lib/utils/money';
import {
  AccessDeniedError,
  type CreateMonitoringApp,
  InvalidTransitionError,
  type MarketPriceView,
  type MonitoringApp,
  NotFoundError,
  type TransactionMetrics,
  type TransactionView,
  ValidationError,
} from './contract';
import {
  amendReportSchema,
  draftReportPatchSchema,
  newEvidenceSchema,
  newInvesteeSchema,
  newUserSchema,
  newInvestorSchema,
  newMilestoneSchema,
  newRecommendationSchema,
  newRepaymentSchema,
  newReportSchema,
  newTransactionSchema,
  parseOrThrow,
  resolutionNoteSchema,
} from './validation';

const SYSTEM_ACTOR = 'system';
const STALE_AFTER_HOURS = 24;
const HOME_CURRENCY = 'NGN';

const byAt = <T extends { at: string }>(a: T, b: T) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0);

export const createMonitoringApp: CreateMonitoringApp = ({ store, clock, ids }) => {
  // ---------- access helpers ----------

  function requirePrudent(session: Session): Scope {
    const scope = scopeFor(session);
    if (!canWrite(scope)) throw new AccessDeniedError('Only Prudent staff can perform this action');
    return scope;
  }

  async function loadScopedTransaction(scope: Scope, transactionId: string): Promise<Transaction> {
    const t = await store.transactions.get(transactionId);
    if (!t || !canViewTransaction(scope, t)) throw new NotFoundError(`Transaction ${transactionId} not found`);
    return t;
  }

  async function loadReport(reportId: string): Promise<MonitoringReport> {
    const r = await store.reports.get(reportId);
    if (!r) throw new NotFoundError(`Report ${reportId} not found`);
    return r;
  }

  // ---------- audit and history ----------

  async function audit(actorUserId: string, action: string, entityType: string, entityId: string, details: Record<string, unknown> = {}) {
    await store.auditLog.insert({
      id: ids.next('audit'),
      actorUserId,
      action,
      entityType,
      entityId,
      at: clock.now(),
      details,
    });
  }

  async function reportEvent(reportId: string, type: ReportEventType, version: number, actorUserId: string, note: string | null = null) {
    await store.reportEvents.insert({ id: ids.next('rev'), reportId, type, version, actorUserId, at: clock.now(), note });
  }

  // ---------- market data ----------

  async function latestMarketPrice(commodity: CommodityCode): Promise<MarketPriceView | null> {
    const snapshots = await store.priceSnapshots.where({ commodity });
    if (snapshots.length === 0) return null;
    const latest = snapshots.reduce((best, s) => (s.fetchedAt > best.fetchedAt ? s : best));

    let rate = 1;
    if (latest.currency !== HOME_CURRENCY) {
      const rates = (await store.fxRates.where({ base: latest.currency, quote: HOME_CURRENCY })).sort((a, b) =>
        a.fetchedAt < b.fetchedAt ? 1 : -1,
      );
      if (rates.length === 0) return null;
      rate = rates[0].rate;
    }

    const ageHours = (Date.parse(clock.now()) - Date.parse(latest.fetchedAt)) / 3_600_000;
    return {
      pricePerUnitKobo: Math.round(latest.pricePerUnit * rate * KOBO_PER_NAIRA),
      quotedPrice: latest.pricePerUnit,
      quotedCurrency: latest.currency,
      unit: latest.unit,
      source: latest.source,
      fetchedAt: latest.fetchedAt,
      isSimulated: latest.isSimulated,
      isStale: ageHours > STALE_AFTER_HOURS,
    };
  }

  // ---------- risk evaluation ----------

  async function raiseAlerts(transaction: Transaction, rules: readonly AlertRule[], actorUserId: string): Promise<Alert[]> {
    const [reports, milestones, existing, market] = await Promise.all([
      store.reports.where({ transactionId: transaction.id }),
      store.milestones.where({ transactionId: transaction.id }),
      store.alerts.where({ transactionId: transaction.id }),
      latestMarketPrice(transaction.commodity),
    ]);

    const candidates: AlertCandidate[] = evaluateAlertRules({
      transaction,
      reports,
      milestones,
      marketPrice: market ? { pricePerUnitKobo: market.pricePerUnitKobo, fetchedAt: market.fetchedAt, isSimulated: market.isSimulated } : null,
      existingOpenAlerts: existing,
      now: clock.now(),
      staleAfterHours: STALE_AFTER_HOURS,
      rules,
    });

    const raised: Alert[] = [];
    for (const c of candidates) {
      const alert = await store.alerts.insert({
        id: ids.next('alert'),
        transactionId: c.transactionId,
        rule: c.rule,
        severity: c.severity,
        status: 'open',
        message: c.message,
        data: c.data,
        createdAt: clock.now(),
        resolvedAt: null,
        resolutionNote: null,
      });
      await audit(actorUserId, 'alert.raised', 'alert', alert.id, { transactionId: alert.transactionId, rule: alert.rule, severity: alert.severity });
      raised.push(alert);
    }
    return raised;
  }

  // ---------- views ----------

  async function buildView(scope: Scope, transaction: Transaction): Promise<TransactionView> {
    const [investee, investor, milestones, allReports, repayments, alerts, recommendations, marketPrice] = await Promise.all([
      store.investees.get(transaction.investeeId),
      store.investors.get(transaction.investorId),
      store.milestones.where({ transactionId: transaction.id }),
      store.reports.where({ transactionId: transaction.id }),
      store.repayments.where({ transactionId: transaction.id }),
      store.alerts.where({ transactionId: transaction.id }),
      store.recommendations.where({ transactionId: transaction.id }),
      latestMarketPrice(transaction.commodity),
    ]);
    if (!investee || !investor) throw new NotFoundError(`Parties missing on transaction ${transaction.id}`);

    const reports = allReports.filter((r) => canViewReport(scope, r, transaction));
    const evidence = (await Promise.all(reports.map((r) => store.evidence.where({ reportId: r.id })))).flat();

    const verified = verifiedActualVolume(allReports);
    const marketKobo = marketPrice?.pricePerUnitKobo ?? null;
    const metrics: TransactionMetrics = {
      totalRepaidKobo: totalRepaidKobo(transaction, repayments),
      outstandingPrincipalKobo: outstandingPrincipalKobo(transaction, repayments),
      verifiedActualVolume: verified,
      procurementDeviation: procurementDeviation(transaction.expectedVolume, verified),
      estimatedGrossMargin: estimatedGrossMargin(transaction),
      priceExposure: priceExposure(transaction.projectedSellingPricePerUnitKobo, marketKobo),
      marketValueOfStockKobo: marketValueOfStockKobo(verified, marketKobo),
    };

    return {
      transaction,
      investee,
      investor,
      metrics,
      milestones: milestones.sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1)),
      reports: reports.sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)),
      evidence,
      repayments: repayments.sort((a, b) => (a.paidAt < b.paidAt ? -1 : 1)),
      alerts: alerts.sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)),
      recommendations: recommendations.sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)),
      marketPrice,
    };
  }

  async function scopedViews(scope: Scope): Promise<{ transactions: Transaction[]; views: TransactionView[] }> {
    const transactions = visibleTransactions(scope, await store.transactions.all());
    const views = await Promise.all(transactions.map((t) => buildView(scope, t)));
    return { transactions, views };
  }

  // ---------- the app ----------

  const app: MonitoringApp = {
    async createInvestor(session, input) {
      requirePrudent(session);
      const data = parseOrThrow(newInvestorSchema, input);
      const investor = await store.investors.insert({ id: ids.next('inv'), ...data });
      await audit(session.userId, 'investor.created', 'investor', investor.id, { name: investor.name });
      return investor;
    },

    async createInvestee(session, input) {
      requirePrudent(session);
      const data = parseOrThrow(newInvesteeSchema, input);
      const investee = await store.investees.insert({ id: ids.next('ivt'), ...data });
      await audit(session.userId, 'investee.created', 'investee', investee.id, { name: investee.name });
      return investee;
    },

    async createUser(session, input) {
      requirePrudent(session);
      const data = parseOrThrow(newUserSchema, input);
      const issues: string[] = [];
      let partyId: string | null = null;
      if (data.role === 'prudent') {
        if (data.partyId) issues.push('partyId: Prudent staff do not belong to a party');
      } else if (!data.partyId) {
        issues.push(`partyId: ${data.role === 'investor' ? 'An investor' : 'An investee'} user needs a party`);
      } else {
        const party = data.role === 'investor' ? await store.investors.get(data.partyId) : await store.investees.get(data.partyId);
        if (!party) issues.push(`partyId: Unknown ${data.role} "${data.partyId}"`);
        partyId = data.partyId;
      }
      if ((await store.users.where({ email: data.email })).length > 0) issues.push('email: That email already has a login');
      if (issues.length > 0) throw new ValidationError('Invalid user', issues);
      const user = await store.users.insert({ id: ids.next('u'), email: data.email, name: data.name, role: data.role, partyId });
      await audit(session.userId, 'user.created', 'user', user.id, { email: user.email, role: user.role, partyId });
      return user;
    },

    async createTransaction(session, input) {
      requirePrudent(session);
      const data = parseOrThrow(newTransactionSchema, input);
      const [investee, investor] = await Promise.all([store.investees.get(data.investeeId), store.investors.get(data.investorId)]);
      const issues: string[] = [];
      if (!investee) issues.push(`investeeId: unknown investee ${data.investeeId}`);
      if (!investor) issues.push(`investorId: unknown investor ${data.investorId}`);
      if (issues.length) throw new ValidationError('Invalid input', issues);

      const transaction = await store.transactions.insert({ id: ids.next('txn'), ...data });
      await audit(session.userId, 'transaction.created', 'transaction', transaction.id, {
        investeeId: transaction.investeeId,
        investorId: transaction.investorId,
        commodity: transaction.commodity,
        capitalDeployedKobo: transaction.capitalDeployedKobo,
      });
      return transaction;
    },

    async assignInvestor(session, transactionId, investorId) {
      const scope = requirePrudent(session);
      const transaction = await loadScopedTransaction(scope, transactionId);
      const investor = await store.investors.get(investorId);
      if (!investor) throw new ValidationError('Invalid input', [`investorId: unknown investor ${investorId}`]);
      const updated = await store.transactions.update(transaction.id, { investorId });
      await audit(session.userId, 'transaction.investor_assigned', 'transaction', transaction.id, {
        from: transaction.investorId,
        to: investorId,
      });
      return updated;
    },

    async addMilestone(session, input) {
      const scope = requirePrudent(session);
      const data = parseOrThrow(newMilestoneSchema, input);
      await loadScopedTransaction(scope, data.transactionId);
      const milestone = await store.milestones.insert({ id: ids.next('ms'), ...data, status: 'pending' });
      await audit(session.userId, 'milestone.created', 'milestone', milestone.id, { transactionId: data.transactionId, title: data.title });
      return milestone;
    },

    async completeMilestone(session, milestoneId) {
      requirePrudent(session);
      const milestone = await store.milestones.get(milestoneId);
      if (!milestone) throw new NotFoundError(`Milestone ${milestoneId} not found`);
      if (milestone.status === 'done') throw new InvalidTransitionError('Milestone is already complete');
      const updated = await store.milestones.update(milestoneId, { status: 'done' });
      await audit(session.userId, 'milestone.completed', 'milestone', milestoneId, { transactionId: milestone.transactionId });
      return updated;
    },

    async createDraftReport(session, input) {
      const scope = requirePrudent(session);
      const data = parseOrThrow(newReportSchema, input);
      await loadScopedTransaction(scope, data.transactionId);
      const now = clock.now();
      const report = await store.reports.insert({
        id: ids.next('rpt'),
        transactionId: data.transactionId,
        status: 'draft',
        title: data.title,
        narrative: data.narrative,
        verifiedActualVolume: data.verifiedActualVolume,
        observedMetrics: data.observedMetrics,
        version: 1,
        createdAt: now,
        createdBy: session.userId,
        verifiedAt: null,
        verifiedBy: null,
        publishedAt: null,
        publishedBy: null,
      });
      await reportEvent(report.id, 'created', 1, session.userId);
      await audit(session.userId, 'report.created', 'report', report.id, { transactionId: report.transactionId });
      return report;
    },

    async updateDraftReport(session, reportId, patch) {
      requirePrudent(session);
      const data = parseOrThrow(draftReportPatchSchema, patch);
      const report = await loadReport(reportId);
      if (report.status !== 'draft') {
        throw new InvalidTransitionError(`Only draft reports can be edited; this report is ${report.status}`);
      }
      const updated = await store.reports.update(reportId, data);
      await audit(session.userId, 'report.updated', 'report', reportId, { fields: Object.keys(data) });
      return updated;
    },

    async addEvidence(session, input) {
      requirePrudent(session);
      const data = parseOrThrow(newEvidenceSchema, input);
      const report = await loadReport(data.reportId);
      const evidence = await store.evidence.insert({
        id: ids.next('ev'),
        ...data,
        uploadedAt: clock.now(),
        uploadedBy: session.userId,
      });
      // Evidence does not change the findings, so a published report keeps its version; the
      // addition is still part of the report's traceable history, recorded as an amendment event.
      if (report.status === 'published') {
        await reportEvent(report.id, 'amended', report.version, session.userId, `Evidence attached: ${data.fileName}`);
      }
      await audit(session.userId, 'evidence.added', 'evidence', evidence.id, { reportId: report.id, fileName: data.fileName, reportStatus: report.status });
      return evidence;
    },

    async verifyReport(session, reportId) {
      requirePrudent(session);
      const report = await loadReport(reportId);
      if (report.status !== 'draft') {
        throw new InvalidTransitionError(`Only draft reports can be verified; this report is ${report.status}`);
      }
      const now = clock.now();
      const updated = await store.reports.update(reportId, { status: 'verified', verifiedAt: now, verifiedBy: session.userId });
      await reportEvent(reportId, 'verified', report.version, session.userId);
      await audit(session.userId, 'report.verified', 'report', reportId, { transactionId: report.transactionId });
      return updated;
    },

    async publishReport(session, reportId) {
      requirePrudent(session);
      const report = await loadReport(reportId);
      if (report.status !== 'verified') {
        throw new InvalidTransitionError(`Only verified reports can be published; this report is ${report.status}`);
      }
      const now = clock.now();
      const updated = await store.reports.update(reportId, { status: 'published', publishedAt: now, publishedBy: session.userId });
      await reportEvent(reportId, 'published', report.version, session.userId);
      await audit(session.userId, 'report.published', 'report', reportId, { transactionId: report.transactionId });

      const transaction = await store.transactions.get(report.transactionId);
      const alertsRaised = transaction ? await raiseAlerts(transaction, PERFORMANCE_RULES, session.userId) : [];
      return { report: updated, alertsRaised };
    },

    async amendPublishedReport(session, reportId, input) {
      requirePrudent(session);
      const data = parseOrThrow(amendReportSchema, input);
      const report = await loadReport(reportId);
      if (report.status !== 'published') {
        throw new InvalidTransitionError(`Only published reports can be amended; this report is ${report.status}`);
      }
      const version = report.version + 1;
      const updated = await store.reports.update(reportId, { narrative: data.narrative, version });
      await reportEvent(reportId, 'amended', version, session.userId, data.note);
      await audit(session.userId, 'report.amended', 'report', reportId, { transactionId: report.transactionId, version, note: data.note });
      return updated;
    },

    async recordRepayment(session, input) {
      const scope = requirePrudent(session);
      const data = parseOrThrow(newRepaymentSchema, input);
      const transaction = await loadScopedTransaction(scope, data.transactionId);
      const outstanding = outstandingPrincipalKobo(transaction, await store.repayments.where({ transactionId: transaction.id }));
      if (data.amountKobo > outstanding) {
        throw new ValidationError('Invalid input', [`amountKobo: repayment ${data.amountKobo} exceeds outstanding principal ${outstanding}`]);
      }
      const repayment = await store.repayments.insert({ id: ids.next('rep'), ...data });
      await audit(session.userId, 'repayment.recorded', 'repayment', repayment.id, {
        transactionId: transaction.id,
        amountKobo: data.amountKobo,
        outstandingAfterKobo: outstanding - data.amountKobo,
      });
      return repayment;
    },

    async recordRecommendation(session, input) {
      const scope = requirePrudent(session);
      const data = parseOrThrow(newRecommendationSchema, input);
      const transaction = await loadScopedTransaction(scope, data.transactionId);
      if (data.alertId) {
        const alert = await store.alerts.get(data.alertId);
        if (!alert || alert.transactionId !== transaction.id) {
          throw new ValidationError('Invalid input', ['alertId: alert does not belong to this transaction']);
        }
      }
      const recommendation = await store.recommendations.insert({
        id: ids.next('rec'),
        transactionId: transaction.id,
        alertId: data.alertId,
        text: data.text,
        createdAt: clock.now(),
        createdBy: session.userId,
      });
      await audit(session.userId, 'recommendation.recorded', 'recommendation', recommendation.id, {
        transactionId: transaction.id,
        alertId: data.alertId,
      });
      return recommendation;
    },

    async acknowledgeAlert(session, alertId) {
      requirePrudent(session);
      const alert = await store.alerts.get(alertId);
      if (!alert) throw new NotFoundError(`Alert ${alertId} not found`);
      if (alert.status !== 'open') throw new InvalidTransitionError(`Only open alerts can be acknowledged; this alert is ${alert.status}`);
      const updated = await store.alerts.update(alertId, { status: 'acknowledged' });
      await audit(session.userId, 'alert.acknowledged', 'alert', alertId, { transactionId: alert.transactionId });
      return updated;
    },

    async resolveAlert(session, alertId, note) {
      requirePrudent(session);
      const resolutionNote = parseOrThrow(resolutionNoteSchema, note);
      const alert = await store.alerts.get(alertId);
      if (!alert) throw new NotFoundError(`Alert ${alertId} not found`);
      if (alert.status === 'resolved') throw new InvalidTransitionError('Alert is already resolved');
      const updated = await store.alerts.update(alertId, { status: 'resolved', resolvedAt: clock.now(), resolutionNote });
      await audit(session.userId, 'alert.resolved', 'alert', alertId, { transactionId: alert.transactionId, note: resolutionNote });
      return updated;
    },

    async evaluateRisks() {
      const transactions = await store.transactions.all();
      const raised: Alert[] = [];
      for (const t of transactions) {
        raised.push(...(await raiseAlerts(t, ALL_ALERT_RULES, SYSTEM_ACTOR)));
      }
      return raised;
    },

    async listTransactions(session) {
      const { views } = await scopedViews(scopeFor(session));
      return views;
    },

    async getTransaction(session, transactionId) {
      const scope = scopeFor(session);
      return buildView(scope, await loadScopedTransaction(scope, transactionId));
    },

    async getInvestorDashboard(session) {
      const scope = scopeFor(session);
      if (scope.kind !== 'investor') throw new AccessDeniedError('Investor dashboard is only available to investors');
      const investor = await store.investors.get(scope.investorId);
      if (!investor) throw new NotFoundError('Investor not found');
      const { transactions, views } = await scopedViews(scope);
      const repayments = (await Promise.all(transactions.map((t) => store.repayments.where({ transactionId: t.id })))).flat();
      return {
        investor,
        summary: portfolioSummary(transactions, repayments),
        transactions: views,
        openAlerts: views.flatMap((v) => v.alerts).filter((a) => a.status !== 'resolved'),
      };
    },

    async getInvesteeDashboard(session) {
      const scope = scopeFor(session);
      if (scope.kind !== 'investee') throw new AccessDeniedError('Investee dashboard is only available to investees');
      const investee = await store.investees.get(scope.investeeId);
      if (!investee) throw new NotFoundError('Investee not found');
      const { transactions, views } = await scopedViews(scope);
      const investorIds = investorsWithAccess(scope, transactions);
      const investors = (await Promise.all(investorIds.map((id) => store.investors.get(id)))).filter(
        (i): i is NonNullable<typeof i> => i !== null,
      );
      return {
        investee,
        transactions: views,
        totalOutstandingKobo: views.reduce((sum, v) => sum + v.metrics.outstandingPrincipalKobo, 0),
        openAlerts: views.flatMap((v) => v.alerts).filter((a) => a.status !== 'resolved'),
        investorsWithAccess: investors,
      };
    },

    async getReportHistory(session, reportId) {
      const scope = scopeFor(session);
      const report = await loadReport(reportId);
      const transaction = await store.transactions.get(report.transactionId);
      if (!transaction || !canViewReport(scope, report, transaction)) throw new NotFoundError(`Report ${reportId} not found`);
      return (await store.reportEvents.where({ reportId })).sort(byAt);
    },

    async listAlerts(session) {
      const scope = scopeFor(session);
      const all = await store.alerts.all();
      if (scope.kind === 'prudent') return all.sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
      const visibleIds = new Set(visibleTransactions(scope, await store.transactions.all()).map((t) => t.id));
      return all.filter((a) => visibleIds.has(a.transactionId)).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
    },

    async listAuditLog(session) {
      if (!canViewAuditLog(scopeFor(session))) throw new AccessDeniedError('Only Prudent staff can read the audit log');
      const entries: AuditEntry[] = await store.auditLog.all();
      return entries.sort(byAt);
    },
  };

  return app;
};
