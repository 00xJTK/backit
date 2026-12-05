---
id: BK-26
title: "A strike is a target: label it, never float it"
requirements: [R-FR-5]
state: OPEN
owner: Muse
estimate: 0.2d
blocked_by: []
gate: G3
---

# BK-26 — "100" means nothing alone

A market titled "↑ 100" is "will SOL touch $100 by 31 Dec", trading at a few cents while SOL sits near $60. Printed bare
next to a Back button, it reads as a broken price.

## Build

1. Where a market title is a bare threshold (`↑ N`, `↓ N`, `$N`, `N`), render it as **"target $N · 3c · closes 31 Dec"**,
   using `BK-25`'s clock and the market's own price in cents.
2. Where the event carries a spot or reference figure, show the distance ("+66% from here"); where it does not, say nothing
   rather than inventing a spot.
3. The same label appears on the row, the `/b/` page and the share card.
4. A long-form title ("Marine Le Pen", "25 bps increase") is left alone: only bare thresholds get the treatment.

## Acceptance

- A market titled "↑ 100" renders as a target with its cents and close, on all three surfaces.
- A market titled "No change" renders unchanged.
- No invented spot price anywhere in the HTML.
