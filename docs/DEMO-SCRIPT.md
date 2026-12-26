# Video script (5 minutes)

Spoken script for the walkthrough. Each scene says who you are signed in as, what to click, and what to say. Words in quotes are the narration; say them in your own voice, but keep the facts.

## Setup, before recording

1. Reset the live data so the numbers match the brief:
   ```bash
   npm run db:seed:remote
   npm run demo:live:remote
   ```
2. Open three browser windows, 1280 px wide or more, and sign in to https://prudent-monitoring.carm-portal.workers.dev in each:

   | Window | Account | Email | Password |
   | --- | --- | --- | --- |
   | 1 | Prudent analyst | analyst@prudent.test | Prudent!2026 |
   | 2 | Investor A | investor.a@prudent.test | InvestorA!2026 |
   | 3 | Alpha Commodities (investee) | alpha@prudent.test | Alpha!2026 |

   Leave window 1 on the dashboard, window 2 on the portfolio, window 3 on the overview.
3. Have a photo or PDF on the desktop to attach as evidence.
4. Start the recording on window 1.

Timings are cumulative. If a scene runs long, cut words, not clicks.

---

## Scene 1. Introduction (0:00 to 0:30)

**Signed in as:** Prudent analyst, window 1, dashboard on screen.

Say:

"Hello, I'm Pascal Ahmadu. This is my submission for the Ark Capital Senior Product Engineer assessment: Prudent Monitoring, a transaction monitoring platform for commodity-trade finance.

Prudent independently verifies the deals that investors finance and investees operate. The platform gives all three parties one live view of the same records, with Prudent in control of what is published.

It's a full-stack Next.js application on Cloudflare Workers, with D1 for data, R2 for evidence files, a scheduled job for prices and risk rules, and an optional AI drafting feature. What you're seeing is the live deployment. I'll walk through the required workflow as Prudent, then show what each investor and investee can and cannot see."

## Scene 2. The Prudent dashboard (0:30 to 1:05)

**Signed in as:** Prudent analyst, window 1.

Point with the cursor, no clicks until the last line.

Say:

"This is Prudent's dashboard. Capital deployed, repaid and outstanding are computed from the records, nothing is typed in.

The commodity prices card: soybeans is a live CBOT quote through Yahoo Finance, converted at a live naira exchange rate. Sesame and lithium have no credible free feed, so they are simulated and labelled as simulated everywhere they appear.

Open alerts were raised by the rules engine. Alpha Commodities verified 80 of 100 tonnes, a 20 percent shortfall against a 10 percent threshold, which is the case in the brief."

Click **Run risk check**, then confirm.

"This runs the same job as the six-hourly schedule: refresh prices, then evaluate every rule."

## Scene 3. The monitoring workflow (1:05 to 2:50)

**Signed in as:** Prudent analyst, window 1.

Click **Transactions** in the header, then open **Horizon Trading**.

Say: "Horizon Trading, soybeans, financed by Investor A. Milestones, capital flows, reports, repayments and alerts on one page."

1. Click **Record repayment**. Amount 5,000,000, date today. Save.
   Say: "Outstanding exposure and the capital chart update from the record. That's step eight of the brief's workflow."

2. Click **Draft report**. Title: Site visit, Kano depot. Narrative: one sentence. Verified volume: 95. Click **Save draft**.
   Say: "This is a draft. Investors and investees cannot see it, and it does not touch any metric."

3. On the new report row click **Evidence**, choose the file, click **Attach**.
   Say: "Supporting evidence goes to R2 and is served only to parties on this deal."

4. On the row click **Verify**, confirm. Then click **Publish**, confirm.
   Say: "Verified, then published. Published records are versioned and immutable; an amendment carries a reason. Publishing re-runs the procurement rule for this transaction, and both the investor's and the investee's dashboards update."

## Scene 4. Alerts, recommendations and AI (2:50 to 3:35)

**Signed in as:** Prudent analyst, window 1.

Click **Alerts** in the header.

On Alpha's **Procurement shortfall** row click **Acknowledge**, confirm.

Click **Recommend** on the same row. Click **Draft with AI**.

Say, while it loads: "The model sees only this alert's facts. Every number in the draft comes from the record, and nothing is saved until I send it."

Change one word in the draft. Click **Send to investor**.

Say: "Prudent's recommendation is now visible to the investor and the investee. That's step seven."

## Scene 5. The investor's view and access control (3:35 to 4:20)

**Switch to window 2.** **Signed in as:** Investor A.

Say: "Investor A. The portfolio shows only the two deals this investor finances, Alpha and Horizon. Outstanding exposure is 130 million naira, as the brief specifies. Meridian Minerals, which Investor B finances, does not appear."

Click **Alerts**.

Say: "The recommendation I just sent, read-only."

Click the address bar, paste `/investor/transactions/txn-3`, press Enter.

Say: "That's Meridian's transaction, Investor B's deal. The answer is not found, not forbidden, so an investor cannot even learn that another investor's deal exists."

Click **Market**.

Say: "Exchange rate, price history, market price against each deal's projected selling price, and verified stock valued at market."

## Scene 6. The investee's view (4:20 to 4:40)

**Switch to window 3.** **Signed in as:** Alpha Commodities.

Say: "Alpha Commodities, the investee. It sees its own transactions only, and the card shows which investors have access, which it cannot revoke."

Open the Alpha transaction.

Say: "The published report with the inspection PDF, the open alert, and Prudent's recommendation. Investees see what Prudent records about them; they don't submit reports."

## Scene 7. Close (4:40 to 5:00)

**Window 1**, or the repository on screen.

Say: "Under the hood: a hexagonal layout. Pure domain rules, use cases that enforce scope and write the audit log, adapters for D1, R2, Yahoo and Anthropic. 476 tests, including Gherkin features written before any screen existed, running in CI with browser tests. The technical document covers trade-offs, limitations, hours and how AI was used. Thank you."

Stop recording.

---

## After recording

The recording changed the live data: a repayment and a published report on Horizon. Put it back before submitting:

```bash
npm run db:seed:remote
npm run demo:live:remote
```

Then sign in as Investor A once and confirm the portfolio shows ₦130m.

## Rehearsal

Run it twice with a timer. The AI draft takes a few seconds; keep talking. If it is slow or unavailable on the day, type the recommendation by hand and say the model is optional, the form works without it.
