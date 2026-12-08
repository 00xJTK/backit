---
id: BK-42
title: "The market page sat on a loading line once, making no requests"
requirements: [R-QUAL-2]
state: OPEN
owner: Muse
estimate: 0.1d
blocked_by: []
gate: G3
---

# BK-42 — One occurrence, reported as one

## Seen 2026-12-08, once

Navigating to `/b/predict/POLY-3215008` in a browser that had just been used showed, for at least
fifteen seconds:

> Loading live Solana prediction tape…

with **zero** `/api/` requests recorded in `performance` and no console error surfaced. A hard reload
moments later rendered the page completely, server-side content first, with the honest line "Prices
as of 18:26 UTC (1m ago) · Jupiter is busy, retrying".

So this is one occurrence, not a pattern, and it may have been a hydration stall rather than our
logic. It is filed because the failure mode is the worst kind: a shared link that shows nothing and
never explains itself.

## Build

Investigate before changing anything: reproduce it deliberately (throttle the network, kill the
client bundle mid-load) and record what the page does. The likely guard is to keep the
server-rendered market on screen and never replace it with a loading line once it has painted.

## Acceptance

- A recorded reproduction, or a stated inability to reproduce with the method written down.
- If a guard is built: with the client bundle blocked, the page still shows the market instead of a
  loading line, and says that prices may be stale.
