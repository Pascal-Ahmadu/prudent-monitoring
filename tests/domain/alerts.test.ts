import { describe, expect, it } from 'vitest';
import { evaluateAlertRules, type AlertEvaluationInput } from '@/lib/domain/alerts';
import type { Alert, Milestone, MonitoringReport } from '@/lib/domain/types';
import { MILESTONES, REPORTS, SEED_NOW, TRANSACTIONS } from '@/lib/seed/sample-data';
import { report } from '../support/factories';

const reportsFor = (id: string): MonitoringReport[] => REPORTS.filter((r) => r.transactionId === id);
const milestonesFor = (id: string): Milestone[] => MILESTONES.filter((m) => m.transactionId === id);

const hoursBefore = (iso: string, hours: number) =>
  new Date(new Date(iso).getTime() - hours * 3_600_000).toISOString();

/** A healthy baseline: fresh market price at plan, no open alerts, no milestones. */
function baseInput(key: keyof typeof TRANSACTIONS): AlertEvaluationInput {
  const transaction = TRANSACTIONS[key];
  return {
    transaction,
    reports: reportsFor(transaction.id),
    milestones: [],
    marketPrice: {
      pricePerUnitKobo: transaction.projectedSellingPricePerUnitKobo,
      fetchedAt: hoursBefore(SEED_NOW, 1),
    },
    existingOpenAlerts: [],
    now: SEED_NOW,
  };
}

const rulesOf = (input: AlertEvaluationInput) => evaluateAlertRules(input).map((a) => a.rule);

describe('procurement shortfall rule', () => {
  it('fires a HIGH alert for Alpha: 80 of 100 MT verified is a 20% shortfall above the 10% threshold', () => {
    const alerts = evaluateAlertRules(baseInput('alpha'));
    const shortfall = alerts.find((a) => a.rule === 'procurement_shortfall');
    expect(shortfall).toBeDefined();
    expect(shortfall?.severity).toBe('high');
    expect(shortfall?.transactionId).toBe(TRANSACTIONS.alpha.id);
    expect(shortfall?.data.deviation).toBeCloseTo(0.2, 10);
    expect(shortfall?.data.expectedVolume).toBe(100);
    expect(shortfall?.data.verifiedActualVolume).toBe(80);
    expect(shortfall?.message).toMatch(/20(\.0)?%/);
  });

  it('does not fire for Meridian, which delivered on target', () => {
    expect(rulesOf(baseInput('meridian'))).not.toContain('procurement_shortfall');
  });

  it('does not fire when deviation equals the threshold exactly (rule is strictly greater-than)', () => {
    const input = baseInput('alpha');
    input.reports = [{ ...input.reports[0], verifiedActualVolume: 90 }];
    expect(rulesOf(input)).not.toContain('procurement_shortfall');
  });

  it('fires just above the threshold', () => {
    const input = baseInput('alpha');
    input.reports = [{ ...input.reports[0], verifiedActualVolume: 89 }];
    expect(rulesOf(input)).toContain('procurement_shortfall');
  });

  it('respects a per-transaction threshold', () => {
    const input = baseInput('alpha');
    input.transaction = { ...input.transaction, deviationThreshold: 0.25 };
    expect(rulesOf(input)).not.toContain('procurement_shortfall');
  });

  it('ignores drafts: Horizon has only a draft report so there is no verified volume to judge', () => {
    expect(rulesOf(baseInput('horizon'))).not.toContain('procurement_shortfall');
  });

  it('is not triggered by a draft that records a large shortfall', () => {
    const input = baseInput('meridian');
    input.reports = [
      ...input.reports,
      report({
        id: 'rpt-m-draft',
        transactionId: input.transaction.id,
        status: 'draft',
        verifiedActualVolume: 5,
        createdAt: '2026-12-20T00:00:00Z',
      }),
    ];
    expect(rulesOf(input)).not.toContain('procurement_shortfall');
  });

  it('does not fire for over-delivery', () => {
    const input = baseInput('alpha');
    input.reports = [{ ...input.reports[0], verifiedActualVolume: 130 }];
    expect(rulesOf(input)).not.toContain('procurement_shortfall');
  });
});

