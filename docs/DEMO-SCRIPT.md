# Video script (under 5 minutes)

About 110 spoken words and twelve clicks. Everything else is already on screen from the seed data, so it only needs pointing at. Plan on finishing around 4:15, which leaves slack for slow pages.

## Setup, before recording

1. Reset the live data:
   ```bash
   npm run db:seed:remote
   npm run demo:live:remote
   ```
2. Open three browser windows signed in to https://prudent-monitoring.carm-portal.workers.dev:

   | Window | Account | Email | Password |
   | --- | --- | --- | --- |
   | 1 | Prudent | analyst@prudent.test | Prudent!2026 |
   | 2 | Investor A | investor.a@prudent.test | InvestorA!2026 |
   | 3 | Alpha Commodities | alpha@prudent.test | Alpha!2026 |

   Window 1 on **Horizon Trading's transaction page** (Transactions, then Horizon Trading). Window 2 on the portfolio. Window 3 on the overview.
3. Record window 1.

---

## 1. Intro (0:00) · window 1, Prudent, already on Horizon Trading

"I'm Pascal Ahmadu. This is Prudent Monitoring, live on Cloudflare. Prudent verifies the deals, investors and investees see what is published."

## 2. Publish a report (0:20) · window 1, Prudent

Click **Draft report**. Title "Site visit", one word of narrative, volume 95. **Save draft**.

"A draft. Investors can't see it yet."

On the row: **Verify**, confirm. **Publish**, confirm.

"Verified and published. It's versioned, and the risk rules re-run."

## 3. Recommend (1:30) · window 1, Prudent

Click **Alerts**. On Alpha's shortfall, click **Recommend**, then **Draft with AI**.

While it loads: "The rules raised this alert. The AI drafts from the facts; I send it."

**Send to investor**.

## 4. Investor A (2:20) · window 2

"Investor A sees only the deals it finances. Exposure, 130 million."

Click **Alerts**. "The recommendation."

Paste `/investor/transactions/txn-3` in the address bar. "Investor B's deal. Not found."

## 5. Alpha (3:10) · window 3

Open the Alpha transaction, scroll once.

"The investee: its published reports, the evidence file, its alerts, and who has access."

## 6. Close (3:50) · any window

"Rules and access live in the domain layer, with 476 tests. Details are in the technical document. Thank you."

Stop.

---

## After recording

```bash
npm run db:seed:remote
npm run demo:live:remote
```

## If you have time left

Only if the first pass finishes under four minutes, add one of these, in this order: Record repayment on Horizon before the report ("Exposure updates"); the Market tab as Investor A; the Prudent dashboard prices card ("Soybeans is live, the other two are simulated and labelled").
