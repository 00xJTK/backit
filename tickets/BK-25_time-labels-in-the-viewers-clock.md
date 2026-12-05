---
id: BK-25
title: "Say when the bet was taken, and when the market closes, in the viewer's clock"
requirements: [R-FR-5, R-QUAL-3]
state: DONE
owner: Muse
estimate: 0.3d
blocked_by: []
gate: G3
---

# BK-25 — Labels

Jupiter writes windows in ET: "December 4, 8:00PM-8:05PM ET". A viewer in Lagos reads that at 02:00 on 5 December and
concludes the tape is a day old. Nothing was wrong with the data; the label was.

## Build

1. `src/lib/labels.ts`: `windowLabel(startEnd, viewerTz)` rendering the window in the viewer's own clock, and
   `closesIn(closeTime, now)` returning "closes in 3m" / "closes 31 Dec" / "closed 20h ago".
2. Row shows two facts, always: **when the bet was taken** ("32s ago") and **when it matters** ("closes in 4m" or
   "closed"). Both present or the row is not finished.
3. The market page and the share card use the same helper, so a date is never shown two ways.
4. All timestamps render inside a client boundary that receives a server-provided `now`, so server and client agree and no
   render touches `Date.now()`.
5. Never print a bare date without a timezone or a relative phrase.

## Acceptance

- A row for a market closing in four minutes says so, and the same row after the close reads "closed", with no buttons.
- The same market renders identically in two timezones except for the wall clock, never the date.
- No hydration warning in the browser console on the homepage.

## Delivered 2026-12-05

Merged `e1225e0`. Verified in a browser at Africa/Lagos: rows now read `bet 48s ago · closes in 2m`, a finished game reads `CLOSED … closed 1h ago — History only`, and no ` ET` string survives in the DOM. Client rows only carried the field after `TradeRow` and its parser learned `closeTime`/`closed`; before that the labels had nothing to print.
