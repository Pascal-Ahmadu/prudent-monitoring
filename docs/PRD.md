# Prudent Monitoring — Product Requirements (MVP)

**Status:** Draft v1 · **Date:** 2026-12-23 · **Owner:** Pascal Ahmadu
**Context:** Ark Capital Product Engineering assessment. Time budget 8 to 12 working hours. Platform open; Cloudflare chosen (ADR 0001).

---

## 1. Problem and goal

Investors fund commercial activity (sesame procurement, soybean trading, lithium mining) and
have no independent view of whether the activity they financed is actually happening.
Prudent Monitoring is a neutral third party that collects and verifies transaction data on
behalf of the investee and shares it with the investors contractually entitled to see it.

**Goal of this MVP:** a deployed, login-protected web app in which Prudent can run a
transaction through its full monitoring lifecycle, and the investor and investee each see
the correct, role-scoped slice of the result, with live commodity prices and automated
risk alerts.

**Not a goal:** enterprise-grade reporting, multi-tenant Prudent organisations, notifications
(email/SMS), document OCR, mobile apps.

---

## 2. Users and roles

| Role | Who | Can write? | Sees |
|---|---|---|---|
| **Prudent (staff)** | Prudent's internal analysts | Yes — the only writing role | Everything |
| **Investor** | A financier (Investor A, Investor B) | No | Only transactions in which they are the assigned investor |
| **Investee** | A financed business (Alpha, Horizon, Meridian) | No | Only transactions owned by their business |

Principles that must hold everywhere:
- Investees **own** the records; Prudent **maintains** them; investors have **mandated access**.
- An investee cannot remove an investor's access. Only Prudent can change assignments.
- Investors never see draft or unverified monitoring data.

---

## 3. Scope

### 3.1 In scope (must ship)

**Prudent portal**
- CRUD for investee profiles and investor profiles.
- Create a transaction: investee, investor, commodity, sector, capital deployed, currency (NGN),
  expected procurement volume + unit, procurement price, projected selling price, start/end dates.
- Milestones per transaction (title, due date, expected value, status).
- Monitoring reports: create as **draft**, add findings (narrative + verified actual volume +
  other observed metrics), attach evidence files, then **verify** and **publish**.
- Record capital repayments against a transaction.
- Record recommendations / mitigation actions against a transaction or an alert.
- Alerts list with acknowledge / resolve.
- Audit log view (who did what, when).

**Investor portal**
- Portfolio dashboard: total deployed, total repaid, total outstanding exposure, open alerts,
  per-transaction table.
- Transaction detail: milestones, published reports + evidence, repayments, alerts,
  recommendations, commodity price panel.
- Market prices page for the commodities in their portfolio.

**Investee portal**
- Dashboard of their own transactions, obligations (outstanding principal), open alerts.
- Transaction detail (same shape as investor view).
- "Who can see my data": list of investors with access per transaction.

**Cross-cutting**
- Email + password auth, server-side sessions, role-based routing and data scoping.
- Draft vs published distinction enforced in the data layer.
- Automated alert rules (see §6).
- One live external commodity price integration with caching, source attribution,
  last-updated timestamp and stale / unavailable handling.
- Seed data matching the assessment's sample transactions.
- Unit tests for calculations, alert rules and access scoping; one end-to-end smoke test.
- Public deployment on Cloudflare with test credentials.

### 3.2 Out of scope (document as "next steps")
- Multi-factor auth, password reset emails, SSO.
- Multiple Prudent organisations / tenancy.
- Notifications (email, SMS, push).
- Report PDF export.
- Historical price charts beyond what the free API tier gives.
- Full WCAG audit, i18n.

---

## 4. Domain model (high level)

```
User ──(role)──> Prudent | Investor | Investee
Investor ──1:n──> Transaction <──n:1── Investee
Transaction ──1:n──> Milestone
Transaction ──1:n──> MonitoringReport ──1:n──> Finding
                     MonitoringReport ──1:n──> Evidence (R2 object)
                     MonitoringReport ──1:n──> ReportEvent (created / verified / published / amended)
Transaction ──1:n──> Repayment
Transaction ──1:n──> Alert ──1:n──> Recommendation
Transaction ──n:1──> Commodity ──1:n──> PriceSnapshot (source, price, currency, unit, fetchedAt, isSimulated)
AuditLog (actor, action, entity, entityId, before/after, at)
```

Key states:
- `MonitoringReport.status`: `draft → verified → published` (one-way; amendments after
  publish create a `ReportEvent` of type `amended` and bump `version`).
- `Alert.status`: `open → acknowledged → resolved`.
- `Transaction.status`: `active | completed | defaulted` (display only in MVP).

---

## 5. Access control model

