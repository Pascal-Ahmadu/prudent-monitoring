# 0005. Out-of-scope reads return not-found, never access-denied

**Status:** accepted · **Date:** 2026-12-23

## Context

Investors must only see records tied to their own investments, and investees only their
own business. A request for a record outside the caller's scope has to be refused.

## Decision

Reads of a transaction, report or evidence the caller is not entitled to throw
`NotFoundError`, exactly as if the id did not exist. Writes by a non-Prudent role throw
`AccessDeniedError`, since the role itself is the reason.

Scoping is applied inside the application layer on every read (`lib/access/scope.ts`),
not in the UI and not by filtering after the fact.

## Consequences

- An investor cannot probe whether a transaction id belongs to another investor.
- The BDD scenarios assert not-found for cross-investor and cross-investee requests and
  access-denied for every write attempted by an investor or investee.
- Error pages for the two cases look the same to a read-only user, which is intended.
