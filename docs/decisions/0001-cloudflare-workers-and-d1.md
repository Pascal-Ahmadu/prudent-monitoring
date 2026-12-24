# 0001. Deploy on Cloudflare Workers with D1

**Status:** accepted · **Date:** 2026-12-23

## Context

The brief requires a publicly deployed app with persistent storage, file uploads for
evidence, a scheduled job for price refreshes, and a four-day window. The team's
engineering guidelines assume Next.js App Router. Cloudflare was the chosen platform.

## Decision

Next.js 16 runs on Cloudflare Workers through `@opennextjs/cloudflare`. Persistence is
D1 (SQLite) via Drizzle. Evidence files go to R2. Price refreshes run from a Cron
Trigger on the same Worker. One platform covers compute, database, object storage and
scheduling, with free tiers that suit an assessment.

## Consequences

- OpenNext on Cloudflare does not yet fully support Next.js Cache Components, so that
  flag is off. Every portal page is per-user data from D1 anyway, so nothing is lost.
- OpenNext warns it is not fully supported on Windows. Local builds work; the Linux CI
  build is the authoritative gate.
- D1 is SQLite: no row-level security, no listen/notify, single-writer semantics. Fine
  for this scale; a Postgres move later only replaces the Store adapter (see 0002).
- The Wrangler login on the development machine lacked R2 scope at the time of writing,
  so the evidence path is built against a storage port with a local adapter until the
  bucket can be created.
