/**
 * Monitoring activity per month, counted from the audit log. Pure; feeds the
 * dashboard column chart and its stat cards.
 */

import type { AuditEntry } from './types';

export const ACTIVITY_ACTIONS = [
  { key: 'transaction.created', label: 'Transactions created' },
  { key: 'report.published', label: 'Reports published' },
  { key: 'repayment.recorded', label: 'Repayments recorded' },
  { key: 'alert.raised', label: 'Alerts raised' },
  { key: 'recommendation.recorded', label: 'Recommendations' },
] as const;

export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number]['key'];

export type ActivitySeries = Record<ActivityAction, number[]>;

/** Count of each tracked action in each month (YYYY-MM). */
export function monthlyActivity(entries: AuditEntry[], months: readonly string[]): ActivitySeries {
  const out = Object.fromEntries(ACTIVITY_ACTIONS.map((a) => [a.key, months.map(() => 0)])) as ActivitySeries;
  const index = new Map(months.map((m, i) => [m, i]));
  for (const e of entries) {
    const i = index.get(e.at.slice(0, 7));
    if (i === undefined) continue;
    if (e.action in out) out[e.action as ActivityAction][i] += 1;
  }
  return out;
}

/** Fraction change of the last month over the one before; null when the earlier month is zero. */
export function lastMonthChange(values: number[]): number | null {
  if (values.length < 2) return null;
  const prev = values[values.length - 2];
  const last = values[values.length - 1];
  return prev > 0 ? (last - prev) / prev : null;
}

export const sum = (values: number[]) => values.reduce((s, v) => s + v, 0);
