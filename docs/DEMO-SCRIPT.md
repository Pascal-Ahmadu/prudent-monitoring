# Demo script (5 minutes, the brief's limit)

Record on the live site, https://prudent-monitoring.carm-portal.workers.dev, in a clean browser window at 1280 wide or more. Before you start: `npm run db:seed:remote` then `npm run demo:live:remote`, so the numbers match the brief and the evidence file and recommendation are in place. Keep three tabs signed in beforehand (Prudent, Investor A, Alpha) so switching costs nothing on camera.

| Portal | Email | Password |
| --- | --- | --- |
| Prudent | analyst@prudent.test | Prudent!2026 |
| Investor A | investor.a@prudent.test | InvestorA!2026 |
| Investee: Alpha Commodities | alpha@prudent.test | Alpha!2026 |

Timings are cumulative. If you run over in one section, cut the words, not the clicks.

## 0:00 Open on the Prudent dashboard (20 s)

Say: "Prudent Monitoring. Prudent verifies commodity deals that investors finance. Three portals share one record. Prudent decides what gets published. This is the live site on Cloudflare."

## 0:20 Dashboard (40 s)

Point, do not click, except the last line.

- KPI cards: "Deployed, repaid, outstanding, all computed from the records, nothing typed in."
- Commodity prices card: "Soybeans is a live CBOT quote through Yahoo Finance, converted at a live naira rate. Sesame and lithium have no credible free feed, so they are simulated and labelled as such everywhere."
- Open alerts: "The rules engine raised these. Alpha is 20 percent short of plan, which is the shortfall in the brief."
- Click Run risk check, confirm. "Same job the six-hourly schedule runs: refresh prices, run every rule."

## 1:00 The workflow on Horizon Trading (1 min 45 s)

Transactions tab, open Horizon Trading.

1. **Record repayment** of ₦5,000,000 dated today. Say: "Outstanding exposure and the capital chart update from the record." (Step 8 of the brief.)
2. **Draft report**: title "Site visit, Kano depot", one line of narrative, verified volume 95. Save. Say: "A draft. Investors cannot see it."
3. **Evidence** on that row: attach any photo or PDF. Say: "Supporting evidence, stored in R2, served only to parties on this deal."
4. **Verify**, confirm. **Publish**, confirm. Say: "Published records are versioned and immutable; amendments carry a reason. Publishing re-runs the procurement rule for this deal."

## 2:45 Alerts and the AI draft (45 s)

Alerts tab.

- On Alpha's procurement shortfall: **Acknowledge**, confirm.
- **Recommend**. Click Draft with AI. Say: "The model only sees the alert's facts; every number in this draft is from the record. Nothing is saved until I send it." Change one word, **Send to investor**.

## 3:30 Investor A (50 s)

Switch to the Investor A tab.

- Portfolio: "Only the two deals Investor A finances. Exposure ₦130 million, as the brief specifies." Meridian Minerals is not here.
- Alerts: the recommendation you just sent, read-only.
- Paste `/investor/transactions/txn-3` into the address bar. "Meridian is Investor B's deal. Not forbidden, not found: an investor cannot even learn it exists."
- Market tab: "Exchange rate, price history, market against projected price, verified stock at market."

## 4:20 Alpha Commodities (20 s)

Switch to the Alpha tab.

- Overview: its own transactions only; "Who can see this" card.
- Open the Alpha transaction: the published report with the inspection PDF, the alert, and Prudent's recommendation. Say: "Investees see what is recorded about them, and who has access, but they cannot revoke it."

## 4:40 Close (20 s)

Say, over the repo or the technical document: "Hexagonal: pure domain rules, use cases that enforce scope and write the audit log, adapters for D1, R2, Yahoo and Anthropic. 476 tests, including Gherkin features written before any screen. Deployed on Cloudflare Workers with a cron trigger and CI. Trade-offs, hours and AI use are in the technical document."

Stop recording.

## After recording

Recording changes the live data (a repayment, a published report). Put it back before submitting:

```bash
npm run db:seed:remote
npm run demo:live:remote
```

The first reloads the seed (Investor A ₦130m, Investor B ₦50m, one open shortfall alert). The second runs the risk check so live prices and Meridian's price alert exist, re-attaches the inspection PDF to Alpha's published report, and records the recommendation on the Meridian alert. Then sign in as Investor A once and confirm ₦130m.

## Rehearsal

Run through it twice with a timer before recording. The first pass finds the slow clicks (the AI draft takes a few seconds; keep talking). The second pass is the one to record. If the AI draft is slow or unavailable, type the recommendation by hand and say the model is optional; the feature degrades to the plain form.
