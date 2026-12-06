---
id: BK-32
title: "A shared market link says MARKET CLOSED when Jupiter is only rate limited"
requirements: [R-FR-3]
state: OPEN
owner: Muse
estimate: 0.2d
blocked_by: []
gate: G4
---

# BK-32 — A busy upstream is reported to the reader as a closed market

## What was seen, 2026-12-06

Three `/b/predict/<id>` links, all live markets, each rendered:

```
BACK OR FADE · MARKET CLOSED
Market unavailable
[API Gateway] Too many requests
```

Anyone holding a shared link, which is every judge, reads that as "this market has closed". It has not. The page is
making a false statement about the market, and the only true part of the message, the gateway 429, is printed
underneath a heading that contradicts it.

## Measured

- The same upstream call made by hand, with the same key, one minute later: `200` with a real market body, `status:
  open`. So the market is fine and the endpoint works.
- The limit is a per-minute budget on `api.jup.ag`. Back-to-back calls go: `markets/POLY-679022` → 200, then
  `events/POLY-79987` → 429, then `events?...` → 429. A minute of quiet restores it.
- Our own polling competes for that budget: the tape refetches every 10 seconds, and each price refresh and each market
  page makes its own upstream call. The product is rate limiting itself.

## Build

1. Never render "CLOSED" for an upstream failure. A market's state comes from the upstream body, never from a failed
   request. A 429 renders as "busy, try again in a moment", and the link keeps working.
2. Cache upstream reads for 30 to 60 seconds, keyed by URL, so ten viewers and a 10-second poll cost one call.
3. Serve the last good body when a refresh is refused, marked as slightly old, instead of falling back to an error page.
4. Back off after a 429 with jitter rather than retrying on the next poll tick.

## Acceptance

- With the upstream returning 429, `/b/predict/<id>` shows the market's last known title, price and close time, plus
  "temporarily unavailable, retrying".
- No page anywhere prints "MARKET CLOSED" unless an upstream body said the market is closed.
- Ten page loads inside one minute cost at most two upstream calls, measured in the server log.
- A 200 never takes more than one upstream call per cached URL per minute.
