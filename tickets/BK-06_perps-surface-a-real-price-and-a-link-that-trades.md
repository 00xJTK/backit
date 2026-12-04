---
id: BK-06
title: "Perps surface: a real price, and a link that actually trades"
requirements: [R-FR-1, R-QUAL-1]
state: DONE
owner: Muse
estimate: 0.5d
blocked_by: []
gate: G3
---

# BK-06 — Perps surface: a real price, and a link that actually trades

## Decision, 2026-12-04 (Temi)

Jupiter's Perps product is an on-chain Anchor program, not a REST API. Their docs describe the Perps section as
"work in progress, account structures and the Anchor IDL", and every order path probed returned 404, including
`api.jup.ag/perps/v1/*` and `perps-api.jup.ag/v1/{order,quote,markets}`.

So a one-click perps trade inside a Blink is not a four-day build. The Blink quotes the live mark price and hands the
trade to Jupiter's own perps screen. That is option one of two put to Temi, and the one he took.

## What it must do

`GET /api/actions/perp/[symbol]` for SOL, BTC and ETH:

1. Mark price from `/price/v3`, with the 24h change.
2. Four preset links: Long 5x ($10), Short 5x ($10), Long 2x ($25), Short 2x ($25).
3. A fifth link of `type: "external-link"` to `https://jup.ag/perps` (verified 200), labelled "Trade on Jupiter", so
   the user can act at the same price instead of hitting a wall.

`POST` validates the wallet, the direction, the leverage and the $5–$250 amount, then returns 400:
"Perps trades execute on Jupiter. Tap Trade on Jupiter to open this position at the same price."

## What it must never do

Return `type: "transaction"`, call a perps order endpoint, or imply a position was opened. There is no endpoint to
call, and a fake transaction is a lie a judge can check in one click.

## Acceptance

- GET returns 200 with an absolute https icon at `/api/og/perp/<SYMBOL>`, one action per preset, and the external
  link last.
- OPTIONS returns 200 with `X-Action-Version: 2.1.3`.
- POST with a valid wallet returns 400 carrying the message above and **no** `transaction` field.
- POST with `amount=4` returns 400 naming the $5 floor; POST with a malformed account returns 400.
- `GET /api/actions/perp/DOGE` returns 400 JSON, never HTML.
- `npx tsc --noEmit` and `npm run build` exit 0.

## Merged 2026-12-04

Merged into `master` and verified on a running production build: the card route returns PNG for a live market, a
dead market, and a perp; the perp Action returns 200 with an absolute icon that itself returns `image/png`; POST returns
the 400 quote-and-link message with no transaction field.
