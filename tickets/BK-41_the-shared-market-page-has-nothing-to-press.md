---
id: BK-41
title: "The shared market page offers a connect prompt and no trade"
requirements: [R-FR-5, R-DIST-2]
state: OPEN
owner: Muse
estimate: 0.25d
blocked_by: [BK-38]
gate: G4
---

# BK-41 — The link lands, and then stops

## Measured 2026-12-08 on `/b/predict/POLY-3215008`

Rendered controls, in order, for a visitor with no wallet:

`Back or Fade` · `Source market on Jupiter ↗` · `Select Wallet` · `Privacy` · `Terms` · `backorfade`

Prices render (`YES 98c`, `NO 2c`), the rules render in full, and the page says "Connect Solflare or
Phantom to back YES or NO in one tap." There is no stake control and no Back or Fade control. A
visitor arriving from a share must return to the tape to act, so a share can land and convert nobody.

## Build

Reuse what exists rather than adding a second trading path: the same `$5`/`$25` stake chips the tape
uses, and the same drawer and order endpoint (`/api/mirror/order`), plus the sell control from BK-38
for a wallet that already holds this market. Show the price the order would execute at before the
signature.

## Acceptance

- With a wallet connected, the market page shows stake chips and Back/Fade, and a signed trade from
  here appears in My Positions and on the tape.
- With no wallet, the connect prompt stays the primary control and nothing is shown that cannot work.
- The price shown before signing matches the price the order endpoint returns.
