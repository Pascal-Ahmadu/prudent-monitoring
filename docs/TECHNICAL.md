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

**Why Cloudflare.** The brief left the platform open. I chose it because one Worker runs the app, the schedule, the database and file storage, with no servers to keep warm and a cost that rounds to zero at this scale. OpenNext adapts Next.js; a small custom entry adds the scheduled handler (ADR 0001, 0009).

## 2. Data model

Tables (Drizzle schema in `lib/db/schema.ts`): users, credentials, sessions, investors, investees, transactions, milestones, reports, report_events, evidence, repayments, alerts, recommendations, audit_log, price_snapshots, fx_rates.

- **Money is integer kobo** everywhere (ADR 0003). Formatting happens at the edge.
- **Reports carry a version**; every verify, publish and amend writes a `report_events` row, so history is reconstructible and amendments carry a reason. Evidence attached after publication does not change the findings, so the version stays, but the addition is recorded as an amendment event naming the file. Besides the verified volume a report records other observed metrics (label and value pairs, stored as JSON); milestones record the value they are expected to reach.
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
- **Cron**: `0 */6 * * *` refreshes prices and runs all rules. The Prudent header's Run risk check button runs the same job on demand. Locally: `wrangler dev --test-scheduled`.

## 10. Trade-offs

Each of these cost something. The ADR records the alternatives considered. `EXTENDING.md` beside this file walks through the two most likely changes, a new alert rule and a new transaction field, file by file.

| Decision | What it bought | What it cost | ADR |
| --- | --- | --- | --- |
| Hexagonal layering with the use cases as the only write path | Rules testable without a browser or database; UI and storage swappable; one audit trail | More files and indirection than a page-calls-database MVP | 0002 |
| Out-of-scope reads return 404, not 403 | An investor cannot probe for another investor's deals | Harder to debug a wrong link; needed route groups so streaming skeletons could not leak a 200 | 0005 |
| Money as integer kobo | No floating-point drift in exposure and margin | Every display site must format; seed and CSV carry large integers | 0003 |
| Simulated sesame and lithium prices, labelled | A working price panel and alert path for all three commodities | Two of three series are not real; a reader must notice the label | 0006 |
| Seed generated through the use cases | Seed can never disagree with the rules; CI proves it | Slower to hand-edit a fixture; regenerating is a build step | 0007 |
| Hand-drawn SVG charts | Small bundle, server-rendered, no client fetching | Three chart kinds only; no zoom, tooltips are basic | n/a |
| Cloudflare Workers via OpenNext | One deployable for app, cron, D1 and R2; near-zero cost | Build only authoritative on Linux; Cache Components unavailable; some Node APIs absent | 0001, 0009 |
| AI drafting as an optional port | Useful triage help without a hard dependency; feature disappears without a key | A second external service to monitor; model output must always be edited by a person | 0010 |

## 11. How AI was used during the build

Two distinct uses, and they should not be confused.

**In the product.** One feature: Draft with AI on the alerts page (section 7). Prudent only, structured facts in, two to four sentences out, nothing stored until an analyst edits and submits it.

**In the build.** Claude Code was used as a pair programmer for the whole session, with me directing and reviewing. The division of labour was:

- I set the order of work (PRD, then Gherkin features and failing tests, then the domain and application layers, then adapters, then UI), supplied every screen as Figma CSS, and reviewed each result; most screens went through several correction rounds before they matched the spec.
- I made the decisions recorded in the ADRs and the product calls in this document (404 over 403, simulated prices labelled rather than omitted, confirmation before destructive actions).
- I owned every account-level action: GitHub, Cloudflare, secrets, API keys, deploys.
- The AI drafted code, tests and documentation, ran the test suite after each change, and drove the running app in a headless browser to check what it had built. That loop found defects that the unit tests alone would not have: a streamed loading shell turning a scoped 404 into a 200, a `fetch` reference that fails only on Workers, a model spending its whole token budget on reasoning and returning no text, and a Worker secret that had been saved empty.
- Nothing was merged that the suite did not cover. Where the AI's first version was generic (a second navigation row instead of a submenu, native selects, a back arrow instead of breadcrumbs) it was sent back.

I would use it the same way on a production team: it is fast at the parts with a clear spec and a test, and the human's job is the spec, the test and the review.

## 12. Actual hours

Total: **about 10 working hours**, inside the brief's 8 to 12 hour budget.

Commits on 24 December 2026 run from 03:31 to 16:36. That span is 13 hours, but it includes two breaks of over an hour and several shorter ones, so it is longer than the time worked. About an hour before the first commit went on reading the brief, writing the PRD and the feature files. The last stretch of the afternoon was testing the live deployment and fixing what it showed: market prices failing on Workers, evidence on published reports, and a script that restores the demo data.

The video and this document were prepared on 26 December and are not counted as development time. The broad split was about a third on the domain, application layer and tests, a third on the UI across the three portals, and the remaining third on Cloudflare, CI, live debugging and documentation.

## 13. Known limitations and next steps

- Evidence upload depends on the R2 binding; on a deployment without it the upload button is disabled and the routes answer 503 with a clear message, and everything else works.
- Price history fills in over time; a fresh database has one snapshot per commodity, so trend charts start flat.
- Cache Components are off because OpenNext does not fully support them on Cloudflare yet.
- No email or push notifications; the bell shows unresolved alerts on sign-in.
- Investor and investee transaction pages are read-only views of the same data the Prudent page shows, filtered to published reports; they do not yet have their own charts.
- The AI draft is not streamed; a slow model response shows a spinner for up to twenty seconds.
- Single-tenant by design: one Prudent, many investors and investees. Multi-tenancy would add a tenant id to the scope, not a new architecture.

## 14. Work required for production

In the order I would do it.

1. **Password reset and invitation flow.** Users are created by Prudent with a password today; production needs an email invitation, self-service reset and a session list in settings. Email provider behind a port like the others.
2. **Rate limiting on sign-in and the AI endpoint.** Cloudflare WAF rules or a Durable Object counter per IP and per account.
3. **Backups and migration discipline.** D1 time-travel covers point-in-time restore for 30 days; add a nightly export to R2 and a migration dry-run step in CI against a copy of production.
4. **Alerting on the Worker.** Observability is on; wire the structured `*.failed` events and the cron outcome to a notification channel so a silent price-refresh failure is noticed before the staleness alert fires.
5. **Notifications to users.** Email on publish, on a new alert and on a recommendation; the bell stays as the in-app view.
6. **Evidence hardening.** Virus scanning on upload, image thumbnails, and signed short-lived download URLs instead of streaming through the Worker.
7. **Second price source per commodity.** Sesame and lithium remain simulated until a paid feed is chosen; the provider port already supports several adapters and the UI already labels the source.
8. **Accessibility pass.** Keyboard focus is visible again; a screen-reader review of the custom select, calendar and modal, and a contrast check of the brand palette, remain.
9. **Load and data-volume checks.** Lists are paginated in the UI but filtered in memory after one query per table; past a few thousand transactions the filters move into SQL with indexes on investor, investee and status.
10. **Multi-tenancy** if Prudent ever operates more than one monitoring firm: a tenant id on the scope and every table, not a new architecture.
