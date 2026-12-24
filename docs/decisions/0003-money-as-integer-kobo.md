# 0003. Money is stored and computed as integer kobo

**Status:** accepted · **Date:** 2026-12-23

## Context

Exposure, repayments and margins are the numbers the reviewer checks first. Floating-point
naira would drift (0.1 + 0.2) and SQLite has no decimal type.

## Decision

Every money field is an integer number of kobo (`Kobo` type), in the domain, the database
and the API. Conversion from user-entered naira happens once in `lib/utils/money.ts` with
float-safe rounding, and formatting happens once in the same module.

Volumes and ratios stay as plain numbers because they are measurements, not ledgers.

## Consequences

- Sums and differences are exact; equality assertions in tests are exact.
- Market prices arrive as decimals in foreign currency; they are converted to kobo at the
  data-layer boundary (FX rate × 100, rounded) before any domain rule sees them.
- Amounts above 2^53 kobo (₦90 trillion) would need BigInt. Not a concern here.
