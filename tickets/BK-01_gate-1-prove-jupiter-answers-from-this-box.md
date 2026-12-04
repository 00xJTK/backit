---
id: BK-01
title: "Gate 1: prove Jupiter answers from this box"
requirements: [R-FR-1]
state: DONE
owner: Muse
estimate: 0.1d
blocked_by: []
gate: G1
---

# BK-01 — Gate 1: prove Jupiter answers from this box

## What was asked

Before any UI, confirm `GET /prediction/v1/trading-status` and `/events?category=crypto` answer 200 with the key the
brief insists on.

## What happened, 2026-12-04

Both answered **200 unauthenticated**: `{"trading_active":true}`, and one crypto event carrying **46 markets**.
`/markets/POLY-1339767` returned a full market. A POST to `/orders` without a key built an order object
(`contracts: "6"`, `contractsMicro: "6230000"`) and failed only at simulation, because the address used holds no USDC.

## Consequence

No geo-block, and the key is not a gate. What is missing is a funded wallet, not a credential. Recorded so nobody
waits on portal.jup.ag.
