# Technical document

How Prudent Monitoring is built, why, and what I would do next. The PRD describes the product; this describes the system. Decisions with trade-offs have their own ADRs under `decisions/`.

## 1. Shape of the system

```
          ┌──────────────────────────── Cloudflare Worker ────────────────────────────┐
browser ──►  Next.js 16 (App Router) via OpenNext  ──►  lib/app (use cases)  ──►  ports │
          │     server components, server actions,         access control,     Store ──► D1
          │     route handlers (CSV, evidence)              validation, audit   Blob  ──► R2
          │  worker.ts: cron "0 */6 * * *" ──► lib/market/refresh ──► Yahoo, open.er-api    │
          └────────────────────────────────────────────────────────────────────────────┘
```

**Hexagonal, deliberately.** `lib/domain` is pure TypeScript: metrics, alert rules, timelines, unit conversions. `lib/app` implements the `MonitoringApp` contract: every use case takes the caller's session first, enforces scope, validates with zod, writes an audit entry. Everything outside (D1, R2, Yahoo, Anthropic, React) is an adapter behind a port. The BDD suite drives the contract directly over in-memory ports, so the rules were green before a single page existed (ADR 0002, 0008).

**Why Cloudflare.** The brief asked for it, and it fits: one Worker serves the app, runs the cron, and talks to D1 and R2 with no servers to keep warm. OpenNext adapts Next.js; a small custom entry adds the scheduled handler (ADR 0001, 0009). Cost at this scale rounds to zero.

## 2. Data model

Tables (Drizzle schema in `lib/db/schema.ts`): users, credentials, sessions, investors, investees, transactions, milestones, reports, report_events, evidence, repayments, alerts, recommendations, audit_log, price_snapshots, fx_rates.

- **Money is integer kobo** everywhere (ADR 0003). Formatting happens at the edge.
- **Reports carry a version**; every verify, publish and amend writes a `report_events` row, so history is reconstructible and amendments carry a reason. Besides the verified volume a report records other observed metrics (label and value pairs, stored as JSON); milestones record the value they are expected to reach.
- **Audit log is append-only** and written by the use cases, not the UI. The dashboard's "monitoring activity" chart and "vs last month" deltas are computed from it.
- **Seed data is produced through the use cases** (`scripts/generate-seed-sql.ts`), so the SQL in `drizzle/seed.sql` can never disagree with the rules (ADR 0007). CI fails if regenerating it changes the file.

## 3. Access control

A session has a role and, for investors and investees, a party id. `lib/access/scope.ts` turns that into a scope; the use cases filter by it. Three properties matter:

1. Writes are Prudent-only. Any other role gets `AccessDeniedError`.
2. Reads outside scope throw `NotFoundError`, which becomes a 404 page or response. An investor cannot tell whether another investor's transaction exists (ADR 0005).
3. Investors and investees only ever see **published** reports and their evidence; drafts and verified-but-unpublished reports are filtered out before the view is built.

Evidence downloads go through the same path: the route asks the app for the transaction view and only serves the file if the evidence id is in it.

Sessions are opaque random tokens stored hashed; passwords use PBKDF2-SHA256 with 100k iterations through Web Crypto, which runs on Workers without Node.

## 4. Metrics and rules

All in `lib/domain`, all pure, all unit-tested:

| Metric | Definition |
| --- | --- |
| Outstanding principal | capital deployed minus repayments |
| Procurement deviation | (expected volume minus latest verified volume) / expected |
| Estimated gross margin | (projected selling price minus procurement price) / projected |
| Price exposure | (market price minus projected selling price) / projected |
| Market value of stock | verified volume times market price |