Enforced in `lib/access/` and applied in every query, not in the UI alone.

| Entity | Prudent | Investor | Investee |
|---|---|---|---|
| Investee / Investor profiles | all | own profile + investees in own transactions (name only) | own profile + investors on own transactions (name only) |
| Transaction | all | `transaction.investorId = me` | `transaction.investeeId = me` |
| MonitoringReport | all statuses | `status = published` only | `status = published` only |
| Evidence | all | via published report only | via published report only |
| Repayment, Alert, Recommendation, Milestone | all | via scoped transaction | via scoped transaction |
| AuditLog | all | none | none |

Every server action and route handler receives the session, derives a `Scope`, and
passes it to the data layer. A query without a scope does not compile (type-level guard).

---

## 6. Calculations and alert rules (all dynamic, in `lib/domain/`)

**Per transaction**
- `outstandingPrincipal = capitalDeployed − Σ repayments`
- `procurementDeviation = (expectedVolume − verifiedActualVolume) / expectedVolume`,
  where `verifiedActualVolume` comes **only from published reports** (latest published wins).
- `marketValueOfStock = verifiedActualVolume × latestMarketPrice` (converted to NGN).
- `estimatedGrossMargin = (projectedSellingPrice − procurementPrice) / procurementPrice`
- `priceExposure = (latestMarketPrice − projectedSellingPrice) / projectedSellingPrice`

**Per investor portfolio**
- `totalDeployed = Σ capitalDeployed`, `totalRepaid = Σ repayments`,
  `totalExposure = Σ outstandingPrincipal` across scoped transactions.

**Acceptance against seed data**
- Investor A exposure = ₦130m (Alpha 80m + Horizon 50m). Investor B = ₦50m.
- Alpha: expected 100 t, verified 80 t → deviation 20% > 10% threshold → alert.

**Alert rules (evaluated on publish, on repayment, and on price refresh)**

| Rule | Condition | Severity |
|---|---|---|
| Procurement shortfall | deviation > transaction.deviationThreshold (default 10%) | High |
| Milestone overdue | milestone.dueDate < today and status ≠ done | Medium |
| Adverse price move | latest price < projectedSellingPrice × (1 − 10%) | Medium |
| Stale market data | no price snapshot < 24h old for the commodity | Low |

Rules are idempotent: re-evaluating does not duplicate an open alert for the same
transaction + rule. Alerts do not auto-resolve in MVP; Prudent resolves manually and the
condition clearing is noted on the alert.

---

## 7. Commodity pricing and market intelligence

**Mandatory:** at least one live source, shown with price, currency, unit, source name,
fetched-at timestamp, and a visible "stale" / "unavailable" state.

| Commodity | Primary source | Fallback |
|---|---|---|
| Soybeans | Live API (candidates: Commodities-API, Alpha Vantage, World Bank Pink Sheet) in USD per tonne | Last cached snapshot, then clearly-labelled simulated series |
| Lithium | Live API if the chosen provider lists lithium carbonate | Clearly-labelled simulated series |
| Sesame | No credible free live feed known | Clearly-labelled simulated series based on published Nigerian export indicative ranges |
| USD→NGN FX | Open exchange-rate API | Last cached rate |

Design:
- `lib/market/` defines a `PriceProvider` interface; each source is one adapter.
  Adding a source means adding an adapter, with no caller changes.
- Snapshots are persisted to D1 with `source`, `isSimulated`, `fetchedAt`.
- A Cloudflare Cron Trigger refreshes prices every 6 hours; the UI reads from D1 only,
  so a provider outage never blocks a page.
- Simulated data is rendered with an explicit "Simulated" badge, never silently.

Desirable if time allows: 30-day sparkline from stored snapshots; margin comparison
(procurement price vs projected vs market) on the transaction page.

---

## 8. End-to-end workflow (the demo script)

1. Prudent logs in, creates a transaction for Alpha Commodities, assigns Investor A.
2. Prudent sets expected volume (100 t), procurement price, milestones.
3. Prudent creates a **draft** monitoring report, records verified volume 80 t, uploads a
   photo and an inspection PDF. Investor A's dashboard is unchanged.
4. Prudent verifies, then publishes. Report history shows created → verified → published.
5. Investor A and Alpha dashboards now show the report, evidence, and updated metrics.
6. The shortfall rule fires automatically; a High alert appears for all three parties.
7. Prudent records a recommendation on the alert; both parties see it.
8. Prudent records a ₦20m repayment; Investor A exposure moves from ₦150m to ₦130m
   immediately, and the investee's outstanding obligation updates.

Seed data puts the system in the post-step-8 state for all three sample transactions so
reviewers can log in and see a populated product, while the workflow above can still be
re-run on a fresh transaction.

---

