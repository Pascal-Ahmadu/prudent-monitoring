# 0010. AI drafting of alert notes and recommendations

Date: 2026-12-24

## Status

Accepted

## Context

Every alert carries two pieces of human-written text: the resolution note Prudent records when it closes the alert, and the recommendation it gives the investor. Analysts were writing both from scratch while every relevant number already sat in the transaction's metrics. The brief asks for "risk alerts and recommendations"; a draft that starts from the facts makes that part of the product usable rather than a blank textarea.

We wanted the help without the usual failure modes: hallucinated numbers, text saved nobody read, a chatbot bolted on for show, or a demo that breaks when the model is down.

## Decision

Add a single capability, **Draft with AI**, in the Resolve and Recommend modals on the Prudent alerts page.

- The model only receives structured facts about one alert (`alertFacts` in `lib/ai/drafter.ts`): rule, message, parties, dates, capital figures, verified volume and deviation, projected and market price with the simulated/stale flags, milestones, published reports, existing recommendations. It never sees free text from other records or the database at large.
- The output is placed in the textarea as a draft. Nothing is persisted until the analyst submits the normal resolve or recommend action, so every stored note is human-approved. The audit log records `ai.draft_created` with the alert and the kind, not the text.
- The model is behind a port (`Drafter`). The adapter calls the Anthropic Messages API directly over `fetch` with Claude Opus 5.5 (`ANTHROPIC_MODEL` overrides it), so it runs unchanged on Cloudflare Workers with no SDK. Tests use `fakeDrafter` and a mocked `fetch`.
- The feature is off unless `ANTHROPIC_API_KEY` is present (`.dev.vars` locally, a Worker secret in production). Without it the button is not rendered; with it, any failure shows a one-line message and the form keeps working.
- The system prompt forbids invented figures, markdown, headings and em dashes, and asks for two to four sentences in plain British English.

## Consequences

- One external dependency, called only on an explicit click by a Prudent user, with a 20 second timeout and no retries.
- Cost is bounded: a few hundred tokens per draft, Prudent-only.
- Investors and investees never trigger the model and never see unreviewed text.
- Swapping to Workers AI or another vendor is a new adapter behind the same port.
- The key must be rotated if it is ever shared outside the secret store.
