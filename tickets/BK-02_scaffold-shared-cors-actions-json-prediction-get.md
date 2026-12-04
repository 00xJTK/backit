---
id: BK-02
title: "Scaffold, shared CORS, actions.json, prediction GET"
requirements: [R-FR-1, R-FR-2, R-QUAL-2]
state: DONE
owner: Muse
estimate: 0.3d
blocked_by: []
gate: G1
---

# BK-02 — Scaffold, shared CORS, actions.json, prediction GET

## Done

Next.js 16 App Router + TypeScript + Tailwind, in `8280def`. `src/lib/cors.ts` exports the header block once,
`src/lib/units.ts` owns the 6-decimal and 4-decimal-cent conversions, `src/lib/jupiter.ts` types the live response
(`market.pricing.buyYesPriceUsd` as `853000` = 85.3c). `actions.json` and `GET /api/actions/predict/[marketId]`
respond with the market's real title and odds, and five buttons with the $5–$250 bounds.

## Not done here

The POST path is written but has never returned a real transaction. That is BK-03.
