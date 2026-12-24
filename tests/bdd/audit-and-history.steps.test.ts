import { fileURLToPath } from 'node:url';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { World } from '../support/world';

const feature = await loadFeature(fileURLToPath(new URL('../../features/audit-and-history.feature', import.meta.url)));

let world: World;
async function baseline() {
  world = new World();
  await world.seedSampleData();
}
await baseline();

const list = (s: string) => s.split(',').map((x) => x.trim());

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

  Scenario('Recording a repayment leaves an audit entry', ({ When, Then, And }) => {
    When('Prudent records a repayment of {int} naira on the {string} transaction dated {string}', async (_: unknown, amount: number, investee: string, date: string) => {
      await world.recordRepayment(amount, date, investee);
    });
    Then('the latest audit entry is {string} by the Prudent user at {string}', async (_: unknown, action: string, at: string) => {
      const entries = await world.app.listAuditLog(world.prudent);
      const latest = entries[entries.length - 1];
      expect(latest.action).toBe(action);
      expect(latest.actorUserId).toBe(world.prudent.userId);
      expect(latest.at).toBe(at);
    });
    And('the latest audit entry refers to the {string} transaction', async (_: unknown, investee: string) => {
      const entries = await world.app.listAuditLog(world.prudent);
      const latest = entries[entries.length - 1];
      expect(latest.details.transactionId).toBe(world.transactionOf(investee));
    });
  });

  Scenario('Publishing a report leaves an audit trail including the alert it raised', ({ Given, When, Then }) => {
    Given('Prudent has a draft report on the {string} transaction recording a verified volume of {int}', async (_: unknown, investee: string, volume: number) => {
      await world.createDraft('Follow-up visit', volume, investee);
    });
    When('Prudent verifies and publishes that report', async () => {
      await world.verifyReport();
      await world.publishReport();
    });
    Then('the most recent audit actions are {string}', async (_: unknown, expected: string) => {
      const wanted = list(expected);
      const actions = await world.auditActions();
      expect(actions.slice(-wanted.length)).toEqual(wanted);
    });
  });

  Scenario('Report history records who did what and when', ({ Given, And, When, Then }) => {
    Given('Prudent has a draft report on the {string} transaction recording a verified volume of {int}', async (_: unknown, investee: string, volume: number) => {
      await world.createDraft('Follow-up visit', volume, investee);
    });
    And('the clock reads {string}', (_: unknown, iso: string) => {
      world.clock.set(iso);
    });
    When('Prudent verifies that report', async () => {
      await world.verifyReport();
    });
    And('the clock advances to {string}', (_: unknown, iso: string) => {
      world.clock.set(iso);
    });
    And('Prudent publishes that report', async () => {
      await world.publishReport();
    });
    Then('the history of that report reads {string}', async (_: unknown, expected: string) => {
      expect(await world.history()).toEqual(list(expected));
    });
    And(
      'the history of that report shows {string} at {string} and {string} at {string}, both by the Prudent user',
      async (_: unknown, typeA: string, atA: string, typeB: string, atB: string) => {
        const events = await world.app.getReportHistory(world.prudent, world.reportId);
        const a = events.find((e) => e.type === typeA);
        const b = events.find((e) => e.type === typeB);
        expect(a?.at).toBe(atA);
        expect(b?.at).toBe(atB);
        expect(a?.actorUserId).toBe(world.prudent.userId);
        expect(b?.actorUserId).toBe(world.prudent.userId);
      },
    );
  });

  Scenario('Seeded data was created through the same audited path', ({ Then }) => {
    Then('the audit log contains at least {int} {string} entries', async (_: unknown, n: number, action: string) => {
      const actions = await world.auditActions();
      expect(actions.filter((a) => a === action).length).toBeGreaterThanOrEqual(n);
    });
  });
});
