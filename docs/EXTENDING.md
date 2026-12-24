# Extending the system

Two changes a reviewer is likely to ask for, traced file by file. Both follow the same shape: domain first, then the application contract, then storage, then the screen. Tests sit beside each layer, so you can stop after any step and still have a green suite.

## Add an alert rule

Example: raise a `repayment_overdue` alert when a transaction has passed its end date with principal still outstanding.

1. **Name it.** `lib/domain/types.ts`: add `'repayment_overdue'` to the `AlertRule` union.
2. **Write the rule.** `lib/domain/alerts.ts`: add a function with the same signature as `milestoneOverdue`, returning an `AlertCandidate` or `null`, and `push()` it inside `evaluateAlertRules`. Add the name to `ALL_ALERT_RULES`. The input already carries the transaction, its reports, milestones and `now`; outstanding principal comes from `lib/domain/transactions.ts`. Rules never read the database and never dedupe: the application layer suppresses a rule that is already open.
3. **Label it.** `lib/utils/format.ts`: add the human label to `RULE_LABEL`, which every alerts table and badge uses.
4. **Storage.** `lib/db/schema.ts`: add the name to the `enum` on `alerts.rule`. The enum is type-level only in SQLite, so no migration is needed.
5. **Tests.** `tests/domain/alerts.test.ts`: one case that fires, one that does not, one that is suppressed while open. If the behaviour is part of the product promise, add a scenario to `features/risk-alerts.feature` and a step in `tests/bdd/risk-alerts.steps.test.ts`; the existing steps for `milestone_overdue` show the pattern.
6. **When it runs.** Nothing else. `app.evaluateRisks()` runs every rule in `ALL_ALERT_RULES`, on publish, on the six-hourly cron and on the Run risk check button, and the audit log records each raised alert.

Files touched: 5. Time: about twenty minutes.

## Add a field to a transaction

Example: a `warehouseLocation` string that Prudent records and all three portals display.

1. **Domain type.** `lib/domain/types.ts`: add `warehouseLocation: string | null` to `Transaction`.
2. **Column and migration.** `lib/db/schema.ts`: add `warehouseLocation: text('warehouse_location')` to the `transactions` table. Then:
   ```bash
   npm run db:generate      # writes drizzle/migrations/0002_*.sql
   npm run db:migrate       # applies it locally; CI and deploy apply it remotely
   ```
   The D1 store maps columns by name through Drizzle, so no store code changes.
3. **Input contract and validation.** `lib/app/contract.ts`: add the field to `NewTransactionInput`. `lib/app/validation.ts`: add it to `newTransactionSchema`, for example `z.string().trim().max(120).nullable().default(null)`. `createTransaction` in `lib/app/monitoring-app.ts` spreads the validated input into the record, so it needs no change unless the field is derived.
4. **Seed.** `lib/seed/sample-data.ts`: give the three sample transactions a value, then `npm run seed:generate`. CI fails if the generated SQL is stale, which is deliberate.
5. **Form.** `app/(portal)/prudent/transactions/_components/AddTransactionModal.tsx`: add an `InputField` with `name="warehouseLocation"`; `app/(portal)/prudent/transactions/actions.ts`: read it with `str(formData, 'warehouseLocation')` in `createTransactionAction` and pass it to `app.createTransaction`. Field errors map back to the input by name through `fieldErrors`.
6. **Display.** `app/(portal)/prudent/transactions/[id]/page.tsx` (Prudent) and `components/portal/TransactionReadOnly.tsx` (investor and investee) each have a header line under the title; add the value there. The list table (`app/(portal)/prudent/_components/TransactionsTable.tsx`) only needs it if it should be a column or a filter.
7. **Tests.** `tests/bdd/validation.steps.test.ts` already exercises `createTransaction` through the contract; add the field to the valid input there and one case for its validation rule.

Files touched: 8 plus the generated migration. Time: about forty minutes.

## Why it is laid out this way

Every write goes through one use case in `lib/app/monitoring-app.ts` that checks the session, validates, writes, and appends to the audit log. A new rule or field therefore inherits scope checks, validation errors on the form, the audit trail and the investor-facing filters without any new code for them. That is what the layering buys; the cost is that a change touches a handful of small files rather than one large one.
