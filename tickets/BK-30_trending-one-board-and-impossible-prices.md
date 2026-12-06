---
id: BK-30
title: "Trending shows one board and prices of 0.1c and 100c"
requirements: [R-FR-5, R-QUAL-1]
state: DONE
owner: Muse
estimate: 0.3d
blocked_by: []
gate: G3
---

# BK-30 — Trending is one event and two impossible prices

## What Temi saw, 2026-12-05

"Why is the trending tab only showing certain markets and the price is 0.1 and 100?"

## Measured against the live feed, 15:50 UTC

- Upstream returns **10 events holding 594 markets**; **432** pass our open-and-priced filter.
- The tab renders **20**, and **all 20 came from a single event**: "Democratic Presidential Nominee 2028",
  eighteen long-shot candidates from 21c down to 6c, then "Dwayne 'The Rock' Johnson" at 4c. No sport, no
  Bitcoin, no second event. The other nine events, including a 310-market football match, never appear.
- Cause: `/api/trending` reads `feed.ts:getTrendingMarkets`, which walks events in upstream order and slices
  the *whole* result to 20 markets. One 58-market board consumes the entire budget before event two is read.
- Prices on that board run from **0.1c to 100c**. Across the feed, **78 markets sit at 99c or above and 288 at
  1c or below**. At those prices the row is not a bet, it is a settled fact with a price attached.

There is a second implementation, `src/lib/trending.ts`, that already solves the selection: events sorted by
volume, a hard cap of 4 markets per event, 40 across 10 events, per-market volume sort, close-time filter.
It is fully built and tested, and nothing renders it. `BK-27` was written to delete it; that was the wrong
call, taken before this was measured.

## Build

1. Point the Trending tab at `lib/trending.ts` (`buildTrendingEvents`) and retire `feed.ts:getTrendingMarkets`.
   This closes the substance of `BK-27`; the deletion becomes the losing implementation, not the good one.
2. Never more than 4 markets from one event, and at most one event per title on the first screen.
3. Drop markets priced outside 2c to 98c from Trending. A 100c YES and a 0.1c NO are not offers.
4. Each trending row shows YES and NO, the market volume, and the close time (currently close is always null).
5. Empty state names the reason (upstream 429, no open events) rather than a generic line.

## Acceptance

- First screen of Trending: at least 5 distinct events, no event contributing more than 4 rows, at least one
  market that is not from a nominee board.
- Zero rows priced at or below 1c or at or above 99c, measured over the same payload that returned 78 and 288.
- Both YES and NO prices and a close time render on every trending row.
- Unit test on a fixture with one 58-market event and nine normal events: the big board contributes 4 rows, not 20.
- `/api/trending` and the page return the same shape, so there is one Trending in the codebase, not two.

## Closed 2026-12-06 — measured on the real feed, build of `cefc6b5`

- `/api/trending` returned **8 events holding 30 markets**, no event contributing more than **4**. Before: 20 rows
  from a single 58-market nominee board.
- Price band over all 30 markets: **2.1c to 87.4c**. Zero rows outside 2c–98c. Before: 0.1c to 100c.
- Every market carried a close time; the tab renders one block per event, and each row shows YES, NO and the close
  time ("YES 34c · NO 66c · closes 19 Apr 2027 03:59 UTC").
- `tests/trending-selection.test.ts`, 8 tests, including the fixture where one event holds 58 markets and must
  contribute 4 rows.
