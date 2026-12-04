---
id: BK-13
title: "The social layer: a card in the chat, a tape of who backed what"
requirements: [R-FR-5, R-FR-3]
state: OPEN
owner: Muse
estimate: 1.5d
blocked_by: [BK-03]
gate: G4
---

# BK-13 — The social layer

## Why this exists

Temi, 2026-12-04: "the whole point is somebody saying I believe this, I am backing it — not tweeted, and then they drop
the link and it shows them." A link that opens a buy page is a Polymarket link. The product is the *public stake*: who
backed which side, at what price, and the running split.

X cannot carry that in four days, because native unfurling needs Dialect approval. Telegram can, with no registry.

## What ships

1. **Card in the chat.** A bot posts the market as a photo card (event title first, market title second, YES/NO in
   cents, backer split) with an inline button that opens the Mini App / `/b/` page.
2. **The tape.** After a confirmed trade, the bot replies in the same chat: who backed, which side, the amount, and the
   new split. Every line is derived from a confirmed signature, never from intent.
3. **The split on the page.** `/b/[type]/[id]` and the card both show "37 backers · 68% YES · $412 backed", sourced from
   the tape.
4. **Backer identity is a Telegram handle the user chose to link**, or `anonymous` — never inferred from a wallet.

## The rule that does not bend

A backer appears on the tape only when a signature exists on Solana. An intent to trade is not a trade.

## Blocked on

BK-03. The first tape entry needs a real confirmed trade from this build.

## Open questions for Temi (blocking the first line of code)

- Storage: the "no database" rule was for the stateless studio. A tape needs somewhere to live. Smallest honest option:
  one SQLite file on the box, append-only, 7-day retention. Approve or propose an alternative.
- Minimum to appear on the tape: raw $5, or a threshold?
