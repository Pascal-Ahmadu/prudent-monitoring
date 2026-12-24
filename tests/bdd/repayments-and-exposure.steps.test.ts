import { fileURLToPath } from 'node:url';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { ValidationError } from '@/lib/app/contract';
import { naira, World } from '../support/world';

const feature = await loadFeature(fileURLToPath(new URL('../../features/repayments-and-exposure.feature', import.meta.url)));

let world: World;
async function baseline() {
  world = new World();
  await world.seedSampleData();
}
await baseline();

describeFeature(feature, ({ Background, Scenario, BeforeEachScenario }) => {
  BeforeEachScenario(baseline);

  Background(({ Given }) => {
    Given('the sample portfolio is loaded', async () => {
      expect(await world.visibleInvesteeNames('Prudent')).toHaveLength(3);
    });
  });

  Scenario('Portfolio exposure is derived from the sample data', ({ Then }) => {
    Then('{string} has a total portfolio exposure of {int} naira and {string} has {int} naira', async (_: unknown, a: string, ea: number, b: string, eb: number) => {
      expect(await world.exposureOf(a)).toBe(naira(ea));
      expect(await world.exposureOf(b)).toBe(naira(eb));
    });
  });

  Scenario('Portfolio totals reconcile', ({ Then }) => {
    Then(
      '{string} has a portfolio of {int} transactions with {int} naira deployed and {int} naira repaid',
      async (_: unknown, investor: string, count: number, deployed: number, repaid: number) => {
        const { summary } = await world.app.getInvestorDashboard(world.session(investor));
        expect(summary.transactionCount).toBe(count);
        expect(summary.totalDeployedKobo).toBe(naira(deployed));
        expect(summary.totalRepaidKobo).toBe(naira(repaid));
        expect(summary.totalRepaidKobo + summary.totalExposureKobo).toBe(summary.totalDeployedKobo);
      },
    );
  });

  Scenario('Each investee sees its own outstanding obligation', ({ Then }) => {
    Then(
      'the outstanding obligations are {int} naira for {string}, {int} naira for {string} and {int} naira for {string}',
      async (_: unknown, oa: number, a: string, ob: number, b: string, oc: number, c: string) => {
        expect(await world.obligationOf(a)).toBe(naira(oa));
        expect(await world.obligationOf(b)).toBe(naira(ob));
        expect(await world.obligationOf(c)).toBe(naira(oc));
      },
    );
  });

  Scenario('A repayment reduces exposure for the right investor only', ({ When, Then, And }) => {
    When('Prudent records a repayment of {int} naira on the {string} transaction dated {string}', async (_: unknown, amount: number, investee: string, date: string) => {
      await world.recordRepayment(amount, date, investee);
    });
    Then('{string} has a total portfolio exposure of {int} naira', async (_: unknown, investor: string, amount: number) => {
      expect(await world.exposureOf(investor)).toBe(naira(amount));
    });
    And('{string} still has a total portfolio exposure of {int} naira', async (_: unknown, investor: string, amount: number) => {
      expect(await world.exposureOf(investor)).toBe(naira(amount));
    });
    And('{string} has a total outstanding obligation of {int} naira', async (_: unknown, investee: string, amount: number) => {
      expect(await world.obligationOf(investee)).toBe(naira(amount));
    });
  });

  Scenario('A repayment larger than the outstanding principal is rejected', ({ When, Then, And }) => {
    When('Prudent tries to record a repayment of {int} naira on the {string} transaction dated {string}', async (_: unknown, amount: number, investee: string, date: string) => {
      await world.attempt(() => world.recordRepayment(amount, date, investee));
    });
    Then('the action is rejected as invalid input', () => {
      world.expectRejected(ValidationError);
    });
    And('{string} has a total portfolio exposure of {int} naira', async (_: unknown, investor: string, amount: number) => {
      expect(await world.exposureOf(investor)).toBe(naira(amount));
    });
  });

  Scenario('A repayment must be a positive amount', ({ When, Then }) => {
    When('Prudent tries to record a repayment of {int} naira on the {string} transaction dated {string}', async (_: unknown, amount: number, investee: string, date: string) => {
      await world.attempt(() => world.recordRepayment(amount, date, investee));
    });
    Then('the action is rejected as invalid input', () => {
      world.expectRejected(ValidationError);
    });
  });

  Scenario('Repaying the full balance brings exposure to zero', ({ When, Then, And }) => {
    When('Prudent records a repayment of {int} naira on the {string} transaction dated {string}', async (_: unknown, amount: number, investee: string, date: string) => {
      await world.recordRepayment(amount, date, investee);
    });
    Then('{string} has a total outstanding obligation of {int} naira', async (_: unknown, investee: string, amount: number) => {
      expect(await world.obligationOf(investee)).toBe(naira(amount));
    });
    And('{string} has a total portfolio exposure of {int} naira', async (_: unknown, investor: string, amount: number) => {
      expect(await world.exposureOf(investor)).toBe(naira(amount));
    });
  });
});
