---
id: BK-33
title: "The tape buys the same facts six times a minute and runs out of budget mid-poll"
requirements: [R-FR-5, R-DIST-1]
state: DONE
owner: Muse
estimate: 0.1d
blocked_by: []
gate: G3
---

# BK-33 — Stop paying for facts that do not change

## What BK-29 left open

BK-29 made a row say what the bet is. It could only do that for rows whose market lookup
succeeded, and its own evidence named the remainder: 12 of 16 rows per poll came back with a
close time of `null`, "a request-budget/throttle limit ... widening it is a capacity change
outside BK-29".

## Measured cause, 2026-12-08

Not a capacity limit. The app was re-buying data it already had.

- **The key allows 10 requests per 10-second window** (`x-ratelimit-remaining: 9` on a single
  call, `x-ratelimit-reset` ten seconds out; 8 concurrent succeed, 0.35s spacing returns 429).
  That is 60 requests a minute for the whole app.
- **The tape asks for 18 distinct markets per poll**, every 10 seconds: 108 lookups a minute,
  before the trade feed, the bulk event page, the market pages and the trending tab.
- **The facts do not change at that speed.** Ten polls over two minutes returned the identical
  18 market ids every time. Resolved once, a market's close time, open time, rules, line and
  outcomes are fixed until it resolves.
- **The cache expired after 10 seconds**, so every poll threw away exactly what it had just
  paid for, spent the whole 3-second miss budget buying it again, and got through about half
  the rows before the budget or a 429 stopped it.

On the branch's own code, before the change: 9 to 11 of 18 rows unresolved per poll, every poll
taking 2.4 to 3.7 seconds.

## Build

One constant in `src/lib/markets.ts`: `MARKET_META_TTL_MS` 10s → 15 minutes, with the measurement
in the comment so the next reader does not "fix" it back. `pricing.volume` is the only field that
moves inside that window; it can now be up to fifteen minutes old, and the row says nothing it
cannot support.

Deliberately not done:

- No second API key. It would hide the spend rather than remove it, and add a bill.
- No slower poll. 18 ids every 30 seconds is still 34 lookups a minute against 60 shared with
  every other surface, and it makes the tape feel dead.
- No change to the 3s miss budget or the 429 cooldown. With the cache doing its work those are
  now guard rails that rarely fire, which is what they were written to be.

## Acceptance

- After one warm poll, a poll resolves every row and returns in well under a second.
- The full suite still passes, `tsc --noEmit` clean, `npm run build` clean.
- The live tape, read through the public link after deploy, shows unresolved rows going to zero
  without the poll getting slower.

## Delivered 2026-12-08

Measured on the branch, dev server on 3100 against the live key:

- Before: 9, 9, 9, 11, 11 unresolved of 18–19 rows; 3676, 2445, 2382, 3259 ms per poll.
- After: poll 1 still cold at 11 unresolved and 4231 ms; poll 2 zero unresolved at 2463 ms;
  polls 3–6 zero unresolved at 628, 187, 255, 153 ms.
- Gates: `node --test tests/` 107 pass 0 fail; `tsc --noEmit` clean; `npm run build` exit 0.

Merged with BK-29 as one build and one restart. Live re-measurement recorded in `EVIDENCE.md`.
