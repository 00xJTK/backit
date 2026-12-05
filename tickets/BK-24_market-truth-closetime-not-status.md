---
id: BK-24
title: "Market truth: filter on close time, not on a stale status"
requirements: [R-FR-5, R-QUAL-1]
state: DONE
owner: Muse
estimate: 0.3d
blocked_by: []
gate: G3
---

# BK-24 — Upstream status lies

Measured 2026-12-05: the event "76ers vs. Hawks" closed at **04 Dec 05:00 UTC**, twenty hours earlier, and Jupiter still
returns `status: "open"` for both of its markets. Trending filters on that field, so a finished game can be listed as
bettable. `search=` is also ignored by `/events`, and bisonfi five-minute markets carry 0.0c on both sides.

## Build

1. One resolver, `src/lib/markets.ts`: given market ids from the live feed, return `{ closeTime, closed, eventTitle }`
   using `/prediction/v1/events?includeMarkets=true` as a bulk source and `/prediction/v1/markets/<id>` for misses, capped
   at 24 lookups per read, 10s cache, in-flight de-duped.
2. `closed` is `closeTime * 1000 < Date.now()`, never `status`.
3. `/api/tape` rows gain `closeTime: number | null` and `closed: boolean`. Nothing else in the row shape changes.
4. Trending drops any market whose close time has passed, in addition to the existing unpriced filter.
5. A closed market is never offered with a buy control: the row keeps its history and loses the buttons.

## Acceptance

- A market with `closeTime` in the past is `closed: true` even when the API says `status: "open"`, proved by a test with
  the 76ers payload.
- Trending, with a fixture containing one expired and one live market, returns only the live one.
- `/api/tape` returns `closeTime` for every row it can resolve, and `null` (not a guess) for the rest.

## Delivered 2026-12-05

Merged `e856f67` plus the live-path fix. Verified on a running build: `/api/tape` 20 rows, 12 resolved, 9 closed; `POLY-7411302-0` resolves `closed:true` with `closeTime` 2026-12-04T05:00Z while upstream still reports `status:"open"`. The Trending *tab* reads `feed.ts`, not the dead `trending.ts`, so the same filter and the zero-quote filter were applied there; that path was the one users see.
