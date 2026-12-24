/**
 * The fictional sample data from the Ark Capital assessment, section 5.
 * Single source of truth: the DB seed script, the BDD world and the unit tests
 * all import from here, so the numbers the grader checks are asserted against
 * the same values the deployed app is seeded with.
 *
 *   Investee            Investor    Commodity  Capital  Repaid
 *   Alpha Commodities   Investor A  Sesame     ₦100m    ₦20m
 *   Horizon Trading     Investor A  Soybeans   ₦50m     ₦0
 *   Meridian Minerals   Investor B  Lithium    ₦60m     ₦10m
 *
 * Alpha: expected 100 t, verified 80 t, threshold 10% → 20% shortfall alert.
 * Investor A exposure ₦130m. Investor B exposure ₦50m.
 */

import type { Milestone, MonitoringReport, ObservedMetric, Repayment, Transaction } from '@/lib/domain/types';

export const KOBO_PER_NAIRA = 100;
const naira = (n: number) => n * KOBO_PER_NAIRA;
const million = (n: number) => naira(n * 1_000_000);

export const PRUDENT_USER = { id: 'u-prudent', name: 'Prudent Analyst', email: 'analyst@prudent.test' } as const;

export const INVESTORS = {
  investorA: { id: 'inv-a', name: 'Investor A' },
  investorB: { id: 'inv-b', name: 'Investor B' },
} as const;

export const INVESTEES = {
  alpha: { id: 'ivt-alpha', name: 'Alpha Commodities', sector: 'Agriculture' },
  horizon: { id: 'ivt-horizon', name: 'Horizon Trading', sector: 'Commodities trading' },
  meridian: { id: 'ivt-meridian', name: 'Meridian Minerals', sector: 'Mining' },
} as const;

export const TRANSACTIONS: Record<'alpha' | 'horizon' | 'meridian', Transaction> = {
  alpha: {
    id: 'txn-alpha-sesame',
    investeeId: INVESTEES.alpha.id,
    investorId: INVESTORS.investorA.id,
    commodity: 'sesame',
    sector: INVESTEES.alpha.sector,
    startDate: '2026-10-01',
    endDate: '2027-03-31',
    capitalDeployedKobo: million(100),
    expectedVolume: 100,
    volumeUnit: 'MT',
    procurementPricePerUnitKobo: naira(900_000),
    projectedSellingPricePerUnitKobo: naira(1_150_000),
    deviationThreshold: 0.1,
  },
  horizon: {
    id: 'txn-horizon-soybeans',
    investeeId: INVESTEES.horizon.id,
    investorId: INVESTORS.investorA.id,
    commodity: 'soybeans',
    sector: INVESTEES.horizon.sector,
    startDate: '2026-11-01',
    endDate: '2027-04-30',
    capitalDeployedKobo: million(50),
    expectedVolume: 120,
    volumeUnit: 'MT',
    procurementPricePerUnitKobo: naira(400_000),
    projectedSellingPricePerUnitKobo: naira(480_000),
    deviationThreshold: 0.1,
  },
  meridian: {
    id: 'txn-meridian-lithium',
    investeeId: INVESTEES.meridian.id,
    investorId: INVESTORS.investorB.id,
    commodity: 'lithium',
    sector: INVESTEES.meridian.sector,
    startDate: '2026-10-15',
    endDate: '2027-06-30',
    capitalDeployedKobo: million(60),
    expectedVolume: 40,
    volumeUnit: 'MT',
    procurementPricePerUnitKobo: naira(1_400_000),
    projectedSellingPricePerUnitKobo: naira(1_800_000),
    deviationThreshold: 0.1,
  },
};

export const REPAYMENTS: Repayment[] = [
  {
    id: 'rep-alpha-1',
    transactionId: TRANSACTIONS.alpha.id,
    amountKobo: million(20),
    paidAt: '2026-11-15T10:00:00Z',
  },
  {
    id: 'rep-meridian-1',
    transactionId: TRANSACTIONS.meridian.id,
    amountKobo: million(10),
    paidAt: '2026-11-20T10:00:00Z',
  },
];

