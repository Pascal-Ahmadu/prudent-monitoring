import { describe, expect, it } from 'vitest';
import {
  estimatedGrossMargin,
  marketValueOfStockKobo,
  outstandingPrincipalKobo,
  priceExposure,
  procurementDeviation,
  verifiedActualVolume,
} from '@/lib/domain/transactions';
import type { MonitoringReport, Repayment } from '@/lib/domain/types';
import { REPAYMENTS, REPORTS, TRANSACTIONS } from '@/lib/seed/sample-data';
import { report } from '../support/factories';

const repaymentsFor = (transactionId: string): Repayment[] =>
  REPAYMENTS.filter((r) => r.transactionId === transactionId);

const reportsFor = (transactionId: string): MonitoringReport[] =>
  REPORTS.filter((r) => r.transactionId === transactionId);

describe('outstandingPrincipalKobo', () => {
  it('is capital deployed minus the sum of repayments (Alpha: 100m - 20m = 80m)', () => {
    const t = TRANSACTIONS.alpha;
    expect(outstandingPrincipalKobo(t, repaymentsFor(t.id))).toBe(80_000_000 * 100);
  });

  it('equals capital deployed when nothing has been repaid (Horizon: 50m)', () => {
    const t = TRANSACTIONS.horizon;
    expect(outstandingPrincipalKobo(t, repaymentsFor(t.id))).toBe(50_000_000 * 100);
  });

  it('sums multiple repayments', () => {
    const t = TRANSACTIONS.meridian;
    const extra: Repayment = {
      id: 'rep-x',
      transactionId: t.id,
      amountKobo: 15_000_000 * 100,
      paidAt: '2026-12-01T00:00:00Z',
    };
    expect(outstandingPrincipalKobo(t, [...repaymentsFor(t.id), extra])).toBe(35_000_000 * 100);
  });

  it('ignores repayments that belong to a different transaction', () => {
    const t = TRANSACTIONS.horizon;
    expect(outstandingPrincipalKobo(t, REPAYMENTS)).toBe(50_000_000 * 100);
  });

  it('throws when repayments exceed capital deployed', () => {
    const t = TRANSACTIONS.horizon;
    const over: Repayment = {
      id: 'rep-over',
      transactionId: t.id,
      amountKobo: 50_000_001 * 100,
      paidAt: '2026-12-01T00:00:00Z',
    };
    expect(() => outstandingPrincipalKobo(t, [over])).toThrow(/exceed/i);
  });
});

describe('verifiedActualVolume', () => {
  it('uses only published reports, ignoring a later draft (Alpha: 80, not 95)', () => {
    expect(verifiedActualVolume(reportsFor(TRANSACTIONS.alpha.id))).toBe(80);
  });

  it('returns null when nothing is published (Horizon)', () => {
    expect(verifiedActualVolume(reportsFor(TRANSACTIONS.horizon.id))).toBeNull();
  });

  it('returns null for an empty list', () => {
    expect(verifiedActualVolume([])).toBeNull();
  });

  it('prefers the most recently published report when several are published', () => {
    const base = reportsFor(TRANSACTIONS.alpha.id);
    const later: MonitoringReport = report({
      id: 'rpt-alpha-3',
      transactionId: TRANSACTIONS.alpha.id,
      status: 'published',
      verifiedActualVolume: 90,
      createdAt: '2026-12-05T09:00:00Z',
      publishedAt: '2026-12-06T09:00:00Z',
    });
    // Order in the array must not matter.
    expect(verifiedActualVolume([later, ...base])).toBe(90);
    expect(verifiedActualVolume([...base, later])).toBe(90);
  });

  it('treats a verified-but-unpublished report as not yet counting', () => {
    const verifiedOnly: MonitoringReport = report({
      id: 'rpt-v',
      transactionId: 'x',
      status: 'verified',
      verifiedActualVolume: 70,
      createdAt: '2026-12-05T09:00:00Z',
      verifiedAt: '2026-12-05T10:00:00Z',
      verifiedBy: 'u-prudent',
    });
    expect(verifiedActualVolume([verifiedOnly])).toBeNull();
  });

  it('skips a published report that recorded no volume and falls back to an earlier one', () => {
    const base = reportsFor(TRANSACTIONS.alpha.id);
    const noVolume: MonitoringReport = report({
      id: 'rpt-alpha-nv',
      transactionId: TRANSACTIONS.alpha.id,
      status: 'published',
      verifiedActualVolume: null,
      createdAt: '2026-12-05T09:00:00Z',
      publishedAt: '2026-12-06T09:00:00Z',
    });
    expect(verifiedActualVolume([...base, noVolume])).toBe(80);
  });
});

describe('procurementDeviation', () => {
  it('is 0.2 for 80 verified against 100 expected', () => {
    expect(procurementDeviation(100, 80)).toBeCloseTo(0.2, 10);
  });

  it('is 0 when actual equals expected', () => {
    expect(procurementDeviation(100, 100)).toBe(0);
  });

  it('is negative for over-delivery', () => {
    expect(procurementDeviation(100, 120)).toBeCloseTo(-0.2, 10);
  });

  it('returns null when actual volume is unknown', () => {
    expect(procurementDeviation(100, null)).toBeNull();
  });

  it('throws when expected volume is not positive', () => {
    expect(() => procurementDeviation(0, 10)).toThrow();
    expect(() => procurementDeviation(-5, 10)).toThrow();
  });
});

describe('estimatedGrossMargin', () => {
  it('is (sell - buy) / buy', () => {
    expect(estimatedGrossMargin(TRANSACTIONS.alpha)).toBeCloseTo((1_150_000 - 900_000) / 900_000, 10);
  });

  it('is 0 when selling at cost', () => {
    expect(
      estimatedGrossMargin({ ...TRANSACTIONS.alpha, projectedSellingPricePerUnitKobo: 900_000 * 100 }),
    ).toBe(0);
  });
});

describe('priceExposure', () => {
  it('is (market - projected) / projected, negative when the market is below plan', () => {
    const projected = 1_150_000; // naira per MT
    expect(priceExposure(projected, 1_035_000)).toBeCloseTo(-0.1, 10);
  });

  it('is positive when the market is above plan', () => {
    expect(priceExposure(1_000_000, 1_100_000)).toBeCloseTo(0.1, 10);
  });

  it('returns null when there is no market price', () => {
    expect(priceExposure(1_000_000, null)).toBeNull();
  });
});

describe('marketValueOfStockKobo', () => {
  it('multiplies verified volume by market price and returns integer kobo', () => {
    expect(marketValueOfStockKobo(80, 1_000_000 * 100)).toBe(80_000_000 * 100);
  });

  it('rounds to whole kobo', () => {
    expect(Number.isInteger(marketValueOfStockKobo(33, 1_000_001 * 100 + 1))).toBe(true);
  });

  it('returns null when volume or price is unknown', () => {
    expect(marketValueOfStockKobo(null, 100)).toBeNull();
    expect(marketValueOfStockKobo(80, null)).toBeNull();
  });
});
