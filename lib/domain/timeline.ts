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

/** Twelve points for `year`, each including everything dated on or before that month's end. */
export function capitalTimeline(transactions: Transaction[], repayments: Repayment[], year: number): MonthPoint[] {
  const txnIds = new Set(transactions.map((t) => t.id));
  const points: MonthPoint[] = [];
  for (let m = 1; m <= 12; m++) {
    const month = `${year}-${String(m).padStart(2, '0')}`;
    const deployedKobo = transactions.filter((t) => t.startDate.slice(0, 7) <= month).reduce((s, t) => s + t.capitalDeployedKobo, 0);
    const repaidKobo = repayments
      .filter((r) => txnIds.has(r.transactionId) && r.paidAt.slice(0, 7) <= month)
      .reduce((s, r) => s + r.amountKobo, 0);
    points.push({ month, deployedKobo, repaidKobo, outstandingKobo: deployedKobo - repaidKobo });
  }
  return points;
}

/** Fraction in [0, 1] of `part` over `whole`; 0 when whole is 0. */
export const ratio = (part: number, whole: number): number => (whole > 0 ? Math.min(1, Math.max(0, part / whole)) : 0);
