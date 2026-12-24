# 0007. Seed data is produced by the use cases, not inserted raw

**Status:** accepted · **Date:** 2026-12-24

## Context

Reviewers log in to a pre-populated portfolio. The brief asks for a traceable history of
creation, verification and amendment, and for metrics that are computed rather than
stored.

## Decision

`lib/seed/seed.ts` replays the sample portfolio through `createTransaction`,
`addMilestone`, `createDraftReport`, `verifyReport`, `publishReport` and
`recordRepayment` under a fixed clock set to each record's historical timestamp. The BDD
world, the SQL seed generator and local development all call it.

For D1, `scripts/generate-seed-sql.ts` runs the same replay against a scratch SQLite
database and dumps every table as idempotent SQL (`drizzle/seed.sql`), applied with
`wrangler d1 execute`. Ids are sequential and the clock is fixed, so the output is
reproducible apart from password salts.

## Consequences

- Seeded transactions carry real audit entries, report events and the Alpha shortfall
  alert, raised by the same rule code production uses.
- The seed cannot drift from the domain rules: if a use case changes, the seed changes.
- Seeding needs the application layer, so it cannot run from a bare SQL console. The
  generated SQL file is the escape hatch, and CI checks it still generates cleanly.
