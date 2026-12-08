---
id: BK-34
title: "A visitor who lands on a short poll stares at bare rows for ten seconds"
requirements: [R-FR-5, R-DIST-1]
state: OPEN
owner: Muse
estimate: 0.1d
blocked_by: []
gate: G3
---

# BK-34 — Ask again quickly when the tape came back short

## What BK-33 left open

BK-33 stopped the tape re-buying facts it already had, which took the steady state from "half the
rows bare every poll" to "every row resolved at 150–300ms". Watching the live build afterwards
showed the remaining case: when a burst of new markets enters the feed, one poll cannot buy every
lookup inside its 3-second budget. Measured at 08:57 CET on the live site: 17 rows, 9 unresolved,
1082ms, and the very next poll clean at 1156ms.

The damage is in the browser, not the server. The page polls every 10 seconds, so a visitor whose
first poll lands on the short one sees nine bare titles and then waits the rest of the beat for the
rows to fill. The server already has those facts one poll later; the page simply does not ask.

## Build

1. `rowsNeedDetail(rows)` in `src/lib/buffer.ts`: a poll is short when any row has no close time.
   BK-29 fills the line, rules and volume from the same lookup, so `closeTime` is the honest tell.
2. `nextPollDelayMs(short, retriesSoFar)`: 2.5 seconds while short, capped at two fast beats, then
   back to the steady 10.
3. `BackOrFadeApp` stops using `setInterval` and schedules one timer per poll, so a fast retry can
   never race the steady beat or stack two fetches. Unmount clears the timer; a failed response
   returns to the steady beat instead of spinning.

## Acceptance

- Two unit tests: a short poll is detected (including a row with no field), and the fast beat is
  used at most twice before the steady beat returns.
- No overlapping fetches: one timer, one request in flight.
- Live: a first load that lands on a short poll fills within a few seconds instead of ten.
- Suite, typecheck, lint and build clean.

## Not done, on purpose

The disk warmer (persist resolved facts, warm at boot) is untouched: it fixes a cold restart, not
this. Both were named separately in BK-33's evidence.
