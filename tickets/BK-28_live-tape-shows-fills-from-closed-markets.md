---
id: BK-28
title: "The live tape shows fills from markets that are already closed"
requirements: [R-FR-5, R-QUAL-1]
state: DONE
owner: Muse
estimate: 0.2d
blocked_by: []
gate: G3
---

# BK-28 — A closed market is not a live back

## What Temi saw, 2026-12-05

A row on Live read "bet 2m ago" beside "closed 2h ago". He read it as a contradiction and he is right.

## Measured, 15:45 UTC

`/api/tape` returned 20 rows; **6 were on markets whose close time had passed**, and two of those were
filled **110 and 112 minutes after their own close**:

| market | status upstream | closeTime | trade time | gap |
|---|---|---|---|---|
| POLY-7391104-0 (Chelsea v Liverpool, Over) | `closed` | 12:30Z | 14:22:12Z | +112m |
| POLY-7391091-0 (Chelsea v Liverpool, Chelsea) | `closed` | 12:30Z | 14:20:41Z | +110m |

Upstream is inconsistent with itself: `/markets/<id>` says `status: closed` with `closeTime` 12:30Z, while
`/trades` keeps emitting newly matched `buy` orders on that id at 14:22Z. The feed's timestamp is the match
time, so the row is not lying about the age; the market is simply not tradable and we placed it on the tape
of live bets anyway.

## Build

1. Live shows a row only while its market is open: drop every row whose `closed` flag is true, whatever the
   feed says. The rule already exists in `markets.ts`; the filter belongs where the buffer is merged.
2. Keep the closed fills for the market page (`/b/`), where history is the point, labelled "history".
3. The row must never print an age next to a close that contradicts it. If a closed row is ever rendered,
   it carries the close only, never "bet 2m ago".

## Acceptance

- 60 seconds of polling during a live football market: zero rows on Live with `closed: true`, where the same
  poll before the fix returned 6 of 20.
- A closed market's fills are still visible on `/b/predict/<id>`, marked history, with their real times.
- No row anywhere shows a bet age and a close time that cannot both be true.
- Unit test: a feed page of 20 rows, 6 marked closed, yields 14 rows on Live and keeps all 20 feed ids
  available to the market page.

## Closed 2026-12-06 — measured on a build of `cefc6b5`

- 7 polls of `/api/tape` across 60 seconds: **72 row-observations, 0 with `closed: true`**, 11 distinct markets.
- The same page before the fix showed 6 of 20 rows marked `CLOSED` with "History only — this market is closed".
- `tests/tape-closed.test.ts`, 7 tests: the 20-row/6-closed page leaves 14 on Live, all 20 ids stay available to
  the market page, a past close time drops a row even when `closed` is false, and an unknown close time is not
  read as closed.
