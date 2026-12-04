---
id: BK-07
title: "Perps execution: closed, because Jupiter publishes no order API"
requirements: [R-FR-1]
state: CUT
owner: Muse
estimate: 0.4d
blocked_by: []
gate: G3
---

# BK-07 — Perps execution: closed

## The question this asked

What endpoint builds a signable open-position transaction for Jupiter Perps, and does it need a key?

## The answer, 2026-12-04

There is none. `api.jup.ag/perps/v1/{markets,positions,order,quote}` all return 404. `perps-api.jup.ag` answers, but
`/v1/markets` and `/v1/quote` are "invalid path", and `/v1/positions` only validates a `walletAddress`. Jupiter's own
docs list Perps as an on-chain program with "work in progress" documentation covering account structures and the
Anchor IDL, not a REST order surface.

The `jup` CLI can open a perp, but it signs locally with a key it holds. That is custodial and useless for a Blink,
where the user's wallet must sign.

## Decision instead

Temi chose quote-and-link: BK-06 quotes the live price and sends the trade to `jup.ag/perps`. Building the Anchor
instruction client for a Blink is a multi-week job, not a hackathon ticket, and pretending otherwise would fail the
one rule this project has.

## Kept for the record

The probe results above are evidence, not opinion. If Jupiter publishes an order API later, this ticket re-opens with
that endpoint as its first line.
