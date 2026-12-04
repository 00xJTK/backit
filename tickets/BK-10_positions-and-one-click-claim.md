---
id: BK-10
title: "Positions and one-click claim"
requirements: [R-FR-1, R-FR-3]
state: PARKED
owner: Muse
estimate: 0.5d
blocked_by: [BK-03]
gate: G4
---

# BK-10 — Positions and one-click claim

## What it must do

`/positions` connects a wallet, lists open prediction positions with current value and PnL, and claims resolved ones
in one signature. Empty state explains what to do next.

## Acceptance

- The position opened in BK-03 appears with the right side and size.
- A resolved market's claim returns a signable transaction and lands.
- With no positions the page says so and offers a market to back.

## Parked 2026-12-04: the tape shows real positions on-chain; a personal positions screen is a second-week feature.
