---
id: BK-34
title: "A visitor who lands on a short poll stares at bare rows for ten seconds"
requirements: [R-FR-5, R-DIST-1]
state: DONE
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

## Delivered 2026-12-08

Deployed 09:24 CET as `master` `b2d1385` (branch `bk34` `6d77ff9`), one build and one restart.

- Gates: `node --test tests/` 109 pass 0 fail (2 new), `tsc --noEmit` clean, `eslint` clean on the
  three changed files, `npm run build` exit 0.
- Live, in a real browser on the public link, a fresh tab: 12 rows, **0 bare**, and still 0 at 20
  seconds. A second fresh tab sampled every 4 seconds for 230 seconds: 8–10 rows, **0 bare in all
  33 samples**.
- What the rule proves and what the browser could not: the two unit tests decide when the fast beat
  is used and that it stops after two. No short poll occurred during the observation window, so the
  live sighting of a 2.5-second gap was not captured; the claim here is that a clean tape stayed
  clean, not that a refill was watched.

**Found while verifying, not fixed here:** a tab that was open across the 09:24 restart kept 11
bare rows out of 25. Those trades entered the feed while the server was still cold, left the feed
before any later poll resolved them, and the browser buffer holds a row by trade id, so nothing
asks for that market again. The boot warmer named in BK-33 is the fix for that window. A second,
smaller option is to let a poll carry the ids the tab still holds unresolved.

