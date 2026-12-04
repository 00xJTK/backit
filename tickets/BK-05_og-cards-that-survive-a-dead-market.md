---
id: BK-05
title: "OG cards that survive a dead market"
requirements: [R-FR-4, R-QUAL-1]
state: DONE
owner: Muse
estimate: 0.5d
blocked_by: []
gate: G3
---

# BK-05 — OG cards that survive a dead market

## What it must do

`/api/og/predict/[marketId]` and `/api/og/perp/[symbol]` return 1200×630 PNGs from `next/og`: the market title, the
YES and NO prices in cents, the wordmark and one line of what happens if you tap. Cached 30 seconds.

## The hard part

It must never 500. A market that has closed, an id that does not exist, and an upstream timeout all render a plain
`back.it` card with status 200, because a broken image in a timeline is worse than a boring one.

## Acceptance

- `file` on the fetched bytes says PNG, 1200×630.
- Three ids: a live market, a closed one, and `doesnotexist` all return 200 and an image.
- Prices on the card equal `Math.round(pricing.buyYesPriceUsd / 10000)` for the same market.

## Merged 2026-12-04

Merged into `master` and verified on a running production build: the card route returns PNG for a live market, a
dead market, and a perp; the perp Action returns 200 with an absolute icon that itself returns `image/png`; POST returns
the 400 quote-and-link message with no transaction field.