describe('idempotency', () => {
  const openShortfall: Alert = {
    id: 'al-1',
    transactionId: TRANSACTIONS.alpha.id,
    rule: 'procurement_shortfall',
    severity: 'high',
    status: 'open',
    message: 'existing',
    data: {},
    createdAt: '2026-11-03T09:00:00Z',
    resolvedAt: null,
    resolutionNote: null,
  };

  it('does not re-emit a rule that already has an OPEN alert on this transaction', () => {
    const input = baseInput('alpha');
    input.existingOpenAlerts = [openShortfall];
    expect(rulesOf(input)).not.toContain('procurement_shortfall');
  });

  it('does not re-emit when the existing alert is ACKNOWLEDGED either', () => {
    const input = baseInput('alpha');
    input.existingOpenAlerts = [{ ...openShortfall, status: 'acknowledged' }];
    expect(rulesOf(input)).not.toContain('procurement_shortfall');
  });

  it('re-emits once the previous alert has been RESOLVED and the condition still holds', () => {
    const input = baseInput('alpha');
    input.existingOpenAlerts = [{ ...openShortfall, status: 'resolved' }];
    expect(rulesOf(input)).toContain('procurement_shortfall');
  });

  it('an open alert on a different transaction does not suppress this one', () => {
    const input = baseInput('alpha');
    input.existingOpenAlerts = [{ ...openShortfall, transactionId: TRANSACTIONS.meridian.id }];
    expect(rulesOf(input)).toContain('procurement_shortfall');
  });

  it('an open alert for a different rule does not suppress this one', () => {
    const input = baseInput('alpha');
    input.existingOpenAlerts = [{ ...openShortfall, rule: 'milestone_overdue' }];
    expect(rulesOf(input)).toContain('procurement_shortfall');
  });

  it('never emits the same rule twice in one evaluation', () => {
    const input = baseInput('horizon');
    input.milestones = [
      ...milestonesFor(input.transaction.id),
      { ...milestonesFor(input.transaction.id)[0], id: 'ms-dup', title: 'Another overdue' },
    ];
    const overdue = evaluateAlertRules(input).filter((a) => a.rule === 'milestone_overdue');
    expect(overdue).toHaveLength(1);
  });
});

describe('milestone overdue rule', () => {
  it('fires MEDIUM for Horizon, whose procurement milestone was due 2026-12-15 and is still pending', () => {
    const input = baseInput('horizon');
    input.milestones = milestonesFor(input.transaction.id);
    const alert = evaluateAlertRules(input).find((a) => a.rule === 'milestone_overdue');
    expect(alert?.severity).toBe('medium');
    expect(alert?.data.overdueCount).toBe(1);
    expect(alert?.message).toContain('Procurement complete');
  });

  it('does not fire for Alpha: its past milestone is done and the next is not yet due', () => {
    const input = baseInput('alpha');
    input.milestones = milestonesFor(input.transaction.id);
    expect(rulesOf(input)).not.toContain('milestone_overdue');
  });

  it('a milestone due today is not overdue', () => {
    const input = baseInput('alpha');
    input.milestones = [
      { id: 'ms-today', transactionId: input.transaction.id, title: 'Today', dueDate: '2026-12-23', expectedValue: null, status: 'pending' },
    ];
    expect(rulesOf(input)).not.toContain('milestone_overdue');
  });

  it('a milestone due yesterday is overdue', () => {
    const input = baseInput('alpha');
    input.milestones = [
      { id: 'ms-y', transactionId: input.transaction.id, title: 'Yesterday', dueDate: '2026-12-22', expectedValue: null, status: 'pending' },
    ];
    expect(rulesOf(input)).toContain('milestone_overdue');
  });
});

