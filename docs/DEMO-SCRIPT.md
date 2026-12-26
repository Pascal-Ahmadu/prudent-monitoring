# Video script (5 minutes)

The screen does the talking. Narration is about 300 words in total, one or two short sentences per action, with pauses while things load. Words in quotes are the narration.

## Setup, before recording

1. Reset the live data:
   ```bash
   npm run db:seed:remote
   npm run demo:live:remote
   ```
2. Open three browser windows, 1280 px wide or more, signed in to https://prudent-monitoring.carm-portal.workers.dev:

   | Window | Account | Email | Password |
   | --- | --- | --- | --- |
   | 1 | Prudent analyst | analyst@prudent.test | Prudent!2026 |
   | 2 | Investor A | investor.a@prudent.test | InvestorA!2026 |
   | 3 | Alpha Commodities | alpha@prudent.test | Alpha!2026 |

3. Put a photo or PDF on the desktop for the evidence step.
4. Record window 1, on the dashboard.

---

## 1. Introduction (0:00) · window 1, Prudent

"I'm Pascal Ahmadu. This is Prudent Monitoring, my submission for the Ark Capital assessment. It runs live on Cloudflare. I'll show the Prudent workflow, then what an investor and an investee can see."

## 2. Dashboard (0:25) · window 1, Prudent

Move the cursor over each card as you speak.

"All figures are computed from the records."

"Soybeans is a live price. Sesame and lithium are simulated, and labelled."

"The rules engine raised these alerts. Alpha is 20 percent short of plan."

Click **Run risk check**, confirm. "This refreshes prices and runs every rule."

## 3. Workflow (1:00) · window 1, Prudent

Click **Transactions**, open **Horizon Trading**.

Click **Record repayment**: 5,000,000, today. Save. "Exposure updates."

Click **Draft report**: title "Site visit", one line, volume 95. **Save draft**. "A draft. Investors can't see it."

On that row, **Evidence**, pick the file, **Attach**. "Evidence, stored in R2."

**Verify**, confirm. **Publish**, confirm. "Published. Versioned, and it re-runs the rules."

## 4. Alerts (2:45) · window 1, Prudent

Click **Alerts**.

On Alpha's shortfall: **Acknowledge**, confirm.

**Recommend**, then **Draft with AI**. While it loads: "The AI only sees the alert's facts. Nothing is saved until I send it."

Change one word. **Send to investor**.

## 5. Investor A (3:30) · window 2, Investor A

"Investor A sees only its two deals. Exposure, 130 million."

Click **Alerts**. "Prudent's recommendation, read-only."

Paste `/investor/transactions/txn-3` in the address bar. "Investor B's deal. Not found, so it can't even be discovered."

Click **Market**. "Prices against each deal's projected price."

## 6. Alpha Commodities (4:15) · window 3, Alpha

"The investee sees its own deals, and who has access."

Open the Alpha transaction. "The published report, the evidence, the alert, and the recommendation."

## 7. Close (4:40) · window 1

"Pure domain rules, use cases that enforce access, adapters for Cloudflare and the data feeds. 476 tests, and the trade-offs are in the technical document. Thank you."

Stop.

---

## After recording

```bash
npm run db:seed:remote
npm run demo:live:remote
```

Then check Investor A shows ₦130m.

## Rehearsal

Twice with a timer. Pause while pages load instead of filling the silence. If the AI draft is slow, type a sentence and say the model is optional.
