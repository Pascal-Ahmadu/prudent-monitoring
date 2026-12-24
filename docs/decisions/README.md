# Architecture decision records

Short records of the choices that shape this codebase, in the order they were made.
Each one states the context, the decision, and what we gave up. New decisions get the
next number; superseded ones are marked, never deleted.

| # | Decision |
|---|---|
| [0001](0001-cloudflare-workers-and-d1.md) | Deploy on Cloudflare Workers with D1 rather than Vercel with Postgres |
| [0002](0002-ports-and-adapters.md) | Pure domain, use-case layer over ports, adapters at the edge |
| [0003](0003-money-as-integer-kobo.md) | Money is stored and computed as integer kobo |
| 0004 | Only published reports count; publish runs the shortfall rule, cron runs everything (record pending; see lib/app/contract.ts header) |
| [0005](0005-not-found-for-out-of-scope-reads.md) | Out-of-scope reads return not-found, never access-denied |
| [0006](0006-simulated-prices-are-labelled.md) | Simulated market data is allowed but always labelled, and never silently used |
| [0007](0007-seed-through-use-cases.md) | Seed data is produced by the use cases, not inserted raw |
| [0008](0008-spec-first-tests.md) | Contracts and executable specifications are written before implementation |
| [0009](0009-custom-worker-entry-for-cron.md) | A custom Worker entry wraps OpenNext to add the cron handler |
| [0010](0010-ai-drafting.md) | AI drafts alert notes and recommendations behind a port; humans approve before anything is saved |
