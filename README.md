# Prudent Monitoring

A transaction-monitoring platform for commodity-trade finance. Prudent verifies deals that investors finance and investees operate; this MVP gives all three parties one live, access-controlled view of the same facts, with Prudent in control of what gets published.

Built for the Ark Capital senior product engineer assessment. Runs on Cloudflare Workers with D1 and R2.

## Live

**https://prudent-monitoring.carm-portal.workers.dev**

| Portal | Email | Password |
| --- | --- | --- |
| Prudent | analyst@prudent.test | Prudent!2026 |
| Investor A | investor.a@prudent.test | InvestorA!2026 |
| Investor B | investor.b@prudent.test | InvestorB!2026 |
| Investee: Alpha Commodities | alpha@prudent.test | Alpha!2026 |
| Investee: Horizon Trading | horizon@prudent.test | Horizon!2026 |
| Investee: Meridian Minerals | meridian@prudent.test | Meridian!2026 |

Investor A and Investor B finance different deals; sign in as both to see that neither can reach the other's transactions.

- Product requirements: [docs/PRD.md](docs/PRD.md)
- Technical document: [docs/TECHNICAL.md](docs/TECHNICAL.md)
- Architecture decisions: [docs/decisions](docs/decisions/README.md)
- Extending it (add a rule, add a field): [docs/EXTENDING.md](docs/EXTENDING.md)
- Demo click path: [docs/DEMO-SCRIPT.md](docs/DEMO-SCRIPT.md)

## What it does

- **Three portals, one record.** Prudent manages transactions, reports, repayments, milestones and alerts. Investors see the deals they finance. Investees see their own. Scope is enforced in the application layer; out-of-scope reads return 404 so existence is never leaked.
- **Draft, verify, publish.** Monitoring reports stay private until Prudent publishes them. Published reports are versioned; amendments keep the history and a reason.
- **Dynamic metrics.** Outstanding exposure, procurement deviation, gross margin, price exposure and stock value are computed from recorded facts, never typed in.
- **Risk alerts.** A rules engine raises alerts for procurement shortfalls, overdue milestones, adverse price moves and stale market data, on publish and on a six-hourly schedule. Prudent acknowledges and resolves them with notes and records recommendations the investor sees.
- **Commodity prices.** Soybeans come from CBOT futures via Yahoo Finance, converted at a live USD/NGN rate. Sesame and lithium have no credible free feed, so they are simulated and labelled as such everywhere.
- **Evidence.** Photos and PDFs attach to reports and are stored in R2; downloads are scoped the same way as reports.
- **AI drafting (optional).** With an Anthropic key, Prudent can draft resolution notes and investor recommendations from an alert's facts. Nothing is saved until a person submits it.

## Run it locally

Requires Node 24 and npm.

```bash
npm ci
npm run db:reset      # applies D1 migrations and seeds sample data (local)
npm run dev           # http://localhost:3000
```

The seed creates the same accounts listed under Live above. Two things a SQL seed cannot create are added by a script that drives the running app as the Prudent analyst: the evidence file on Alpha's published report and a recommendation on Meridian's price alert. It runs the risk check first so prices and alerts exist, and it is safe to run twice.

```bash
npm run demo:live:remote    # the live deployment
npm run demo:live           # a local dev server on http://localhost:3000
```

To refresh market prices locally, run the Worker and trigger the cron:

```bash
npx wrangler dev --test-scheduled --port 8787
curl "http://localhost:8787/__scheduled?cron=0+*/6+*+*+*"
```

## Checks

```bash
npm run check         # lint, typecheck, tests
npm test              # 470+ tests: domain, BDD features, adapters, AI, storage; npm run test:e2e for the browser suite
```

CI runs the same on Linux plus the OpenNext build, which is the authoritative build (OpenNext is not fully supported on Windows).

## Configuration

| Variable or binding | Where | Purpose |
| --- | --- | --- |
| `DB` | `wrangler.jsonc` | D1 database |
| `EVIDENCE` | `wrangler.jsonc` | R2 bucket for evidence files (`npx wrangler r2 bucket create prudent-monitoring-evidence`) |
| `ANTHROPIC_API_KEY` | `.dev.vars` locally, `wrangler secret put` in production | Enables Draft with AI. Hidden when unset. |
| `ANTHROPIC_MODEL` | same | Overrides the default Claude Opus 5.5 |

## Deploy

```bash
npx wrangler login                       # token needs D1 and R2 scopes
npm run db:migrate:remote
npm run db:seed:remote                   # sample data; skip for a clean environment
npx wrangler secret put ANTHROPIC_API_KEY
npm run deploy
```

## Repository layout

```
app/            Next.js App Router: (auth) login, (portal) prudent / investor / investee / settings
components/     UI primitives from the Figma spec, chart cards, portal widgets
lib/domain      Pure rules: metrics, alert rules, timelines, money in kobo
lib/app         Use cases with access control over Store / Clock / IdGenerator ports
lib/db          Drizzle schema, D1 and node:sqlite adapters
lib/market      Price providers (Yahoo, simulated), FX, cron refresh
lib/ai          Drafter port and Anthropic adapter
lib/storage     Blob store port, R2 adapter, evidence rules
features/       Gherkin specs (access control, report lifecycle, alerts, pricing)
tests/          Vitest: domain, BDD, adapters, market, AI, storage
drizzle/        Migrations and seed SQL (generated through the use cases)
docs/           PRD, technical document, ADRs, demo script
```
