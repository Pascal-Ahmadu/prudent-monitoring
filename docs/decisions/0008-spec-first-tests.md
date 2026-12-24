# 0008. Contracts and executable specifications are written before implementation

**Status:** accepted · **Date:** 2026-12-23

## Context

The brief's grading hinges on specific behaviours: Investor A exposure ₦130m, Investor B
₦50m, a 20% shortfall above a 10% threshold, drafts invisible to investors, published
records with history. A 12-hour budget leaves no room to discover these late.

## Decision

Order of work, visible in the commit history:

1. Domain types, ports and the `MonitoringApp` contract (types only).
2. Unit tests pinned to the brief's numbers (red).
3. Gherkin feature files for the eight-step workflow, access control, draft vs published,
   risk alerts, repayments, audit and validation, with step definitions that drive the
   contract through in-memory ports (red).
4. Implementation until green, then adapters.

Vitest runs everything. `@amiceli/vitest-cucumber` executes the feature files. Each
scenario rebuilds its starting state, so scenarios are independent.

## Consequences

- The specifications are readable by a non-engineer and double as acceptance criteria
  for the video walkthrough.
- The runner resolves a repeated step pattern within one scenario to the first match, so
  each scenario uses each pattern once, with combined steps where two parties are checked.
- The adapter conformance suite runs the same world against real SQLite, so a database
  regression is caught without a browser or a Cloudflare emulator.
