---
id: BK-18
title: "Fade: take the other side of the row in one tap"
requirements: [R-FR-1, R-FR-5]
state: DONE
owner: Muse
estimate: 0.3d
blocked_by: [BK-14]
gate: G3
---

# BK-18 — Fade

The row says someone backed YES at 86c. Fade $5 buys the opposite side of the same market, at the live price, in one tap
and one signature.

## Build

1. `MirrorButton` gains a variant: `side` is inverted relative to the row, amount $5.
2. The sheet states plainly that this is the opposite side and shows that side's live price in cents before signing.
3. Server route unchanged except that it accepts the side it is given and re-validates it; no new endpoint.
4. Copy never implies the fade is a bet against a named person.

## Acceptance

- A YES row's Fade produces `isYes: false` in the order payload; a NO row's Fade produces `isYes: true`. Unit-tested.
- The sheet shows the opposite side's price, not the row's price.
- A rejected signature changes nothing and says why.

## Merged 2026-12-04

Merged and verified with the row wiring: `POST /api/mirror/order` for a fade of a YES row returned **200 with a 1,140-character base64 transaction**. The four side mappings pass, and a body whose `isYes` disagrees with side and variant is refused 400 before any upstream call.
