---
id: BK-07
title: "Find Jupiter's perps order path, or stop trying"
requirements: [R-FR-1]
state: OPEN
owner: Muse
estimate: 0.4d
blocked_by: []
gate: G3
---

# BK-07 — Find Jupiter's perps order path, or stop trying

## The question

What endpoint on `perps-api.jup.ag` builds a signable open-position transaction, and does it need a key?

## Tracker

- `/v1/markets`, `/v1/order`, `/v1/quote` all 404. `/v1/positions` validates and asks for `walletAddress`.
- `/v1/docs` is a Redoc page with the spec inlined; extract the paths from it.

## Time box

Three hours. If the path is not found and exercised, BK-06 stays GET-only, the perps Blink becomes a price card, and
the submission says so. A perps screen that lies is worse than a perps screen that quotes.
