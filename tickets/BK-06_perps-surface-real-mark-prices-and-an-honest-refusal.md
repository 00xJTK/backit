---
id: BK-06
title: "Perps surface: real mark prices, and an honest refusal"
requirements: [R-FR-1, R-QUAL-1]
state: OPEN
owner: Muse
estimate: 0.5d
blocked_by: []
gate: G3
---

# BK-06 — Perps surface: real mark prices, and an honest refusal

## What it must do

`GET /api/actions/perp/[symbol]` for SOL, BTC and ETH: mark price from `/price/v3`, and Long/Short presets at 2x and
5x with the same $5–$250 bounds. `POST` validates the wallet and then returns 400 saying perps execution is not
enabled on this build.

## Why a refusal and not a fake

Jupiter's perps order API is not at `api.jup.ag/perps/v1` (all 404). `perps-api.jup.ag` answers, and `/v1/docs` exists,
but the order path is undiscovered. BK-07 is the spike that finds it. Until then the button must not imply a trade.
