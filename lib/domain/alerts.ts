/**
 * Risk rules. Pure: given a transaction and its context, return the alerts that
 * SHOULD exist and do not already. Persistence and notification belong to the
 * application layer.
 */

import { priceExposure, procurementDeviation, verifiedActualVolume } from './transactions';
import type { Alert, AlertCandidate, AlertRule, Kobo, Milestone, MonitoringReport, Transaction } from './types';

export interface AlertEvaluationInput {
  transaction: Transaction;
  /** Reports for this transaction (any status; the rules ignore non-published ones). */
  reports: MonitoringReport[];
  milestones: Milestone[];
  /** Latest market price already converted to kobo per transaction unit, or null when unavailable. */
  marketPrice: { pricePerUnitKobo: Kobo; fetchedAt: string; isSimulated?: boolean } | null;
  /** Alerts already on this transaction; open/acknowledged ones suppress re-raising. */
  existingOpenAlerts: Alert[];
  /** ISO 8601 "now", injected for determinism. */
  now: string;
  /** Market data older than this is stale. Default 24. */
  staleAfterHours?: number;
  /** Market price this far below projected selling price is adverse. Default 0.1. */
  adversePriceThreshold?: number;
  /** Restrict evaluation to these rules. Default: all. */
  rules?: readonly AlertRule[];
}

export const ALL_ALERT_RULES: readonly AlertRule[] = [
  'procurement_shortfall',
  'milestone_overdue',
  'adverse_price_move',
  'stale_market_data',
];

/** Rules whose inputs change when a report is published. */
export const PERFORMANCE_RULES: readonly AlertRule[] = ['procurement_shortfall'];

const DEFAULT_STALE_AFTER_HOURS = 24;
const DEFAULT_ADVERSE_PRICE_THRESHOLD = 0.1;

const pct = (fraction: number) => `${Number((fraction * 100).toFixed(1))}%`;

export function evaluateAlertRules(input: AlertEvaluationInput): AlertCandidate[] {
  const { transaction, existingOpenAlerts } = input;
  const rules = input.rules ?? ALL_ALERT_RULES;
  const suppressed = new Set(
    existingOpenAlerts
      .filter((a) => a.transactionId === transaction.id && a.status !== 'resolved')
      .map((a) => a.rule),
  );

  const out: AlertCandidate[] = [];
  const push = (candidate: AlertCandidate | null) => {
    if (candidate && rules.includes(candidate.rule) && !suppressed.has(candidate.rule)) out.push(candidate);
  };

  push(procurementShortfall(input));
  push(milestoneOverdue(input));
  push(adversePriceMove(input));
  push(staleMarketData(input));
  return out;
}

function procurementShortfall({ transaction, reports }: AlertEvaluationInput): AlertCandidate | null {
  const actual = verifiedActualVolume(reports.filter((r) => r.transactionId === transaction.id));
  const deviation = procurementDeviation(transaction.expectedVolume, actual);
  if (deviation === null || deviation <= transaction.deviationThreshold) return null;
  return {
    transactionId: transaction.id,
    rule: 'procurement_shortfall',
    severity: 'high',
    message:
      `Verified procurement of ${actual} ${transaction.volumeUnit} is ${pct(deviation)} below the expected ` +
      `${transaction.expectedVolume} ${transaction.volumeUnit} (threshold ${pct(transaction.deviationThreshold)}).`,
    data: {
      deviation,
      expectedVolume: transaction.expectedVolume,
      verifiedActualVolume: actual,
      threshold: transaction.deviationThreshold,
    },
  };
}

function milestoneOverdue({ transaction, milestones, now }: AlertEvaluationInput): AlertCandidate | null {
  const today = now.slice(0, 10);
  const overdue = milestones.filter(
    (m) => m.transactionId === transaction.id && m.status !== 'done' && m.dueDate < today,
  );
  if (overdue.length === 0) return null;
  return {
    transactionId: transaction.id,
    rule: 'milestone_overdue',
    severity: 'medium',
    message: `${overdue.length} milestone${overdue.length === 1 ? '' : 's'} overdue: ${overdue
      .map((m) => `${m.title} (due ${m.dueDate})`)
      .join(', ')}.`,
    data: {
      overdueCount: overdue.length,
      earliestDueDate: overdue.map((m) => m.dueDate).sort()[0],
      milestoneIds: overdue.map((m) => m.id).join(','),
    },
  };
}

function adversePriceMove(input: AlertEvaluationInput): AlertCandidate | null {
  const { transaction, marketPrice } = input;
  if (!marketPrice) return null;
  const threshold = input.adversePriceThreshold ?? DEFAULT_ADVERSE_PRICE_THRESHOLD;
  const exposure = priceExposure(transaction.projectedSellingPricePerUnitKobo, marketPrice.pricePerUnitKobo);
  if (exposure === null || exposure >= -threshold) return null;
  return {
    transactionId: transaction.id,
    rule: 'adverse_price_move',
    severity: 'medium',
    message: `Market price is ${pct(-exposure)} below the projected selling price (tolerance ${pct(threshold)}).${marketPrice.isSimulated ? ' Based on a simulated price, not market data.' : ''}`,
    data: {
      priceExposure: exposure,
      priceBasis: marketPrice.isSimulated ? 'simulated' : 'live',
      marketPricePerUnitKobo: marketPrice.pricePerUnitKobo,
      projectedSellingPricePerUnitKobo: transaction.projectedSellingPricePerUnitKobo,
      threshold,
    },
  };
}

function staleMarketData(input: AlertEvaluationInput): AlertCandidate | null {
  const { transaction, marketPrice, now } = input;
  const staleAfterHours = input.staleAfterHours ?? DEFAULT_STALE_AFTER_HOURS;
  if (!marketPrice) {
    return {
      transactionId: transaction.id,
      rule: 'stale_market_data',
      severity: 'low',
      message: `No market price is available for ${transaction.commodity}.`,
      data: { ageHours: null, staleAfterHours, commodity: transaction.commodity },
    };
  }
  const ageHours = (Date.parse(now) - Date.parse(marketPrice.fetchedAt)) / 3_600_000;
  if (ageHours <= staleAfterHours) return null;
  return {
    transactionId: transaction.id,
    rule: 'stale_market_data',
    severity: 'low',
    message: `Market price for ${transaction.commodity} is ${Math.round(ageHours)} hours old (limit ${staleAfterHours}).`,
    data: { ageHours, staleAfterHours, commodity: transaction.commodity },
  };
}
