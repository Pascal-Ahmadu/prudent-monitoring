# 0002. Pure domain, use-case layer over ports, adapters at the edge

**Status:** accepted · **Date:** 2026-12-23

## Context

The senior-track evaluation weighs maintainability, extensibility and reusable
infrastructure. The brief also demands that every financial metric be computed, that
access control live in the architecture, and that the app be testable end to end.

## Decision

Three layers, each importing only inward:

- `lib/domain` and `lib/access`: pure functions over plain types. No I/O, no framework.
- `lib/app`: the `MonitoringApp` use-case contract and its implementation, depending only
  on the `Store`, `Clock` and `IdGenerator` ports. Every method takes the caller's session
  and enforces access itself. Every write appends an audit entry.
- Adapters: an in-memory store for tests, a generic Drizzle store for D1 and SQLite, price
  and FX providers for external data, and later the Next.js route handlers and server
  actions as the HTTP adapter.

The `Table` port deliberately exposes only `get`, `all`, `where` (equality filter),
`insert` and `update`, so a SQL adapter can translate every call directly.

## Consequences

- The full use-case layer runs in tests with no database, no HTTP and no React, which is
  what makes the BDD suite fast and deterministic.
- Swapping D1 for Postgres is one adapter file. Adding a table is one line in the adapter.
- Richer queries (joins, aggregations) are not expressible through the port. For this
  scale the app composes them from simple reads; a hot path can later get a dedicated
  adapter method without touching callers.
- No delete on the port. Sessions expire instead of being deleted; nothing in the domain
  is ever hard-deleted, which suits an audited system.
