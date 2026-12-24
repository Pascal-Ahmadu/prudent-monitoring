# 0009. A custom Worker entry wraps OpenNext to add the cron handler

**Status:** accepted · **Date:** 2026-12-24

## Context

Price refreshes and the full risk evaluation must run on a schedule. Cloudflare Cron
Triggers invoke a Worker's `scheduled` handler, but the OpenNext-generated worker only
exports `fetch`.

## Decision

`worker.ts` is the Wrangler entry point. It re-exports the OpenNext `fetch` handler and
Durable Object classes and adds a `scheduled` handler that calls
`runScheduledRefreshOnD1`, which is a plain tested function in `lib/market/cron.ts`.
The schedule (`0 */6 * * *`) lives in `wrangler.jsonc`.

`.open-next/worker.js` exists only after a build, so a wildcard path alias
`@open-next/*` resolves to the build output when present and to a committed type stub
otherwise. `tsc` therefore passes on a fresh checkout, and Wrangler's bundler resolves
the real module at deploy time.

## Consequences

- One deployment serves the app and runs the job; no second Worker or external scheduler.
- `wrangler dev --test-scheduled` exercises the job locally against local D1 by hitting
  `/__scheduled`; this is how the integration was verified before deploying.
- The alias is a small piece of indirection to explain to newcomers; the stub comments
  and this record do that.
