---
id: BK-27
title: "Delete the trending module nothing imports"
requirements: [R-QUAL-1]
state: OPEN
owner: Muse
estimate: 0.1d
blocked_by: []
gate: G3
---

# BK-27 — Two Trendings, one alive

`src/lib/trending.ts`, with its `getTrendingEvents`, has no importer; the Trending tab is `page.tsx` → `feed.ts:getTrendingMarkets`.
The BK-24 close-time filter was applied to both while this was true, so behaviour is right, but the next change will be made in the
dead copy and appear to do nothing.

## Build

Delete `src/lib/trending.ts` and its test, or wire the live tab to it. Not both. If deleted, `TapeTabs`/`TrendingPanel` go with it.

## Note 2026-12-05 — this ruling is superseded by measurement

Measured against the live feed: `lib/trending.ts` is the better implementation (10 events, 4 markets each, per-market
volume sort, close filter) and it is the dead one; `feed.ts:getTrendingMarkets` is live and shows one 58-market board
and nothing else. So the module to delete is the loser, not this one. `BK-30` owns the wiring; after it lands, BK-27
means "delete `getTrendingMarkets` from `feed.ts`" and this ticket closes with it. Do not delete `trending.ts` first.
