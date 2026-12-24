import { fileURLToPath } from 'node:url';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { AccessDeniedError, NotFoundError, ValidationError } from '@/lib/app/contract';
import type { Role } from '@/lib/domain/types';
import { nameList, World } from '../support/world';

const feature = await loadFeature(fileURLToPath(new URL('../../features/access-control.feature', import.meta.url)));

let world: World;
async function baseline() {
  world = new World();
  await world.seedSampleData();
}
await baseline();

const investorsWithAccess = async (investee: string) =>
  (await world.app.getInvesteeDashboard(world.session(investee))).investorsWithAccess.map((i) => i.name).sort();

describeFeature(feature, ({ Background, Scenario, BeforeEachScenario }) => {
  BeforeEachScenario(baseline);

  Background(({ Given }) => {
    Given('the sample portfolio is loaded', async () => {
      expect(await world.visibleInvesteeNames('Prudent')).toHaveLength(3);
    });
  });

  Scenario('Prudent sees every transaction', ({ Then }) => {
    Then('Prudent can see exactly the transactions of {string}', async (_: unknown, list: string) => {
      expect(await world.visibleInvesteeNames('Prudent')).toEqual(nameList(list));
    });
  });

  Scenario('An investor sees only the transactions it financed', ({ Then }) => {
    Then(
      '{string} can see exactly the transactions of {string} while {string} can see exactly {string}',
      async (_: unknown, a: string, listA: string, b: string, listB: string) => {
        expect(await world.visibleInvesteeNames(a)).toEqual(nameList(listA));
        expect(await world.visibleInvesteeNames(b)).toEqual(nameList(listB));
      },
    );
  });

  Scenario('An investee sees only its own transactions', ({ Then }) => {
    Then(
      '{string} can see exactly the transactions of {string} while {string} can see exactly {string}',
      async (_: unknown, a: string, listA: string, b: string, listB: string) => {
        expect(await world.visibleInvesteeNames(a)).toEqual(nameList(listA));
        expect(await world.visibleInvesteeNames(b)).toEqual(nameList(listB));
      },
    );
  });

  Scenario("Requesting another investor's transaction directly does not reveal it", ({ When, Then }) => {
    When('{string} requests the {string} transaction', async (_: unknown, actor: string, investee: string) => {
      await world.attempt(() => world.view(actor, investee));
    });
    Then('the request fails as not found', () => {
      world.expectRejected(NotFoundError);
    });
  });

  Scenario("Requesting another investee's transaction directly does not reveal it", ({ When, Then }) => {
    When('{string} requests the {string} transaction', async (_: unknown, actor: string, investee: string) => {
      await world.attempt(() => world.view(actor, investee));
    });
    Then('the request fails as not found', () => {
      world.expectRejected(NotFoundError);
    });
  });

  Scenario('An investor cannot write monitoring data', ({ When, Then }) => {
    When('{string} tries to create a draft report on the {string} transaction', async (_: unknown, actor: string, investee: string) => {
      await world.attempt(() => world.createDraft('Unauthorised', 10, investee, world.session(actor)));
    });
    Then('the action is rejected as access denied', () => {
      world.expectRejected(AccessDeniedError);
    });
  });

  Scenario('An investee cannot record its own monitoring data', ({ When, Then }) => {
    When('{string} tries to create a draft report on the {string} transaction', async (_: unknown, actor: string, investee: string) => {
      await world.attempt(() => world.createDraft('Self-reported', 100, investee, world.session(actor)));
    });
    Then('the action is rejected as access denied', () => {
      world.expectRejected(AccessDeniedError);
    });
  });

  Scenario('Only Prudent can record repayments', ({ When, Then }) => {
    When('{string} tries to record a repayment of {int} naira on the {string} transaction', async (_: unknown, actor: string, amount: number, investee: string) => {
      await world.attempt(() => world.recordRepayment(amount, '2026-12-22', investee, world.session(actor)));
    });
    Then('the action is rejected as access denied', () => {
      world.expectRejected(AccessDeniedError);
    });
  });

  Scenario("An investee cannot revoke an investor's authorised access", ({ When, Then, And }) => {
    When('{string} tries to reassign the {string} transaction to {string}', async (_: unknown, actor: string, investee: string, investor: string) => {
      await world.attempt(() => world.app.assignInvestor(world.session(actor), world.transactionOf(investee), world.party(investor)));
    });
    Then('the action is rejected as access denied', () => {
      world.expectRejected(AccessDeniedError);
    });
    And('{string} can see exactly the transactions of {string}', async (_: unknown, actor: string, list: string) => {
      expect(await world.visibleInvesteeNames(actor)).toEqual(nameList(list));
    });
  });

  Scenario('Prudent can reassign the investor on a transaction', ({ When, Then }) => {
    When('Prudent reassigns the {string} transaction to {string}', async (_: unknown, investee: string, investor: string) => {
      await world.app.assignInvestor(world.prudent, world.transactionOf(investee), world.party(investor));
    });
    Then(
      '{string} can see exactly the transactions of {string} while {string} can see exactly {string}',
      async (_: unknown, a: string, listA: string, b: string, listB: string) => {
        expect(await world.visibleInvesteeNames(a)).toEqual(nameList(listA));
        expect(await world.visibleInvesteeNames(b)).toEqual(nameList(listB));
      },
    );
  });

  Scenario('An investee can see which investors have access to its records', ({ Then }) => {
    Then(
      '{string} sees that the investors with access are {string} while {string} sees {string}',
      async (_: unknown, a: string, listA: string, b: string, listB: string) => {
        expect(await investorsWithAccess(a)).toEqual(nameList(listA));
        expect(await investorsWithAccess(b)).toEqual(nameList(listB));
      },
    );
  });

  Scenario('Only Prudent can read the audit log', ({ When, Then, And }) => {
    When('{string} requests the audit log', async (_: unknown, actor: string) => {
      await world.attempt(() => world.app.listAuditLog(world.session(actor)));
    });
    Then('the action is rejected as access denied', () => {
      world.expectRejected(AccessDeniedError);
    });
    And('Prudent can read the audit log', async () => {
      expect((await world.app.listAuditLog(world.prudent)).length).toBeGreaterThan(0);
    });
  });

  const createUser = (actor: string, email: string, party: string, role: Role) =>
    world.app.createUser(world.session(actor), { email, name: email.split('@')[0], role, partyId: world.party(party) });

  Scenario('Prudent creates a portal login for an investor', ({ When, Then }) => {
    When('Prudent creates the user {string} for {string} with the {string} role', async (_: unknown, email: string, party: string, role: string) => {
      world.addUser(await createUser('Prudent', email, party, role as Role));
    });
    Then('{string} can see exactly the transactions of {string}', async (_: unknown, actor: string, list: string) => {
      expect(await world.visibleInvesteeNames(actor)).toEqual(nameList(list));
    });
  });

  Scenario('A login for an investee only sees that investee', ({ When, Then }) => {
    When('Prudent creates the user {string} for {string} with the {string} role', async (_: unknown, email: string, party: string, role: string) => {
      world.addUser(await createUser('Prudent', email, party, role as Role));
    });
    Then('{string} can see exactly the transactions of {string}', async (_: unknown, actor: string, list: string) => {
      expect(await world.visibleInvesteeNames(actor)).toEqual(nameList(list));
    });
  });

  Scenario('A login cannot be created for a party that does not exist', ({ When, Then }) => {
    When('Prudent tries to create the user {string} for {string} with the {string} role', async (_: unknown, email: string, party: string, role: string) => {
      await world.attempt(() => createUser('Prudent', email, party, role as Role));
    });
    Then('the action is rejected as invalid input', () => {
      world.expectRejected(ValidationError);
    });
  });

  Scenario('A login cannot reuse an email', ({ When, Then }) => {
    When('Prudent tries to create the user {string} for {string} with the {string} role', async (_: unknown, email: string, party: string, role: string) => {
      await world.attempt(() => createUser('Prudent', email, party, role as Role));
    });
    Then('the action is rejected as invalid input', () => {
      world.expectRejected(ValidationError);
    });
  });

  Scenario('Only Prudent can create logins', ({ When, Then }) => {
    When('{string} tries to create the user {string} for {string} with the {string} role', async (_: unknown, actor: string, email: string, party: string, role: string) => {
      await world.attempt(() => createUser(actor, email, party, role as Role));
    });
    Then('the action is rejected as access denied', () => {
      world.expectRejected(AccessDeniedError);
    });
  });
});
