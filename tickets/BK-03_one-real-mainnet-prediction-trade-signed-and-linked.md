---
id: BK-03
title: "One real mainnet prediction trade, signed and linked"
requirements: [R-FR-1, R-QUAL-3]
state: BLOCKED
owner: Muse
estimate: 0.5d
blocked_by: [BS-01]
gate: G2
---

# BK-03 — One real mainnet prediction trade, signed and linked

## What it must prove

POST to `/api/actions/predict/[marketId]` returns a base64 transaction that a real wallet signs, the transaction
lands on Solana mainnet, and the signature appears on Solscan. One $5 YES position is enough.

## Blocked on

A Solflare wallet holding about $25 USDC and 0.05 SOL, funded by Temi. Nothing else. The route exists and Jupiter
builds orders without a key.

## Acceptance

- `curl -X POST .../predict/POLY-...?side=yes&amount=5 -d '{"account":"<pubkey>"}'` returns `{"type":"transaction"}`.
- The signed transaction is confirmed; the signature is pasted into `docs/EVIDENCE.md` with the Solscan link.
- A second POST with `amount=4` returns 400 and the message names the $5 floor.
- A POST with a malformed account returns 400, not a stack trace.
