import { fileURLToPath } from 'node:url';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { AccessDeniedError } from '@/lib/app/contract';
import type { Alert } from '@/lib/domain/types';
import { World } from '../support/world';

const feature = await loadFeature(fileURLToPath(new URL('../../features/risk-alerts.feature', import.meta.url)));

let world: World;
async function baseline() {
  world = new World();
  await world.seedSampleData();
}
await baseline();

const openOfRule = async (investee: string, rule: string): Promise<Alert[]> =>
  (await world.openAlerts(investee)).filter((a) => a.rule === rule);

const currentAlert = async (): Promise<Alert> => {
  const view = await world.view('Prudent');
  const alert = view.alerts.find((a) => a.id === world.currentAlertId);
  expect(alert).toBeDefined();
  return alert!;
};

describeFeature(feature, ({ Background, Scenario, BeforeEachScenario }) => {
  BeforeEachScenario(baseline);

  Background(({ Given, And }) => {
    Given('the sample portfolio is loaded', async () => {
      expect(await world.visibleInvesteeNames('Prudent')).toHaveLength(3);
    });
    And('the clock reads {string}', (_: unknown, iso: string) => {
      world.clock.set(iso);
    });
  });

  Scenario('The seeded Alpha shortfall is the only alert in the portfolio', ({ Then, And }) => {
    Then(
      'the {string} transaction has exactly {int} open alerts and the {string} transaction has exactly {int}',
      async (_: unknown, a: string, na: number, b: string, nb: number) => {
        expect(await world.openAlerts(a)).toHaveLength(na);
        expect(await world.openAlerts(b)).toHaveLength(nb);
      },
    );
    And('the open alert on the {string} transaction is a {string} of severity {string}', async (_: unknown, investee: string, rule: string, severity: string) => {
      const alert = await world.singleOpenAlert(investee);
      expect(alert.rule).toBe(rule);
      expect(alert.severity).toBe(severity);
    });
    And('Prudent sees {int} alerts across the portfolio', async (_: unknown, n: number) => {
      expect(await world.app.listAlerts(world.prudent)).toHaveLength(n);
    });
  });

  Scenario('Re-running the risk evaluation does not duplicate open alerts', ({ When, And, Then }) => {
    When('the scheduled risk evaluation runs', async () => {
      await world.app.evaluateRisks();
    });
    And('the scheduled risk evaluation runs again', async () => {
      await world.app.evaluateRisks();
    });
    Then('the {string} transaction has exactly {int} open {string} alerts', async (_: unknown, investee: string, n: number, rule: string) => {
      expect(await openOfRule(investee, rule)).toHaveLength(n);
    });
  });

  Scenario('An overdue milestone is detected by the scheduled evaluation', ({ When, Then, And }) => {
    When('the scheduled risk evaluation runs', async () => {
      await world.app.evaluateRisks();
    });
    Then('the {string} transaction has an open {string} alert of severity {string}', async (_: unknown, investee: string, rule: string, severity: string) => {
      const [alert] = await openOfRule(investee, rule);
      expect(alert).toBeDefined();
      expect(alert.severity).toBe(severity);
    });
    And('{string} sees the {string} alert on the {string} transaction', async (_: unknown, actor: string, rule: string, investee: string) => {
      expect((await world.view(actor, investee)).alerts.map((a) => a.rule)).toContain(rule);
    });
  });

  Scenario('An adverse commodity price movement raises an alert', ({ Given, When, Then, And }) => {
    Given(
      'the latest {string} market price is {int} naira per {string} from {string} fetched at {string}',
      async (_: unknown, commodity: string, price: number, unit: string, source: string, fetchedAt: string) => {
        await world.insertPrice(commodity, price, unit, source, fetchedAt);
      },
    );
    When('the scheduled risk evaluation runs', async () => {
      await world.app.evaluateRisks();
    });
    Then('the {string} transaction has an open {string} alert of severity {string}', async (_: unknown, investee: string, rule: string, severity: string) => {
      const [alert] = await openOfRule(investee, rule);
      expect(alert).toBeDefined();
      expect(alert.severity).toBe(severity);
    });
    And('the {string} transaction shows a price exposure of {string} percent', async (_: unknown, investee: string, pct: string) => {
      const exposure = (await world.view('Prudent', investee)).metrics.priceExposure;
      expect(exposure).not.toBeNull();
      expect(exposure! * 100).toBeCloseTo(Number(pct), 1);
    });
  });

  Scenario('A market price within tolerance raises no price alert', ({ Given, When, Then }) => {
    Given(
      'the latest {string} market price is {int} naira per {string} from {string} fetched at {string}',
      async (_: unknown, commodity: string, price: number, unit: string, source: string, fetchedAt: string) => {
        await world.insertPrice(commodity, price, unit, source, fetchedAt);
      },
    );
    When('the scheduled risk evaluation runs', async () => {
      await world.app.evaluateRisks();
    });
    Then('the {string} transaction has exactly {int} open {string} alerts', async (_: unknown, investee: string, n: number, rule: string) => {
      expect(await openOfRule(investee, rule)).toHaveLength(n);
    });
  });

  Scenario('Outdated market data is flagged rather than silently used', ({ Given, When, Then, And }) => {
    Given(
      'the latest {string} market price is {int} naira per {string} from {string} fetched at {string}',
      async (_: unknown, commodity: string, price: number, unit: string, source: string, fetchedAt: string) => {
        await world.insertPrice(commodity, price, unit, source, fetchedAt);
      },
    );
    When('the scheduled risk evaluation runs', async () => {
      await world.app.evaluateRisks();
    });
    Then('the {string} transaction shows its market price as stale', async (_: unknown, investee: string) => {
      const price = (await world.view('Prudent', investee)).marketPrice;
      expect(price).not.toBeNull();
      expect(price?.isStale).toBe(true);
    });
    And('the {string} transaction has an open {string} alert of severity {string}', async (_: unknown, investee: string, rule: string, severity: string) => {
      const [alert] = await openOfRule(investee, rule);
      expect(alert).toBeDefined();
      expect(alert.severity).toBe(severity);
    });
  });

  Scenario('Missing market data is shown as unavailable', ({ When, Then, And }) => {
    When('the scheduled risk evaluation runs', async () => {
      await world.app.evaluateRisks();
    });
    Then('the {string} transaction shows no market price', async (_: unknown, investee: string) => {
      expect((await world.view('Prudent', investee)).marketPrice).toBeNull();
    });
    And('the {string} transaction has an open {string} alert of severity {string}', async (_: unknown, investee: string, rule: string, severity: string) => {
      const [alert] = await openOfRule(investee, rule);
      expect(alert).toBeDefined();
      expect(alert.severity).toBe(severity);
    });
  });

  Scenario('Publishing a report that corrects the shortfall does not raise a second alert', ({ Given, When, Then, And }) => {
    Given('Prudent has a draft report on the {string} transaction recording a verified volume of {int}', async (_: unknown, investee: string, volume: number) => {
      await world.createDraft('Follow-up visit', volume, investee);
    });
    When('Prudent verifies and publishes that report', async () => {
      await world.verifyReport();
      await world.publishReport();
    });
    Then('the verified volume on the {string} transaction is {int}', async (_: unknown, investee: string, volume: number) => {
      expect((await world.view('Prudent', investee)).metrics.verifiedActualVolume).toBe(volume);
    });
    And('the {string} transaction has exactly {int} open {string} alerts', async (_: unknown, investee: string, n: number, rule: string) => {
      expect(await openOfRule(investee, rule)).toHaveLength(n);
    });
  });

  Scenario('Prudent acknowledges and resolves an alert', ({ When, Then, And }) => {
    When('Prudent acknowledges the open alert on the {string} transaction', async (_: unknown, investee: string) => {
      const alert = await world.singleOpenAlert(investee);
      await world.app.acknowledgeAlert(world.prudent, alert.id);
    });
    Then('that alert has status {string}', async (_: unknown, status: string) => {
      expect((await currentAlert()).status).toBe(status);
    });
    When('Prudent resolves that alert with the note {string}', async (_: unknown, note: string) => {
      await world.app.resolveAlert(world.prudent, world.currentAlertId!, note);
    });
    Then('that alert is now {string}', async (_: unknown, status: string) => {
      const alert = await currentAlert();
      expect(alert.status).toBe(status);
      expect(alert.resolvedAt).toBe(world.clock.now());
    });
    And(
      'the {string} transaction has exactly {int} open alerts and the {string} transaction has exactly {int}',
      async (_: unknown, a: string, na: number, b: string, nb: number) => {
        expect(await world.openAlerts(a)).toHaveLength(na);
        expect(await world.openAlerts(b)).toHaveLength(nb);
      },
    );
  });

  Scenario('Investors and investees cannot change alert status', ({ When, Then }) => {
    When('{string} tries to resolve the open alert on the {string} transaction', async (_: unknown, actor: string, investee: string) => {
      const alert = await world.singleOpenAlert(investee);
      await world.attempt(() => world.app.resolveAlert(world.session(actor), alert.id, 'Not allowed'));
    });
    Then('the action is rejected as access denied', () => {
      world.expectRejected(AccessDeniedError);
    });
  });
});