const reportDefaults = {
  observedMetrics: [] as ObservedMetric[],
  version: 1,
  createdBy: PRUDENT_USER.id,
  verifiedAt: null,
  verifiedBy: null,
  publishedAt: null,
  publishedBy: null,
} as const;

export const REPORTS: MonitoringReport[] = [
  // Alpha: one published report verifying 80 of 100 MT.
  {
    ...reportDefaults,
    id: 'rpt-alpha-1',
    transactionId: TRANSACTIONS.alpha.id,
    status: 'published',
    title: 'Field visit 1: Kano warehouse',
    narrative: '80 MT of sesame sighted and weighed at the Kano warehouse. Bags tagged and photographed.',
    verifiedActualVolume: 80,
    observedMetrics: [
      { label: 'Bags counted', value: '1,600 x 50 kg' },
      { label: 'Moisture', value: '6.8%' },
      { label: 'Storage', value: 'Dry, palletised, tarpaulin cover' },
    ],
    createdAt: '2026-11-01T09:00:00Z',
    verifiedAt: '2026-11-02T09:00:00Z',
    verifiedBy: PRUDENT_USER.id,
    publishedAt: '2026-11-03T09:00:00Z',
    publishedBy: PRUDENT_USER.id,
  },
  // Alpha: a later draft that must NOT affect verified metrics.
  {
    ...reportDefaults,
    id: 'rpt-alpha-2-draft',
    transactionId: TRANSACTIONS.alpha.id,
    status: 'draft',
    title: 'Field visit 2: follow-up',
    narrative: 'Investee claims additional 15 MT procured; not yet sighted.',
    verifiedActualVolume: 95,
    createdAt: '2026-12-01T09:00:00Z',
  },
  // Horizon: nothing published yet.
  {
    ...reportDefaults,
    id: 'rpt-horizon-1-draft',
    transactionId: TRANSACTIONS.horizon.id,
    status: 'draft',
    title: 'Initial site visit',
    narrative: 'Visit scheduled; no volumes verified.',
    verifiedActualVolume: null,
    createdAt: '2026-12-10T09:00:00Z',
  },
  // Meridian: published, on target.
  {
    ...reportDefaults,
    id: 'rpt-meridian-1',
    transactionId: TRANSACTIONS.meridian.id,
    status: 'published',
    title: 'Mine-site inspection',
    narrative: '40 MT of spodumene concentrate stockpiled and sampled.',
    verifiedActualVolume: 40,
    createdAt: '2026-11-05T09:00:00Z',
    verifiedAt: '2026-11-06T09:00:00Z',
    verifiedBy: PRUDENT_USER.id,
    publishedAt: '2026-11-07T09:00:00Z',
    publishedBy: PRUDENT_USER.id,
  },
];

export const MILESTONES: Milestone[] = [
  {
    id: 'ms-alpha-1',
    transactionId: TRANSACTIONS.alpha.id,
    title: 'Procurement complete',
    dueDate: '2026-11-30',
    expectedValue: '100 MT procured',
    status: 'done',
  },
  {
    id: 'ms-alpha-2',
    transactionId: TRANSACTIONS.alpha.id,
    title: 'Shipment to Lagos port',
    dueDate: '2026-12-31',
    expectedValue: '100 MT shipped',
    status: 'pending',
  },
  {
    id: 'ms-horizon-1',
    transactionId: TRANSACTIONS.horizon.id,
    title: 'Procurement complete',
    dueDate: '2026-12-15',
    expectedValue: '120 MT procured',
    status: 'pending', // overdue relative to the fixed "now" used in tests
  },
];

/** Fixed clock for deterministic rule evaluation in tests and seeds. */
export const SEED_NOW = '2026-12-23T12:00:00Z';