## 9. Technical architecture (Cloudflare)

| Concern | Choice | Why |
|---|---|---|
| Framework | Next.js 16 (App Router), TypeScript, Tailwind 4 | Already scaffolded; server components + server actions keep the stack small |
| Hosting | Cloudflare Workers via `@opennextjs/cloudflare` | Single platform for compute, DB, storage, cron |
| Database | Cloudflare D1 (SQLite) via Drizzle ORM | Persistent, free tier, migrations in repo, works locally with Wrangler |
| File storage | Cloudflare R2 | Evidence uploads; served through a scoped route handler, never a public bucket |
| Price cache / cron | D1 table + Cloudflare Cron Trigger | Keeps UI independent of upstream API availability |
| Auth | Email + password, Web Crypto PBKDF2 hashing, HttpOnly session cookie, sessions table in D1 | No Node-only deps (bcrypt) on Workers; simple and auditable |
| Validation | zod on every server action input | Required by engineering guidelines |
| Tests | Vitest for `lib/domain`, `lib/access`; Playwright smoke test for the 8-step flow | Covers the things the grader will check |
| CI | GitHub Actions: lint, typecheck, test, OpenNext build | Build is the floor per engineering guidelines |

Code layout follows `docs/ENGINEERING_GUIDELINES.md`:
`lib/domain` (pure calculations + rules), `lib/access` (scoping), `lib/audit`,
`lib/data` (Drizzle queries), `lib/market` (price adapters), `app/(prudent)`,
`app/(investor)`, `app/(investee)` route groups with a shared `app/(auth)`.

**Known platform risk:** OpenNext's Cloudflare adapter must support Next 16.5.x. Verify in
the first 30 minutes with a hello-world deploy. If unsupported, pin Next to the latest
version OpenNext lists as supported before writing feature code.

---

## 10. Non-functional requirements

- **Security:** all data access scoped server-side; no secrets in `NEXT_PUBLIC_*`;
  evidence files never publicly listable; same-site cookies + server actions for CSRF.
- **Auditability:** every write produces an `AuditLog` row with actor, action, entity, diff.
- **Integrity:** money stored as integer kobo; volumes as decimal with unit; no float money math.
- **Resilience:** page loads never depend on a live third-party call.
- **UX:** every async view has loading / empty / error states; responsive down to 375px;
  one formatter for ₦ and dates.
- **Performance:** dashboards render from a handful of indexed D1 queries; no N+1.

---

## 11. Deliverables and acceptance

| Deliverable | Acceptance |
|---|---|
| Live URL on Cloudflare | All three roles can log in from a clean browser |
| Test credentials | Prudent ×1, Investor A, Investor B, Investee ×3 (Alpha, Horizon, Meridian) |
| Repo | Meaningful commit history, README with local run (Wrangler D1 migrate + seed) |
| Video ≤ 5 min | Walks §8 end to end, shows Investor B cannot see Investor A's deals |
| Technical doc | Stack, data sources, AI usage, actual hours, trade-offs, limitations, production gaps |
| Tests | Test run green: exposure = 130m / 50m, shortfall alert fires at 20%, scope denies cross-investor read |

---

## 12. Delivery plan (12h budget)

| Block | Hours | Output |
|---|---|---|
| 0. Platform spike | 1 | Next on Workers deployed, D1 + R2 bound, Drizzle migrate working |
| 1. Schema, auth, seed, access layer | 2.5 | Login for all roles; scoped queries; seed data loads |
| 2. Prudent portal | 3 | Transactions, milestones, reports (draft → publish), evidence, repayments, recommendations |
| 3. Domain calcs + alerts + tests | 1.5 | Exposure, deviation, rules; Vitest green |
| 4. Investor + investee portals | 2 | Dashboards, transaction detail, access list |
| 5. Market data | 1 | Live adapter, cron, stale handling, price panel |
| 6. Polish, smoke test, docs, video | 1 | README, technical doc, recording |

Cut order if behind: historical charts → audit log UI (keep the table) → Playwright
(keep Vitest) → investee access-list page (keep the data in transaction detail).

---

## 13. Assumptions

- Single currency (NGN) for capital and repayments; market prices converted from USD at the
  latest cached FX rate and shown alongside the USD figure.
- One investor per transaction in MVP (schema allows a join table later).
- Verify and publish may be done by the same Prudent user; the audit trail still records
  both as separate events.
- Evidence uploads capped at 10 MB per file; images and PDFs only.
- All business and personal data is fictional.

## 14. Open questions

- Which price provider gives the most reliable free coverage for soybeans and lithium?
  Decide in block 5 after testing two candidates; document the choice in the technical doc.
- Should an investee see that a draft report exists (title only) or nothing at all? MVP: nothing.
