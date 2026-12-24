# 0006. Simulated market data is allowed but always labelled, and never silently used

**Status:** accepted · **Date:** 2026-12-24

## Context

The brief requires at least one live commodity price integration and permits simulated
data for commodities without a feed, provided it is clearly identified. Sesame and
spodumene-grade lithium have no credible free live source; soybeans do.

## Decision

- Live source: CBOT soybean futures from Yahoo Finance's public chart endpoint, converted
  from US cents per bushel to USD per metric tonne. Key-less, so it works on the deployed
  app without reviewer setup.
- FX: USD to NGN from open.er-api.com, daily, key-less.
- Simulated source: a deterministic daily series around indicative reference levels for
  sesame, lithium and (as a fallback) soybeans. Every quote carries `isSimulated = true`
  and a source string containing the word "Simulated". The UI renders a badge.
- Priority: live providers first, simulated last, so it only fills gaps.
- Storage: every refresh writes a snapshot row with source and timestamp. Pages read only
  from stored snapshots, so a provider outage never blocks a page.
- Staleness: a snapshot older than 24 hours is shown as stale and raises a low-severity
  alert; a missing snapshot is shown as unavailable and raises the same alert.

## Consequences

- The Yahoo endpoint is unofficial and may change or rate-limit. Failures are reported
  per provider in the cron log and the simulated series covers the gap, labelled.
- Reference levels for the simulated series are calibrated to the fictional sample
  portfolio, which the documentation states plainly.
- Adding a keyed source such as FRED or Commodities-API is one adapter plus a secret.
