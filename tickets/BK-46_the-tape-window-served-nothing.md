---
id: BK-46
title: "The tape's fifty-row window served nothing, because three layers dropped closed rows"
requirements: [R-FR-1, R-QUAL-3]
state: DONE
owner: Muse
estimate: 0.15d
blocked_by: []
gate: G3
---

# BK-46 — "I thought we planned to save the bets and show the last 50"

## Seen by the principal at 22:42 on 2026-12-08

The tape was an empty strip under a working header, on a page that otherwise rendered.

## Measured

```
GET /api/tape                    -> 0 rows  (twice, twelve seconds apart)
GET api.jup.ag/.../trades        -> 200, 20 rows
```

The window from BK-36 (keep 60, serve 50) only ever held the twenty rows one read returns, because
it lived in memory and every restart reset it. Then `liveTrades()` dropped every closed market in the
API route and again in the browser buffer, so a quiet window - every recent fill on a market that had
closed, a football match that had just ended - reduced fifty rows to zero. Three layers, each
reasonable alone, together guaranteed an empty page.

## Build

`mergeTrades(..., keepClosed)` gains a switch (default unchanged, so existing behaviour and tests
stand); the route returns the window instead of filtering it; the browser keeps closed rows and
disables their trade buttons; `/api/tape` serves up to 50. Closed rows are marked, not hidden.

## Delivered 2026-12-08 23:50

```
GET /api/tape -> 20 rows: 9 open, 11 closed
```

173 tests, `tsc` clean, build OK, service active, home 200.

**Not done, and named:** the window is still memory-only, so a restart starts again from twenty. The
disk version was written and reverted in the same hour because `node:fs` reached a client bundle and
failed the build; it needs its own server-only module. That is the next ticket, not a claim.

## Acceptance

- A quiet night shows the window with closed rows marked, never an empty strip. **Met.**
- Closed rows cannot be ordered from. **Met** (buttons disabled; the server also refuses a closed market).
- The window survives a restart. **Not met.**
