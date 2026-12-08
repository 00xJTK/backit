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


## Investigation — 2026-12-08

**The reported line cannot come from this route.** `Loading live Solana prediction tape…` exists in
exactly one place: `HomeLoadingFallback` in `src/app/page.tsx`, the `/` tape page's Suspense
fallback. The market route's own fallback is `MarketSkeleton` in
`src/app/b/predict/[id]/page.tsx`, which has no text at all. A cold load of
`/b/predict/POLY-3215008` therefore has no code path that prints that sentence. The only way it can
appear under a market URL is that the tape page was the previously-mounted tree and its fallback
was still on screen while a client navigation to the market route was pending — i.e. the string was
the *tape's* loading state, not the market page's.

**Not reproduced.** Method: `npm run dev` (port 3000 was taken, so 3001), Chrome over CDP. Cold
loads of `/b/predict/POLY-3215008` normal and with every `_next/static/chunks/*.js` request blocked
via `Network.setBlockedURLs`, six to eight seconds of observation each. The market URL never showed
the tape line, and no 15-second stall reproduced. The absent `/api/` calls in the report are not
evidence of anything: this route reads Jupiter in the server component, and its RSC payload fetch is
not under `/api/`, so a stalled navigation would show zero `/api/` requests.

**One instance of the same failure shape was reproduced and fixed.** With the client bundle blocked,
prices and rules rendered from the server, but the trade area sat on
`Checking wallet availability…` indefinitely. `mounted` is a client-only flag
(`useSyncExternalStore`), so with no hydration it never flips and the loading line never leaves.
That is a loading line standing over content that has already painted — the exact class this ticket
is about. The guard: the `!mounted` branch is gone; the no-wallet connect prompt, which is honest on
the server's first paint, is what the trade area shows. Nothing replaces server-rendered market
content. A `<noscript>` line states that the prices and rules are the server's read, not a live
quote, when scripts are truly off.

Verified after the guard: with `_next/static/chunks/*.js` blocked, the page renders prices, rules and
the connect prompt, with no `Loading live…` and no `Checking wallet availability…` line. With the
bundle unblocked, the no-wallet page is unchanged (`Connect Solflare or Phantom to back YES or NO in
one tap.` · `Select Wallet`).

**What remains unexplained:** the 15-second stall with a working bundle. The likely cause is the
tape page's streaming fallback surviving a client navigation whose RSC payload was slow (Jupiter's
own read has a 12s timeout, and the reload showed "Jupiter is busy, retrying"), but this was not
reproduced and no route-level guard was added on that guess.
