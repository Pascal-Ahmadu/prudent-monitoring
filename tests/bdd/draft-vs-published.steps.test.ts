import { fileURLToPath } from 'node:url';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { InvalidTransitionError } from '@/lib/app/contract';
import { World } from '../support/world';

const feature = await loadFeature(fileURLToPath(new URL('../../features/draft-vs-published.feature', import.meta.url)));

let world: World;
async function baseline() {
  world = new World();
  await world.seedSampleData();
}
await baseline();

const historyOf = (s: string) => s.split(',').map((x) => x.trim());

describeFeature(feature, ({ Background, Scenario, BeforeEachScenario }) => {
  BeforeEachScenario(baseline);

  Background(({ Given, And }) => {
    Given('the sample portfolio is loaded', async () => {
      expect(await world.visibleInvesteeNames('Prudent')).toEqual(['Alpha Commodities', 'Horizon Trading', 'Meridian Minerals']);
    });
    And('the clock reads {string}', (_: unknown, iso: string) => {
      world.clock.set(iso);
    });
  });

  Scenario('A draft recording a different volume does not move verified metrics', ({ Given, Then, And }) => {
    Given('Prudent has a draft report on the {string} transaction recording a verified volume of {int}', async (_: unknown, investee: string, volume: number) => {
      await world.createDraft('Follow-up visit', volume, investee);
    });
    Then('the verified volume on the {string} transaction is {int}', async (_: unknown, investee: string, volume: number) => {
      expect((await world.view('Prudent', investee)).metrics.verifiedActualVolume).toBe(volume);
    });
    And('{string} sees {int} reports on the {string} transaction', async (_: unknown, actor: string, n: number, investee: string) => {
      expect((await world.view(actor, investee)).reports).toHaveLength(n);
    });
  });

  Scenario('Verification alone does not publish', ({ Given, When, Then, And }) => {
    Given('Prudent has a draft report on the {string} transaction recording a verified volume of {int}', async (_: unknown, investee: string, volume: number) => {
      await world.createDraft('Follow-up visit', volume, investee);
    });
    When('Prudent verifies that report', async () => {
      await world.verifyReport();
    });
    Then('{string} sees {int} reports on the {string} transaction', async (_: unknown, actor: string, n: number, investee: string) => {
      expect((await world.view(actor, investee)).reports).toHaveLength(n);
    });
    And('the verified volume on the {string} transaction is unknown', async (_: unknown, investee: string) => {
      expect((await world.view('Prudent', investee)).metrics.verifiedActualVolume).toBeNull();
    });
  });

  Scenario('A report cannot be published before it is verified', ({ Given, When, Then, And }) => {
    Given('Prudent has a draft report on the {string} transaction recording a verified volume of {int}', async (_: unknown, investee: string, volume: number) => {
      await world.createDraft('Follow-up visit', volume, investee);
    });
    When('Prudent tries to publish that report', async () => {
      await world.attempt(() => world.publishReport());
    });
    Then('the action is rejected as an invalid transition', () => {
      world.expectRejected(InvalidTransitionError);
    });
    And('{string} sees {int} reports on the {string} transaction', async (_: unknown, actor: string, n: number, investee: string) => {
      expect((await world.view(actor, investee)).reports).toHaveLength(n);
    });
  });

  Scenario('A report cannot be verified twice', ({ Given, And, When, Then }) => {
    Given('Prudent has a draft report on the {string} transaction recording a verified volume of {int}', async (_: unknown, investee: string, volume: number) => {
      await world.createDraft('Follow-up visit', volume, investee);
    });
    And('Prudent has verified that report', async () => {
      await world.verifyReport();
    });
    When('Prudent tries to verify that report again', async () => {
      await world.attempt(() => world.verifyReport());
    });
    Then('the action is rejected as an invalid transition', () => {
      world.expectRejected(InvalidTransitionError);
    });
  });

  Scenario('A published report cannot be edited as if it were a draft', ({ When, Then }) => {
    When('Prudent tries to edit the published report on the {string} transaction as a draft', async (_: unknown, investee: string) => {
      const report = await world.publishedReportOf(investee);
      await world.attempt(() => world.app.updateDraftReport(world.prudent, report.id, { narrative: 'Sneaky edit' }));
    });
    Then('the action is rejected as an invalid transition', () => {
      world.expectRejected(InvalidTransitionError);
    });
  });

  Scenario('Amending a published report keeps its history and bumps its version', ({ When, Then, And }) => {
    When('Prudent amends the published report on the {string} transaction with the note {string}', async (_: unknown, investee: string, note: string) => {
      const report = await world.publishedReportOf(investee);
      await world.app.amendPublishedReport(world.prudent, report.id, { narrative: `${report.narrative} (amended)`, note });
    });
    Then('that report is at version {int}', async (_: unknown, version: number) => {
      const report = (await world.view('Prudent')).reports.find((r) => r.id === world.reportId);
      expect(report?.version).toBe(version);
    });
    And('the history of that report reads {string}', async (_: unknown, expected: string) => {
      expect(await world.history()).toEqual(historyOf(expected));
    });
    And('the amendment records the note {string}', async (_: unknown, note: string) => {
      const events = await world.app.getReportHistory(world.prudent, world.reportId);
      const amended = events.find((e) => e.type === 'amended');
      expect(amended?.note).toBe(note);
      expect(amended?.version).toBe(2);
    });
    And('{string} sees {int} reports on the {string} transaction', async (_: unknown, actor: string, n: number, investee: string) => {
      expect((await world.view(actor, investee)).reports).toHaveLength(n);
    });
  });

  Scenario('Evidence on a draft is invisible until publication', ({ Given, And, Then, When }) => {
    Given('Prudent has a draft report on the {string} transaction recording a verified volume of {int}', async (_: unknown, investee: string, volume: number) => {
      await world.createDraft('Follow-up visit', volume, investee);
    });
    And('Prudent attaches evidence {string} of type {string} to that report', async (_: unknown, file: string, type: string) => {
      await world.attachEvidence(file, type);
    });
    Then('{string} sees {int} evidence files on its transaction', async (_: unknown, investee: string, n: number) => {
      expect((await world.view(investee, investee)).evidence).toHaveLength(n);
    });
    When('Prudent verifies and publishes that report', async () => {
      await world.verifyReport();
      await world.publishReport();
    });
    Then('{string} now sees {int} evidence files on its transaction', async (_: unknown, investee: string, n: number) => {
      expect((await world.view(investee, investee)).evidence).toHaveLength(n);
    });
    And('{string} sees {int} evidence files on the {string} transaction', async (_: unknown, actor: string, n: number, investee: string) => {
      expect((await world.view(actor, investee)).evidence).toHaveLength(n);
    });
  });

  Scenario('Seeded draft reports are not counted anywhere outside Prudent', ({ Then, And }) => {
    Then('Prudent sees {int} reports on the {string} transaction', async (_: unknown, n: number, investee: string) => {
      expect((await world.view('Prudent', investee)).reports).toHaveLength(n);
    });
    And('{string} sees {int} reports on its transaction', async (_: unknown, investee: string, n: number) => {
      expect((await world.view(investee, investee)).reports).toHaveLength(n);
    });
  });
});
