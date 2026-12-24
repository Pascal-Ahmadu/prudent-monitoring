# Demo script (8 to 10 minutes)

A click path for the walkthrough video. Reset the data first so the numbers match: `npm run db:reset`, then restart `npm run dev`.

Accounts (all passwords follow the same pattern):

| Portal | Email | Password |
| --- | --- | --- |
| Prudent | analyst@prudent.test | Prudent!2026 |
| Investor A | investor.a@prudent.test | InvestorA!2026 |
| Investee: Alpha Commodities | alpha@prudent.test | Alpha!2026 |

## 1. The problem in one sentence (30 s)

Prudent verifies commodity-trade deals that investors finance. Today that lives in spreadsheets and email. This platform gives each party one live view of the same facts, with Prudent in control of what is published.

## 2. Prudent dashboard (1 min)

Sign in as Prudent.

- Greeting, four KPI cards, portfolio health gauge, capital flows chart. Point out "vs last month" is computed from the audit log and repayments, not typed in.
- Commodity prices card: soybeans is a live CBOT quote via Yahoo Finance, sesame and lithium are simulated and labelled as such (no credible free feed). Prices refresh every six hours on a Cloudflare cron.
- Open alerts card: the rules engine raised these, nobody typed them.

## 3. Transactions and the detail page (2 min)

- Transactions tab, submenu with Transactions, Monitoring reports, Repayments. Sort a column, filter by date range, show the URL carries the state.
- Open Horizon Trading.
- Add a milestone, record a repayment: outstanding exposure and the chart update.
- Draft a report with a verified volume of 95 MT. Verify it (confirmation). Attach a photo as evidence. Publish it (confirmation explains that the procurement rule re-runs).
- The report is now visible to the investor and investee; the draft never was.

## 4. Alerts and AI drafting (1.5 min)

- Alerts tab: status tabs, severity and rule filters.
- Acknowledge the procurement shortfall (confirmation).
- Recommend: click Draft with AI. Show that every number in the draft comes from the transaction's facts, then edit a word and send it to the investor.
- Resolve with a note; the note lands in the audit log.

## 5. Access control, the investor view (1.5 min)

Sign out, sign in as Investor A.

- Portfolio dashboard shows only the two deals Investor A finances; Meridian Minerals (Investor B) does not exist here.
- Alerts page shows Prudent's recommendation from step 4, read-only.
- Market page: exchange rate, price chart, market versus projected price, verified stock at market versus plan.
- Try the URL of Meridian's transaction: 404, not 403, so existence is never leaked.

## 6. The investee view (45 s)

Sign in as Alpha Commodities.

- Overview over its own transactions only, "Who can see this" card.
- Risks page, read-only, with Prudent's recommendation.
- Access page: which investors see which transaction and what they get.

## 7. Audit log and settings (30 s)

Back as Prudent: Audit log shows every write from the demo, including the AI draft request. Settings: personal info, password.

## 8. How it is built (1 min, over the repo)

- Hexagonal: `lib/domain` (pure rules, money in kobo), `lib/app` (use cases with access control), adapters for D1, R2, Yahoo, Anthropic.
- Spec first: 440 tests, including Gherkin features for access control and the report lifecycle, written before the UI.
- Cloudflare Workers via OpenNext, D1, R2, cron trigger, CI on GitHub Actions.
- Ten ADRs under `docs/decisions` record the trade-offs.

## After recording

Recording the workflow changes the live data (a published report, a repayment). To return the live site to the brief's numbers before submitting:

```bash
npm run db:seed:remote
BASE_URL=https://prudent-monitoring.carm-portal.workers.dev npm run demo:live
```

The first command reloads the seed (Investor A back to ₦130m, Investor B to ₦50m, one open shortfall alert). The second runs the risk check so live prices and the Meridian price alert exist, re-attaches the inspection PDF to Alpha's published report, and records the recommendation on the Meridian alert.
