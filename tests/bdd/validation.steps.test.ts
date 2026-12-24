import { fileURLToPath } from 'node:url';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { ValidationError } from '@/lib/app/contract';
import { World } from '../support/world';

const feature = await loadFeature(fileURLToPath(new URL('../../features/validation.feature', import.meta.url)));

let world: World;
async function baseline() {
  world = new World();
  await world.addParties();
}
await baseline();

describeFeature(feature, ({ Background, Scenario, BeforeEachScenario }) => {
  BeforeEachScenario(baseline);

  Background(({ Given }) => {
    Given('the platform has Prudent staff, two investors and three investees', () => {
      expect(world.session('Prudent').role).toBe('prudent');
    });
  });

  const tryCreateTransaction = async (
    _: unknown,
    commodity: string,
    investee: string,
    investor: string,
    capital: number,
    volume: number,
    unit: string,
  ) => {
    await world.attempt(() => world.createTransaction(commodity, investee, investor, capital, volume, unit));
  };

  const rejectedAsInvalid = () => {
    world.expectRejected(ValidationError);
  };

  Scenario('Capital deployed must be positive', ({ When, Then }) => {
    When(
      'Prudent tries to create a {string} transaction for {string} financed by {string} with capital of {int} naira and an expected volume of {int} {string}',
      tryCreateTransaction,
    );
    Then('the action is rejected as invalid input', rejectedAsInvalid);
  });

  Scenario('Expected volume must be positive', ({ When, Then }) => {
    When(
      'Prudent tries to create a {string} transaction for {string} financed by {string} with capital of {int} naira and an expected volume of {int} {string}',
      tryCreateTransaction,
    );
    Then('the action is rejected as invalid input', rejectedAsInvalid);
  });

  Scenario('A transaction needs a known investee and investor', ({ When, Then }) => {
    When(
      'Prudent tries to create a {string} transaction for {string} financed by {string} with capital of {int} naira and an expected volume of {int} {string}',
      tryCreateTransaction,
    );
    Then('the action is rejected as invalid input', rejectedAsInvalid);
  });

  Scenario('A milestone needs a valid due date', ({ Given, When, Then }) => {
    Given('the Alpha sesame transaction exists', async () => {
      await world.setupAlpha();
    });
    When('Prudent tries to add a milestone {string} due on {string}', async (_: unknown, title: string, due: string) => {
      await world.attempt(() => world.addMilestone(title, due));
    });
    Then('the action is rejected as invalid input', rejectedAsInvalid);
  });

  Scenario('A verified volume cannot be negative', ({ Given, When, Then }) => {
    Given('the Alpha sesame transaction exists', async () => {
      await world.setupAlpha();
    });
    When('Prudent tries to create a draft monitoring report {string} recording a verified volume of {int}', async (_: unknown, title: string, volume: number) => {
      await world.attempt(() => world.createDraft(title, volume));
    });
    Then('the action is rejected as invalid input', rejectedAsInvalid);
  });

  Scenario('Evidence must be an image or a PDF', ({ Given, When, Then }) => {
    Given(
      'the Alpha sesame transaction exists with a draft report recording {int} {string} and {int} evidence files',
      async (_: unknown, volume: number, _unit: string, files: number) => {
        await world.setupAlpha({ draftVolume: volume, evidenceCount: files });
      },
    );
    When('Prudent tries to attach evidence {string} of type {string} to the report', async (_: unknown, file: string, type: string) => {
      await world.attempt(() => world.attachEvidence(file, type));
    });
    Then('the action is rejected as invalid input', rejectedAsInvalid);
  });

  Scenario('Evidence is capped at 10 MB', ({ Given, When, Then }) => {
    Given(
      'the Alpha sesame transaction exists with a draft report recording {int} {string} and {int} evidence files',
      async (_: unknown, volume: number, _unit: string, files: number) => {
        await world.setupAlpha({ draftVolume: volume, evidenceCount: files });
      },
    );
    When(
      'Prudent tries to attach evidence {string} of type {string} and size {int} bytes to the report',
      async (_: unknown, file: string, type: string, size: number) => {
        await world.attempt(() => world.attachEvidence(file, type, size));
      },
    );
    Then('the action is rejected as invalid input', rejectedAsInvalid);
  });

  Scenario('A recommendation cannot be empty', ({ Given, When, Then }) => {
    Given('the Alpha sesame transaction exists', async () => {
      await world.setupAlpha();
    });
    When('Prudent tries to record an empty recommendation on the transaction', async () => {
      await world.attempt(() => world.app.recordRecommendation(world.prudent, { transactionId: world.transactionOf(), text: '   ' }));
    });
    Then('the action is rejected as invalid input', rejectedAsInvalid);
  });
});
