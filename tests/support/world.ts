/**
 * Shared BDD world. Owns a fresh in-memory app per scenario and exposes small
 * helpers so step definitions stay one or two lines each.
 */

import { expect } from 'vitest';
import type { MonitoringApp, TransactionView } from '@/lib/app/contract';
import { createMonitoringApp } from '@/lib/app/monitoring-app';
import type { Alert, CommodityCode, MonitoringReport, Session } from '@/lib/domain/types';
import {
  INVESTEES,
  INVESTORS,
  KOBO_PER_NAIRA,
  MILESTONES,
  PRUDENT_USER,
  REPAYMENTS,
  REPORTS,
  SEED_NOW,
  TRANSACTIONS,
} from '@/lib/seed/sample-data';
import { createInMemoryStore, FixedClock, SequentialIds } from './in-memory-store';

export const naira = (n: number) => n * KOBO_PER_NAIRA;

type SampleKey = keyof typeof TRANSACTIONS;

const SAMPLE_BY_INVESTEE: Record<string, SampleKey> = {
  [INVESTEES.alpha.name]: 'alpha',
  [INVESTEES.horizon.name]: 'horizon',
  [INVESTEES.meridian.name]: 'meridian',
};

export class World {
  readonly clock = new FixedClock(SEED_NOW);
  readonly ids = new SequentialIds();
  readonly store = createInMemoryStore();
  readonly app: MonitoringApp = createMonitoringApp({ store: this.store, clock: this.clock, ids: this.ids });

  private readonly sessions = new Map<string, Session>();
  private readonly partyIds = new Map<string, string>();
  private readonly txnByInvestee = new Map<string, string>();

  currentTransactionId: string | null = null;
  currentReportId: string | null = null;
  currentAlertId: string | null = null;
  lastError: unknown = null;

  // ---------- actors ----------

  get prudent(): Session {
    return this.session('Prudent');
  }

  session(actor: string): Session {
    const s = this.sessions.get(actor);
    if (!s) throw new Error(`Unknown actor "${actor}"`);
    return s;
  }

  /** Party id for a display name, or a deliberately unknown id for names that do not exist. */
  party(name: string): string {
    return this.partyIds.get(name) ?? `unknown-${name.toLowerCase().replace(/\W+/g, '-')}`;
  }

  async addParties(): Promise<void> {
    await this.store.users.insert({
      id: PRUDENT_USER.id,
      email: PRUDENT_USER.email,
      name: PRUDENT_USER.name,
      role: 'prudent',
      partyId: null,
    });
    this.sessions.set('Prudent', { userId: PRUDENT_USER.id, role: 'prudent', partyId: null });

    for (const inv of Object.values(INVESTORS)) {
      const created = await this.app.createInvestor(this.prudent, { name: inv.name });
      this.partyIds.set(inv.name, created.id);
      const userId = `u-${created.id}`;
      await this.store.users.insert({ id: userId, email: `${created.id}@test`, name: inv.name, role: 'investor', partyId: created.id });
      this.sessions.set(inv.name, { userId, role: 'investor', partyId: created.id });
    }

    for (const ivt of Object.values(INVESTEES)) {
      const created = await this.app.createInvestee(this.prudent, { name: ivt.name, sector: ivt.sector });
      this.partyIds.set(ivt.name, created.id);
      const userId = `u-${created.id}`;
      await this.store.users.insert({ id: userId, email: `${created.id}@test`, name: ivt.name, role: 'investee', partyId: created.id });
      this.sessions.set(ivt.name, { userId, role: 'investee', partyId: created.id });
    }
  }

