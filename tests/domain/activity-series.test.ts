import { describe, expect, it } from 'vitest';
import { lastMonthChange, monthlyActivity, sum } from '@/lib/domain/activity-series';
import type { AuditEntry } from '@/lib/domain/types';

const entry = (action: string, at: string): AuditEntry => ({
  id: `${action}-${at}`,
  actorUserId: 'u-prudent',
  action,
  entityType: 'x',
  entityId: 'y',
  at,
  details: {},
});

describe('monthlyActivity', () => {
  const months = ['2026-10', '2026-11', '2026-12'];

  it('counts tracked actions per month and ignores untracked ones and out-of-range months', () => {
    const series = monthlyActivity(
      [
        entry('transaction.created', '2026-10-01T09:00:00Z'),
        entry('transaction.created', '2026-10-15T09:00:00Z'),
        entry('report.published', '2026-11-03T09:00:00Z'),
        entry('alert.raised', '2026-11-03T09:00:01Z'),
        entry('repayment.recorded', '2026-11-15T10:00:00Z'),
        entry('milestone.created', '2026-11-15T10:00:00Z'),
        entry('recommendation.recorded', '2027-01-01T00:00:00Z'),
      ],
      months,
    );
    expect(series['transaction.created']).toEqual([2, 0, 0]);
    expect(series['report.published']).toEqual([0, 1, 0]);
    expect(series['alert.raised']).toEqual([0, 1, 0]);
    expect(series['repayment.recorded']).toEqual([0, 1, 0]);
    expect(series['recommendation.recorded']).toEqual([0, 0, 0]);
  });

  it('returns all-zero series for an empty log', () => {
    const series = monthlyActivity([], months);
    for (const values of Object.values(series)) expect(values).toEqual([0, 0, 0]);
  });
});

describe('lastMonthChange and sum', () => {
  it('computes the change of the last month over the previous one', () => {
    expect(lastMonthChange([1, 2, 3])).toBeCloseTo(0.5, 10);
    expect(lastMonthChange([0, 2])).toBeNull();
    expect(lastMonthChange([4])).toBeNull();
  });

  it('sums', () => {
    expect(sum([1, 2, 3])).toBe(6);
    expect(sum([])).toBe(0);
  });
});