describe('adverse price move rule', () => {
  it('fires MEDIUM when the market price is more than 10% below the projected selling price', () => {
    const input = baseInput('alpha');
    const projected = input.transaction.projectedSellingPricePerUnitKobo;
    input.marketPrice = { pricePerUnitKobo: Math.round(projected * 0.85), fetchedAt: hoursBefore(SEED_NOW, 1) };
    const alert = evaluateAlertRules(input).find((a) => a.rule === 'adverse_price_move');
    expect(alert?.severity).toBe('medium');
    expect(alert?.data.priceExposure).toBeCloseTo(-0.15, 6);
  });

  it('says so in the message when the adverse move rests on a simulated price', () => {
    const input = baseInput('alpha');
    const projected = input.transaction.projectedSellingPricePerUnitKobo;
    input.marketPrice = { pricePerUnitKobo: Math.round(projected * 0.85), fetchedAt: hoursBefore(SEED_NOW, 1), isSimulated: true };
    const alert = evaluateAlertRules(input).find((a) => a.rule === 'adverse_price_move');
    expect(alert?.message).toContain('simulated price');
    expect(alert?.data.priceBasis).toBe('simulated');
    const live = baseInput('alpha');
    live.marketPrice = { pricePerUnitKobo: Math.round(projected * 0.85), fetchedAt: hoursBefore(SEED_NOW, 1), isSimulated: false };
    expect(evaluateAlertRules(live).find((a) => a.rule === 'adverse_price_move')?.message).not.toContain('simulated');
  });

  it('does not fire for a small dip within tolerance', () => {
    const input = baseInput('alpha');
    const projected = input.transaction.projectedSellingPricePerUnitKobo;
    input.marketPrice = { pricePerUnitKobo: Math.round(projected * 0.95), fetchedAt: hoursBefore(SEED_NOW, 1) };
    expect(rulesOf(input)).not.toContain('adverse_price_move');
  });

  it('does not fire when the market is above plan', () => {
    const input = baseInput('alpha');
    const projected = input.transaction.projectedSellingPricePerUnitKobo;
    input.marketPrice = { pricePerUnitKobo: Math.round(projected * 1.2), fetchedAt: hoursBefore(SEED_NOW, 1) };
    expect(rulesOf(input)).not.toContain('adverse_price_move');
  });

  it('does not fire when there is no market price at all', () => {
    const input = baseInput('alpha');
    input.marketPrice = null;
    expect(rulesOf(input)).not.toContain('adverse_price_move');
  });

  it('honours a custom adverse-move threshold', () => {
    const input = baseInput('alpha');
    const projected = input.transaction.projectedSellingPricePerUnitKobo;
    input.marketPrice = { pricePerUnitKobo: Math.round(projected * 0.95), fetchedAt: hoursBefore(SEED_NOW, 1) };
    input.adversePriceThreshold = 0.03;
    expect(rulesOf(input)).toContain('adverse_price_move');
  });
});

describe('stale market data rule', () => {
  it('fires LOW when the latest snapshot is older than 24 hours', () => {
    const input = baseInput('alpha');
    input.marketPrice = { pricePerUnitKobo: 1, fetchedAt: hoursBefore(SEED_NOW, 30) };
    const alert = evaluateAlertRules(input).find((a) => a.rule === 'stale_market_data');
    expect(alert?.severity).toBe('low');
    expect(alert?.data.ageHours).toBeCloseTo(30, 1);
  });

  it('fires LOW when there is no snapshot at all', () => {
    const input = baseInput('alpha');
    input.marketPrice = null;
    expect(rulesOf(input)).toContain('stale_market_data');
  });

  it('does not fire for a fresh snapshot', () => {
    expect(rulesOf(baseInput('alpha'))).not.toContain('stale_market_data');
  });

  it('honours a custom staleness window', () => {
    const input = baseInput('alpha');
    input.marketPrice = { pricePerUnitKobo: 1, fetchedAt: hoursBefore(SEED_NOW, 30) };
    input.staleAfterHours = 48;
    expect(rulesOf(input)).not.toContain('stale_market_data');
  });
});

describe('seeded end state', () => {
  it('Alpha from seed data produces exactly one alert: the procurement shortfall', () => {
    const input = baseInput('alpha');
    input.milestones = milestonesFor(input.transaction.id);
    expect(rulesOf(input)).toEqual(['procurement_shortfall']);
  });

  it('every candidate carries the transaction id it was evaluated for', () => {
    const input = baseInput('horizon');
    input.milestones = milestonesFor(input.transaction.id);
    input.marketPrice = null;
    for (const a of evaluateAlertRules(input)) {
      expect(a.transactionId).toBe(TRANSACTIONS.horizon.id);
    }
  });
});