  /**
   * Loads the assessment's sample portfolio through the real use cases, so the
   * seeded state carries audit entries, report history and the Alpha alert.
   * Ends with the clock at SEED_NOW and exactly one open alert (Alpha shortfall).
   */
  async seedSampleData(): Promise<void> {
    await this.addParties();
    const investorName = (id: string) => Object.values(INVESTORS).find((i) => i.id === id)!.name;
    const investeeName = (id: string) => Object.values(INVESTEES).find((i) => i.id === id)!.name;

    for (const key of ['alpha', 'horizon', 'meridian'] as SampleKey[]) {
      const sample = TRANSACTIONS[key];
      this.clock.set(`${sample.startDate}T09:00:00Z`);
      const txn = await this.app.createTransaction(this.prudent, {
        investeeId: this.party(investeeName(sample.investeeId)),
        investorId: this.party(investorName(sample.investorId)),
        commodity: sample.commodity,
        sector: sample.sector,
        startDate: sample.startDate,
        endDate: sample.endDate,
        capitalDeployedKobo: sample.capitalDeployedKobo,
        expectedVolume: sample.expectedVolume,
        volumeUnit: sample.volumeUnit,
        procurementPricePerUnitKobo: sample.procurementPricePerUnitKobo,
        projectedSellingPricePerUnitKobo: sample.projectedSellingPricePerUnitKobo,
        deviationThreshold: sample.deviationThreshold,
      });
      this.txnByInvestee.set(investeeName(sample.investeeId), txn.id);

      for (const m of MILESTONES.filter((m) => m.transactionId === sample.id)) {
        const created = await this.app.addMilestone(this.prudent, { transactionId: txn.id, title: m.title, dueDate: m.dueDate });
        if (m.status === 'done') await this.app.completeMilestone(this.prudent, created.id);
      }

      for (const r of REPORTS.filter((r) => r.transactionId === sample.id)) {
        this.clock.set(r.createdAt);
        const draft = await this.app.createDraftReport(this.prudent, {
          transactionId: txn.id,
          title: r.title,
          narrative: r.narrative,
          verifiedActualVolume: r.verifiedActualVolume,
        });
        if (r.status === 'published') {
          this.clock.set(r.verifiedAt!);
          await this.app.verifyReport(this.prudent, draft.id);
          this.clock.set(r.publishedAt!);
          await this.app.publishReport(this.prudent, draft.id);
        }
      }

      for (const rep of REPAYMENTS.filter((r) => r.transactionId === sample.id)) {
        this.clock.set(rep.paidAt);
        await this.app.recordRepayment(this.prudent, { transactionId: txn.id, amountKobo: rep.amountKobo, paidAt: rep.paidAt });
      }
    }
    this.clock.set(SEED_NOW);
  }

  // ---------- transactions ----------

  /** Resolves a transaction by investee name (and makes it current) or returns the current one. */
  transactionOf(investeeName?: string): string {
    if (investeeName) {
      const id = this.txnByInvestee.get(investeeName);
      if (!id) throw new Error(`No transaction for "${investeeName}"`);
      this.currentTransactionId = id;
      return id;
    }
    if (!this.currentTransactionId) throw new Error('No current transaction');
    return this.currentTransactionId;
  }

  async createTransaction(
    commodity: string,
    investeeName: string,
    investorName: string,
    capitalNaira: number,
    expectedVolume: number,
    unit: string,
  ) {
    const sample = TRANSACTIONS[SAMPLE_BY_INVESTEE[investeeName] ?? 'alpha'];
    const txn = await this.app.createTransaction(this.prudent, {
      investeeId: this.party(investeeName),
      investorId: this.party(investorName),
      commodity: commodity as CommodityCode,
      sector: sample.sector,
      startDate: sample.startDate,
      endDate: sample.endDate,
      capitalDeployedKobo: naira(capitalNaira),
      expectedVolume,
      volumeUnit: unit,
      procurementPricePerUnitKobo: sample.procurementPricePerUnitKobo,
      projectedSellingPricePerUnitKobo: sample.projectedSellingPricePerUnitKobo,
    });
    this.currentTransactionId = txn.id;
    this.txnByInvestee.set(investeeName, txn.id);
    return txn;
  }

  /** Reproduces the workflow up to a given step for the Alpha sesame transaction. */
  async setupAlpha(opts: { milestones?: boolean; draftVolume?: number; evidenceCount?: number; publish?: boolean } = {}) {
    await this.createTransaction('sesame', INVESTEES.alpha.name, INVESTORS.investorA.name, 100_000_000, 100, 'MT');
    if (opts.milestones) {
      await this.addMilestone('Procurement complete', '2026-11-30');
      await this.addMilestone('Shipment to Lagos port', '2026-12-31');
    }
    if (opts.draftVolume !== undefined) {
      await this.createDraft('Field visit 1', opts.draftVolume);
      for (let i = 0; i < (opts.evidenceCount ?? 0); i++) {
        await this.attachEvidence(`evidence-${i + 1}.jpg`, 'image/jpeg');
      }
      if (opts.publish) {
        await this.verifyReport();
        await this.publishReport();
      }
    }
  }