Rules (`lib/domain/alerts.ts`): `procurement_shortfall` (deviation above the transaction's threshold), `milestone_overdue`, `adverse_price_move` (market below projection by more than the tolerance), `stale_market_data`. Publishing a report evaluates only the rule whose inputs it changed; the six-hourly cron evaluates all rules for all transactions. Alerts are idempotent: a rule that is still true does not raise a duplicate.

## 5. Market data

`lib/market` has a provider port with two adapters. Soybeans: Yahoo Finance CBOT futures (`ZS=F`), cents per bushel converted to USD per tonne using the 60 lb bushel. Sesame and lithium: a simulated series with a daily drift, because no credible free live feed exists; every snapshot carries `isSimulated` and the UI labels it on every surface (ADR 0006). USD/NGN comes from open.er-api.com. A snapshot older than the staleness window raises the `stale_market_data` alert rather than silently showing an old number.

## 6. The web layer

- **Server components read, server actions write.** Pages call the app layer directly; no internal HTTP API. Forms post to server actions that re-check the session, call a use case, map errors to field messages and revalidate the paths that changed.
- **URL as state** for every list: tab, search, filters, date range, sort and page live in query params, so views are linkable and the back button works.
- **UI from the Figma spec**: header with tab navigation and submenus, KPI cards, chart cards, the list page pattern (tabs, search and filters, table card), modal, confirmation modal, form cards, custom select, calendar and date range pickers, toggle, dropzone. All icons are Heroicons.
- **Charts are hand-drawn SVG** (`components/charts`) rather than a charting library: three chart kinds, small bundle, no client-side data fetching.
- **Confirmation before anything hard to undo**: sign out, running the risk check, acknowledging, verifying, publishing, completing a milestone.
- **Feedback is uniform** (`components/ui/action-feedback.tsx`): a successful action becomes a toast (bottom-right, auto-dismiss, paused on hover); a failure that is not a field-level validation error opens an error modal that must be dismissed; field errors stay inline next to their inputs. Modals focus their first field on open.
- **Skeleton loading states** mirror each page's shape (`components/ui/skeleton.tsx`, `loading.tsx` per route). Dashboards and the transactions list sit in `(home)` and `(list)` route groups so their skeleton does not wrap the detail routes: a `loading.tsx` above `[id]` would stream a 200 shell before `notFound()` runs and break the scoped-404 guarantee.

## 7. AI drafting

One capability, behind a port (ADR 0010). The model receives structured facts about a single alert and returns two to four sentences; the analyst edits and submits through the normal action. Nothing is stored unreviewed, the audit log records that a draft was requested, and the feature is absent when no key is configured. The adapter calls the Messages API over `fetch` (no SDK) so it runs on Workers; network failures are retried twice; API errors are logged with their body and surfaced as one line.

## 8. Testing

Over 470 tests in four layers, run by `npm test` and in CI (the browser layer by `npm run test:e2e`):

- **Domain unit tests**: metrics, rules, timelines, unit conversions, money.
- **BDD features** (`features/*.feature`, `@amiceli/vitest-cucumber`): access control, report lifecycle, alerts, pricing, written from the brief before implementation.
- **Adapter tests**: Drizzle store over `node:sqlite`, Yahoo provider against a captured fixture, Anthropic adapter and blob stores against fakes.
- **Browser tests** (Playwright, `tests/e2e`): sign-in per role, the scoped 404, the report lifecycle through the UI, alert triage. Run in CI against the dev server and local D1.

## 9. Operations

- **CI** (`.github/workflows/ci.yml`): lint, typecheck, tests, seed reproducibility, OpenNext build. Linux is authoritative because OpenNext is not fully supported on Windows.
- **Deploy**: `npm run deploy`. Secrets via `wrangler secret`. D1 migrations with `wrangler d1 migrations apply`.
- **Observability**: Workers observability is on; the app logs structured JSON events (`action.failed`, `ai.draft_failed`, market refresh outcomes).
- **Cron**: `0 */6 * * *` refreshes prices and runs all rules. Locally: `wrangler dev --test-scheduled`.

## 10. Known limitations and next steps

- Investor and investee users cannot open a transaction detail page yet; they see everything on their dashboards and alerts pages. A read-only detail view is the next screen.
- The R2 bucket must be created with a token that has R2 scope; until then uploads report "File storage is not configured" and everything else works.
- Price history fills in over time; a fresh database has one snapshot per commodity, so trend charts start flat.
- Focus outlines were removed at the product owner's request; restoring a subtle ring is a one-line change if keyboard accessibility is required.
- Cache Components are off because OpenNext does not fully support them on Cloudflare yet.
- No email or push notifications; the bell shows unresolved alerts on sign-in.
- Single-tenant by design: one Prudent, many investors and investees. Multi-tenancy would add a tenant id to the scope, not a new architecture.
