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
