import { describe, expect, it } from 'vitest';
import { capitalTimeline, capitalTimelineForMonths, monthOverMonth, ratio } from '@/lib/domain/timeline';
import { REPAYMENTS, TRANSACTIONS } from '@/lib/seed/sample-data';

const M = 1_000_000 * 100;
const all = Object.values(TRANSACTIONS);

describe('capitalTimeline', () => {
  const points = capitalTimeline(all, REPAYMENTS, 2026);

  it('returns twelve months in order', () => {
    expect(points).toHaveLength(12);
    expect(points[0].month).toBe('2026-01');
    expect(points[11].month).toBe('2026-12');
  });

  it('is zero before the first transaction starts', () => {
    expect(points[8]).toEqual({ month: '2026-09', deployedKobo: 0, repaidKobo: 0, outstandingKobo: 0 });
  });

  it('adds capital in the month a transaction starts', () => {
    // Alpha (100m) and Meridian (60m) start in October; Horizon (50m) in November.
    expect(points[9].deployedKobo).toBe(160 * M);
    expect(points[10].deployedKobo).toBe(210 * M);
  });

  it('subtracts repayments in the month they are paid and carries forward', () => {
    expect(points[10].repaidKobo).toBe(30 * M); // Alpha 20m (15 Nov) + Meridian 10m (20 Nov)
    expect(points[10].outstandingKobo).toBe(180 * M);
    expect(points[11]).toEqual({ month: '2026-12', deployedKobo: 210 * M, repaidKobo: 30 * M, outstandingKobo: 180 * M });
  });

  it('ignores repayments for transactions outside the given set', () => {
    const investorAOnly = all.filter((t) => t.investorId === 'inv-a');
    const dec = capitalTimeline(investorAOnly, REPAYMENTS, 2026)[11];
    expect(dec.deployedKobo).toBe(150 * M);
    expect(dec.repaidKobo).toBe(20 * M);
    expect(dec.outstandingKobo).toBe(130 * M);
  });
});

describe('capitalTimelineForMonths and monthOverMonth', () => {
  it('builds points for an arbitrary month window', () => {
    const pts = capitalTimelineForMonths(all, REPAYMENTS, ['2026-09', '2026-10', '2026-11']);
    expect(pts.map((p) => p.deployedKobo)).toEqual([0, 160 * M, 210 * M]);
  });

  it('reports the month-over-month change of a field', () => {
    const pts = capitalTimelineForMonths(all, REPAYMENTS, ['2026-10', '2026-11']);
    expect(monthOverMonth(pts, 'deployedKobo')).toBeCloseTo(50 / 160, 10);
    expect(monthOverMonth(capitalTimelineForMonths(all, REPAYMENTS, ['2026-08', '2026-09']), 'deployedKobo')).toBeNull();
    expect(monthOverMonth([], 'repaidKobo')).toBeNull();
  });
});

describe('ratio', () => {
  it('clamps to [0, 1] and handles a zero denominator', () => {
    expect(ratio(20, 100)).toBe(0.2);
    expect(ratio(150, 100)).toBe(1);
    expect(ratio(-5, 100)).toBe(0);
    expect(ratio(5, 0)).toBe(0);
  });
});
