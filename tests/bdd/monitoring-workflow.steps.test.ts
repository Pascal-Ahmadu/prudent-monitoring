import { fileURLToPath } from 'node:url';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { NotFoundError } from '@/lib/app/contract';
import { naira, World } from '../support/world';

const feature = await loadFeature(fileURLToPath(new URL('../../features/monitoring-workflow.feature', import.meta.url)));

let world: World;
async function baseline() {
  world = new World();
  await world.addParties();
}
await baseline();

describeFeature(feature, ({ Background, Scenario, BeforeEachScenario }) => {
  BeforeEachScenario(baseline);

  Background(({ Given, And }) => {
    Given('the platform has Prudent staff, two investors and three investees', () => {
      for (const actor of ['Prudent', 'Investor A', 'Investor B', 'Alpha Commodities', 'Horizon Trading', 'Meridian Minerals']) {
        expect(world.session(actor)).toBeDefined();
      }
    });
    And('the clock reads {string}', (_: unknown, iso: string) => {
      world.clock.set(iso);
    });
  });

  Scenario('Step 1 - Prudent creates a transaction on behalf of an investee and assigns the investor', ({ When, Then, And }) => {
    When(
      'Prudent creates a {string} transaction for {string} financed by {string} with capital of {int} naira and an expected volume of {int} {string}',
      async (_: unknown, commodity: string, investee: string, investor: string, capital: number, volume: number, unit: string) => {
        await world.createTransaction(commodity, investee, investor, capital, volume, unit);
      },
    );
    Then('{string} sees the transaction with an outstanding exposure of {int} naira', async (_: unknown, actor: string, amount: number) => {
      expect((await world.view(actor)).metrics.outstandingPrincipalKobo).toBe(naira(amount));
    });
    And('{string} sees the transaction with an outstanding obligation of {int} naira', async (_: unknown, actor: string, amount: number) => {
      expect((await world.view(actor)).metrics.outstandingPrincipalKobo).toBe(naira(amount));
    });
    And('{string} cannot see the transaction', async (_: unknown, actor: string) => {
      await world.attempt(() => world.view(actor));
      world.expectRejected(NotFoundError);
    });
    And('the transaction is recorded in the audit log as created by Prudent', async () => {
      const entries = await world.app.listAuditLog(world.prudent);
      const entry = entries.find((e) => e.action === 'transaction.created' && e.entityId === world.transactionOf());
      expect(entry).toBeDefined();
      expect(entry?.actorUserId).toBe(world.prudent.userId);
    });
  });

  Scenario('Step 2 - Prudent establishes the expected milestones', ({ Given, When, And, Then }) => {
    Given('the Alpha sesame transaction exists', async () => {
      await world.setupAlpha();
    });
    When('Prudent adds a milestone {string} due on {string}', async (_: unknown, title: string, due: string) => {
      await world.addMilestone(title, due);
    });
    And('Prudent adds a second milestone {string} due on {string}', async (_: unknown, title: string, due: string) => {
      await world.addMilestone(title, due);
    });
    Then('{string} and {string} each see {int} milestones on the transaction', async (_: unknown, a: string, b: string, n: number) => {
      expect((await world.view(a)).milestones).toHaveLength(n);
      expect((await world.view(b)).milestones).toHaveLength(n);
    });
  });

  Scenario('Step 3 - Prudent records a monitoring exercise as a draft with evidence', ({ Given, When, And, Then }) => {
    Given('the Alpha sesame transaction exists with its milestones', async () => {
      await world.setupAlpha({ milestones: true });
    });
    When('Prudent creates a draft monitoring report {string} recording a verified volume of {int}', async (_: unknown, title: string, volume: number) => {
      await world.createDraft(title, volume);
    });
    And('Prudent attaches evidence {string} of type {string} to the report', async (_: unknown, file: string, type: string) => {
      await world.attachEvidence(file, type);
    });
    And('Prudent attaches a second evidence file {string} of type {string} to the report', async (_: unknown, file: string, type: string) => {
      await world.attachEvidence(file, type);
    });
    Then('Prudent sees {int} reports and {int} evidence files on the transaction', async (_: unknown, reports: number, files: number) => {
      const view = await world.view('Prudent');
      expect(view.reports).toHaveLength(reports);
      expect(view.evidence).toHaveLength(files);
    });
    And('{string} and {string} each see {int} reports on the transaction', async (_: unknown, a: string, b: string, n: number) => {
      expect((await world.view(a)).reports).toHaveLength(n);
      expect((await world.view(b)).reports).toHaveLength(n);
    });
    And("the transaction's verified volume is unknown", async () => {
      expect((await world.view('Prudent')).metrics.verifiedActualVolume).toBeNull();
    });
  });

  Scenario('Step 4 - Prudent verifies and publishes the report', ({ Given, When, Then, And }) => {
    Given(
      'the Alpha sesame transaction exists with a draft report recording {int} {string} and {int} evidence files',
      async (_: unknown, volume: number, _unit: string, files: number) => {
        await world.setupAlpha({ milestones: true, draftVolume: volume, evidenceCount: files });
      },
    );
    When('Prudent verifies the report', async () => {
      await world.verifyReport();
    });
    Then('{string} and {string} each see {int} reports on the transaction', async (_: unknown, a: string, b: string, n: number) => {
      expect((await world.view(a)).reports).toHaveLength(n);
      expect((await world.view(b)).reports).toHaveLength(n);
    });
    When('Prudent publishes the report', async () => {
      await world.publishReport();
    });
    Then('the report history reads {string}', async (_: unknown, expected: string) => {
      expect(await world.history()).toEqual(expected.split(',').map((s) => s.trim()));
    });
    And('the report is at version {int}', async (_: unknown, version: number) => {
      const report = (await world.view('Prudent')).reports.find((r) => r.id === world.reportId);
      expect(report?.version).toBe(version);
    });
  });

  Scenario('Step 5 - Published information reaches both dashboards', ({ Given, Then, And }) => {
    Given(
      'the Alpha sesame transaction exists with a published report recording {int} {string} and {int} evidence files',
      async (_: unknown, volume: number, _unit: string, files: number) => {
        await world.setupAlpha({ milestones: true, draftVolume: volume, evidenceCount: files, publish: true });
      },
    );
    Then('{string} and {string} each see {int} reports on the transaction', async (_: unknown, a: string, b: string, n: number) => {
      expect((await world.view(a)).reports).toHaveLength(n);
      expect((await world.view(b)).reports).toHaveLength(n);
    });
    And('{string} and {string} each see {int} evidence files on the transaction', async (_: unknown, a: string, b: string, n: number) => {
      expect((await world.view(a)).evidence).toHaveLength(n);
      expect((await world.view(b)).evidence).toHaveLength(n);
    });
    And("the transaction's verified volume is {int}", async (_: unknown, volume: number) => {
      expect((await world.view('Investor A')).metrics.verifiedActualVolume).toBe(volume);
    });
    And("the transaction's procurement deviation is {int} percent", async (_: unknown, pct: number) => {
      expect((await world.view('Investor A')).metrics.procurementDeviation).toBeCloseTo(pct / 100, 10);
    });
    And('{string} cannot see the transaction', async (_: unknown, actor: string) => {
      await world.attempt(() => world.view(actor));
      world.expectRejected(NotFoundError);
    });
  });

  Scenario('Step 6 - A material deviation automatically raises a risk alert', ({ Given, Then, And }) => {
    Given(
      'the Alpha sesame transaction exists with a published report recording {int} {string} and {int} evidence files',
      async (_: unknown, volume: number, _unit: string, files: number) => {
        await world.setupAlpha({ milestones: true, draftVolume: volume, evidenceCount: files, publish: true });
      },
    );
    Then('an open {string} alert of severity {string} exists on the transaction', async (_: unknown, rule: string, severity: string) => {
      const alert = await world.singleOpenAlert();
      expect(alert.rule).toBe(rule);
      expect(alert.severity).toBe(severity);
    });
    And('{string} and {string} each see the {string} alert', async (_: unknown, a: string, b: string, rule: string) => {
      expect((await world.view(a)).alerts.map((x) => x.rule)).toContain(rule);
      expect((await world.view(b)).alerts.map((x) => x.rule)).toContain(rule);
    });
    And('{string} sees no alerts', async (_: unknown, actor: string) => {
      expect(await world.app.listAlerts(world.session(actor))).toEqual([]);
    });
  });

  Scenario('Step 7 - Prudent records a recommendation visible to both parties', ({ Given, When, Then, And }) => {
    Given(
      'the Alpha sesame transaction exists with a published report recording {int} {string} and {int} evidence files',
      async (_: unknown, volume: number, _unit: string, files: number) => {
        await world.setupAlpha({ milestones: true, draftVolume: volume, evidenceCount: files, publish: true });
      },
    );
    When('Prudent records the recommendation {string} against the open alert', async (_: unknown, text: string) => {
      const alert = await world.singleOpenAlert();
      await world.app.recordRecommendation(world.prudent, { transactionId: world.transactionOf(), alertId: alert.id, text });
    });
    Then('{string} and {string} each see {int} recommendations on the transaction', async (_: unknown, a: string, b: string, n: number) => {
      expect((await world.view(a)).recommendations).toHaveLength(n);
      expect((await world.view(b)).recommendations).toHaveLength(n);
    });
    And('the recommendation is linked to the {string} alert', async (_: unknown, rule: string) => {
      const view = await world.view('Prudent');
      const rec = view.recommendations[0];
      const alert = view.alerts.find((x) => x.id === rec.alertId);
      expect(alert?.rule).toBe(rule);
    });
  });

  Scenario('Step 8 - A principal repayment updates outstanding exposure immediately', ({ Given, When, Then, And }) => {
    Given(
      'the Alpha sesame transaction exists with a published report recording {int} {string} and {int} evidence files',
      async (_: unknown, volume: number, _unit: string, files: number) => {
        await world.setupAlpha({ milestones: true, draftVolume: volume, evidenceCount: files, publish: true });
      },
    );
    When('Prudent records a repayment of {int} naira on {string}', async (_: unknown, amount: number, date: string) => {
      await world.recordRepayment(amount, date);
    });
    Then('{string} sees the transaction with an outstanding exposure of {int} naira', async (_: unknown, actor: string, amount: number) => {
      expect((await world.view(actor)).metrics.outstandingPrincipalKobo).toBe(naira(amount));
    });
    And('{string} sees the transaction with an outstanding obligation of {int} naira', async (_: unknown, actor: string, amount: number) => {
      expect((await world.view(actor)).metrics.outstandingPrincipalKobo).toBe(naira(amount));
    });
    And('{string} has a total portfolio exposure of {int} naira', async (_: unknown, investor: string, amount: number) => {
      expect(await world.exposureOf(investor)).toBe(naira(amount));
    });
  });

  Scenario('A milestone carries the value it is expected to reach', ({ Given, When, Then }) => {
    Given('the Alpha sesame transaction exists', async () => {
      await world.setupAlpha();
    });
    When('Prudent adds a milestone {string} due on {string} expecting {string}', async (_: unknown, title: string, due: string, expected: string) => {
      await world.app.addMilestone(world.prudent, { transactionId: world.transactionOf(), title, dueDate: due, expectedValue: expected });
    });
    Then('the milestone {string} shows an expected value of {string}', async (_: unknown, title: string, expected: string) => {
      const view = await world.app.getTransaction(world.prudent, world.transactionOf());
      expect(view.milestones.find((m) => m.title === title)?.expectedValue).toBe(expected);
    });
  });

  Scenario('A monitoring report records other observed metrics', ({ Given, When, Then, And }) => {
    Given('the Alpha sesame transaction exists', async () => {
      await world.setupAlpha();
    });
    When(
      'Prudent creates a draft monitoring report {string} recording a verified volume of {int} and observed metrics {string}',
      async (_: unknown, title: string, volume: number, metrics: string) => {
        const observedMetrics = metrics.split(';').map((pair) => {
          const [label, ...rest] = pair.split(':');
          return { label: label.trim(), value: rest.join(':').trim() };
        });
        const report = await world.app.createDraftReport(world.prudent, { transactionId: world.transactionOf(), title, narrative: 'Visit', verifiedActualVolume: volume, observedMetrics });
        world.currentReportId = report.id;
      },
    );
    Then('the report {string} lists {int} observed metrics', async (_: unknown, title: string, count: number) => {
      const view = await world.app.getTransaction(world.prudent, world.transactionOf());
      expect(view.reports.find((r) => r.title === title)?.observedMetrics).toHaveLength(count);
    });
    And('the observed metric {string} reads {string}', async (_: unknown, label: string, value: string) => {
      const view = await world.app.getTransaction(world.prudent, world.transactionOf());
      const metric = view.reports.flatMap((r) => r.observedMetrics).find((m) => m.label === label);
      expect(metric?.value).toBe(value);
    });
  });
});