  async addMilestone(title: string, dueDate: string, investeeName?: string) {
    return this.app.addMilestone(this.prudent, { transactionId: this.transactionOf(investeeName), title, dueDate });
  }

  // ---------- reports ----------

  get reportId(): string {
    if (!this.currentReportId) throw new Error('No current report');
    return this.currentReportId;
  }

  async createDraft(title: string, verifiedActualVolume: number | null, investeeName?: string, session = this.prudent) {
    const report = await this.app.createDraftReport(session, {
      transactionId: this.transactionOf(investeeName),
      title,
      narrative: `${title} narrative`,
      verifiedActualVolume,
    });
    this.currentReportId = report.id;
    return report;
  }

  async attachEvidence(fileName: string, contentType: string, sizeBytes = 256 * 1024) {
    return this.app.addEvidence(this.prudent, {
      reportId: this.reportId,
      fileName,
      contentType,
      sizeBytes,
      storageKey: `evidence/${this.reportId}/${fileName}`,
    });
  }

  async verifyReport() {
    return this.app.verifyReport(this.prudent, this.reportId);
  }

  async publishReport() {
    return this.app.publishReport(this.prudent, this.reportId);
  }

  async publishedReportOf(investeeName: string): Promise<MonitoringReport> {
    const view = await this.view('Prudent', investeeName);
    const published = view.reports.find((r) => r.status === 'published');
    if (!published) throw new Error(`No published report on ${investeeName}`);
    this.currentReportId = published.id;
    return published;
  }

  async history(): Promise<string[]> {
    const events = await this.app.getReportHistory(this.prudent, this.reportId);
    return events.map((e) => e.type);
  }

  // ---------- money ----------

  async recordRepayment(amountNaira: number, date: string, investeeName?: string, session = this.prudent) {
    return this.app.recordRepayment(session, {
      transactionId: this.transactionOf(investeeName),
      amountKobo: naira(amountNaira),
      paidAt: `${date}T10:00:00Z`,
    });
  }

  async exposureOf(investorName: string): Promise<number> {
    const d = await this.app.getInvestorDashboard(this.session(investorName));
    return d.summary.totalExposureKobo;
  }

  async obligationOf(investeeName: string): Promise<number> {
    const d = await this.app.getInvesteeDashboard(this.session(investeeName));
    return d.totalOutstandingKobo;
  }

  // ---------- alerts ----------

  async openAlerts(investeeName?: string): Promise<Alert[]> {
    const view = await this.view('Prudent', investeeName);
    return view.alerts.filter((a) => a.status !== 'resolved');
  }

  async singleOpenAlert(investeeName?: string): Promise<Alert> {
    const open = await this.openAlerts(investeeName);
    expect(open).toHaveLength(1);
    this.currentAlertId = open[0].id;
    return open[0];
  }

  async insertPrice(commodity: string, pricePerUnitNaira: number, unit: string, source: string, fetchedAt: string) {
    await this.store.priceSnapshots.insert({
      id: this.ids.next('price'),
      commodity: commodity as CommodityCode,
      pricePerUnit: pricePerUnitNaira,
      currency: 'NGN',
      unit,
      source,
      fetchedAt,
      isSimulated: source.toLowerCase().includes('simulated'),
    });
  }

  // ---------- reads ----------

  async view(actor: string, investeeName?: string): Promise<TransactionView> {
    return this.app.getTransaction(this.session(actor), this.transactionOf(investeeName));
  }

  async visibleInvesteeNames(actor: string): Promise<string[]> {
    const views = await this.app.listTransactions(this.session(actor));
    return views.map((v) => v.investee.name).sort();
  }

  async auditActions(): Promise<string[]> {
    const entries = await this.app.listAuditLog(this.prudent);
    return entries.map((e) => e.action);
  }

  // ---------- errors ----------

  async attempt<T>(fn: () => Promise<T>): Promise<T | undefined> {
    this.lastError = null;
    try {
      return await fn();
    } catch (e) {
      this.lastError = e;
      return undefined;
    }
  }

  expectRejected(ctor: abstract new (...args: never[]) => Error): void {
    expect(this.lastError, 'expected the action to be rejected').not.toBeNull();
    expect(this.lastError).toBeInstanceOf(ctor);
  }
}

/** Splits a Gherkin list like "Alpha Commodities, Horizon Trading" into sorted names. */
export const nameList = (s: string): string[] =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
    .sort();
