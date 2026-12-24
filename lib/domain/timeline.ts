/**
 * Month-by-month capital series for a set of transactions: cumulative capital
 * deployed, cumulative principal repaid and the resulting outstanding exposure
 * at each month end. Pure; feeds the dashboard line chart.
 */

import type { Kobo, Repayment, Transaction } from './types';

export interface MonthPoint {
  /** YYYY-MM */
  month: string;
  deployedKobo: Kobo;
  repaidKobo: Kobo;
  outstandingKobo: Kobo;
}

export const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

/** One point per given month (YYYY-MM), each including everything dated on or before that month's end. */
export function capitalTimelineForMonths(transactions: Transaction[], repayments: Repayment[], months: readonly string[]): MonthPoint[] {
  const txnIds = new Set(transactions.map((t) => t.id));
  return months.map((month) => {
    const deployedKobo = transactions.filter((t) => t.startDate.slice(0, 7) <= month).reduce((s, t) => s + t.capitalDeployedKobo, 0);
    const repaidKobo = repayments
      .filter((r) => txnIds.has(r.transactionId) && r.paidAt.slice(0, 7) <= month)
      .reduce((s, r) => s + r.amountKobo, 0);
    return { month, deployedKobo, repaidKobo, outstandingKobo: deployedKobo - repaidKobo };
  });
}

/** Twelve points for `year`. */
export function capitalTimeline(transactions: Transaction[], repayments: Repayment[], year: number): MonthPoint[] {
  return capitalTimelineForMonths(
    transactions,
    repayments,
    Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`),
  );
}

/** Fraction change between two month points' field, or null when the earlier value is zero. */
export function monthOverMonth(points: MonthPoint[], field: 'deployedKobo' | 'repaidKobo' | 'outstandingKobo'): number | null {
  if (points.length < 2) return null;
  const prev = points[points.length - 2][field];
  const last = points[points.length - 1][field];
  return prev > 0 ? (last - prev) / prev : null;
}

/** Fraction in [0, 1] of `part` over `whole`; 0 when whole is 0. */
export const ratio = (part: number, whole: number): number => (whole > 0 ? Math.min(1, Math.max(0, part / whole)) : 0);

/** "2026-12" → "Dec". */
export const monthLabel = (ym: string): string => MONTH_LABELS[Number(ym.slice(5, 7)) - 1];
