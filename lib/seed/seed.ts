/**
 * Seeds the assessment's sample portfolio THROUGH THE USE CASES, never with
 * raw inserts, so seeded data carries the same audit trail, report history
 * and alerts as data created in production. Used by the BDD world, the SQL
 * seed generator and local development.
 */

import type { MonitoringApp } from '@/lib/app/contract';
import type { Clock, Store } from '@/lib/app/ports';
import type { AuthService } from '@/lib/auth/session';
import type { Role, Session } from '@/lib/domain/types';
import { INVESTEES, INVESTORS, MILESTONES, PRUDENT_USER, REPAYMENTS, REPORTS, SEED_NOW, TRANSACTIONS } from './sample-data';

export interface MutableClock extends Clock {
  set(iso: string): void;
}

export interface SeedAccount {
  /** Display name used by the BDD steps and the README credentials table. */
  name: string;
  email: string;
  password: string;
  role: Role;
}

/** Fictional test accounts. Listed in the README for reviewers. */
export const SEED_ACCOUNTS: readonly SeedAccount[] = [
  { name: 'Prudent', email: PRUDENT_USER.email, password: 'Prudent!2026', role: 'prudent' },
  { name: INVESTORS.investorA.name, email: 'investor.a@prudent.test', password: 'InvestorA!2026', role: 'investor' },
  { name: INVESTORS.investorB.name, email: 'investor.b@prudent.test', password: 'InvestorB!2026', role: 'investor' },
  { name: INVESTEES.alpha.name, email: 'alpha@prudent.test', password: 'Alpha!2026', role: 'investee' },
  { name: INVESTEES.horizon.name, email: 'horizon@prudent.test', password: 'Horizon!2026', role: 'investee' },
  { name: INVESTEES.meridian.name, email: 'meridian@prudent.test', password: 'Meridian!2026', role: 'investee' },
];

export interface SeedDeps {
  app: MonitoringApp;
  store: Store;
  clock: MutableClock;
  /** When given, passwords from SEED_ACCOUNTS are set (slow: PBKDF2). Omit in fast tests. */
  auth?: AuthService;
}

export interface SeedResult {
  /** Display name → session, for every account. */
  sessions: Map<string, Session>;
  /** Investor/investee display name → party id. */
  partyIds: Map<string, string>;
  /** Investee display name → transaction id. */
  transactionIds: Map<string, string>;
}

const prudentSession: Session = { userId: PRUDENT_USER.id, role: 'prudent', partyId: null };

/** Creates the Prudent user, both investors and all three investees, each with a login. */
export async function seedParties({ app, store, clock, auth }: SeedDeps): Promise<SeedResult> {
  const sessions = new Map<string, Session>();
  const partyIds = new Map<string, string>();
  clock.set(SEED_NOW);

  const account = (name: string) => {
    const a = SEED_ACCOUNTS.find((x) => x.name === name);
    if (!a) throw new Error(`No seed account for ${name}`);
    return a;
  };

  const addUser = async (id: string, a: SeedAccount, partyId: string | null) => {
    await store.users.insert({ id, email: a.email, name: a.name, role: a.role, partyId });
    if (auth) await auth.setPassword(id, a.password);
    sessions.set(a.name, { userId: id, role: a.role, partyId });
  };

  await addUser(PRUDENT_USER.id, account('Prudent'), null);

  for (const inv of Object.values(INVESTORS)) {
    const created = await app.createInvestor(prudentSession, { name: inv.name });
    partyIds.set(inv.name, created.id);
    await addUser(`u-${created.id}`, account(inv.name), created.id);
  }

  for (const ivt of Object.values(INVESTEES)) {
    const created = await app.createInvestee(prudentSession, { name: ivt.name, sector: ivt.sector });
    partyIds.set(ivt.name, created.id);
    await addUser(`u-${created.id}`, account(ivt.name), created.id);
  }

  return { sessions, partyIds, transactionIds: new Map() };
}

/**
 * Parties plus the three sample transactions, milestones, reports and
 * repayments, replayed at their historical timestamps. Ends with the clock at
 * SEED_NOW and exactly one open alert: the Alpha procurement shortfall.
 */
export async function seedSampleData(deps: SeedDeps): Promise<SeedResult> {
  const { app, clock } = deps;
  const result = await seedParties(deps);
  const investorName = (id: string) => Object.values(INVESTORS).find((i) => i.id === id)!.name;
  const investeeName = (id: string) => Object.values(INVESTEES).find((i) => i.id === id)!.name;
  const party = (name: string) => {
    const id = result.partyIds.get(name);
    if (!id) throw new Error(`Unknown party ${name}`);
    return id;
  };

  for (const sample of Object.values(TRANSACTIONS)) {
    clock.set(`${sample.startDate}T09:00:00Z`);
    const txn = await app.createTransaction(prudentSession, {
      investeeId: party(investeeName(sample.investeeId)),
      investorId: party(investorName(sample.investorId)),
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
    result.transactionIds.set(investeeName(sample.investeeId), txn.id);

    for (const m of MILESTONES.filter((m) => m.transactionId === sample.id)) {
      const created = await app.addMilestone(prudentSession, { transactionId: txn.id, title: m.title, dueDate: m.dueDate, expectedValue: m.expectedValue });
      if (m.status === 'done') await app.completeMilestone(prudentSession, created.id);
    }

    for (const r of REPORTS.filter((r) => r.transactionId === sample.id)) {
      clock.set(r.createdAt);
      const draft = await app.createDraftReport(prudentSession, {
        transactionId: txn.id,
        title: r.title,
        narrative: r.narrative,
        verifiedActualVolume: r.verifiedActualVolume,
        observedMetrics: r.observedMetrics,
      });
      if (r.status === 'published') {
        clock.set(r.verifiedAt!);
        await app.verifyReport(prudentSession, draft.id);
        clock.set(r.publishedAt!);
        await app.publishReport(prudentSession, draft.id);
      }
    }

    for (const rep of REPAYMENTS.filter((r) => r.transactionId === sample.id)) {
      clock.set(rep.paidAt);
      await app.recordRepayment(prudentSession, { transactionId: txn.id, amountKobo: rep.amountKobo, paidAt: rep.paidAt });
    }
  }

  // Step 7 of the required workflow: Prudent's recommendation on the one open alert (Alpha's shortfall),
  // so both parties see a mitigation action in the sample data without anyone having to record one first.
  clock.set(SEED_NOW);
  const alphaId = result.transactionIds.get(INVESTEES.alpha.name);
  const shortfall = (await app.listAlerts(prudentSession)).find((a) => a.transactionId === alphaId && a.status !== 'resolved');
  if (alphaId && shortfall) {
    await app.recordRecommendation(prudentSession, {
      transactionId: alphaId,
      alertId: shortfall.id,
      text: 'Procurement stands at 80 of the 100 tonnes planned. Hold the second tranche until the shortfall is covered; Prudent will re-count stock at the next site visit and confirm whether the supplier contract allows a top-up at the agreed price.',
    });
  }
  return result;
}
