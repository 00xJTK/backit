---
id: BK-21
title: "Wallet connect and the sign drawer, on the real page and not a harness"
requirements: [R-FR-1, R-FR-7]
state: CUT
owner: Muse
estimate: 0.4d
blocked_by: [BK-13]
gate: G3
---

# BK-21 — The drawer

Today the back and fade buttons only sign inside `/dev/mirror` and `/dev/share`. A judge on `/` gets no wallet, so the
product cannot be used from the page we show them.

## Build

1. Wallet provider mounted once for the app, not inside a dev page. Solflare and Phantom, plus a plain "Connect wallet"
   control with a disconnect and a copy-address action.
2. The drawer: side, market, amount presets $5 and $25 plus a custom input bounded $5 to $250, the live price in cents,
   the words "1 tap + wallet signature", confirm and cancel. Amount comes from the global selector when one is set.
3. On confirm: build through `/api/mirror/order`, sign, send, then report the signature with a Solscan link, and write the
   receipt for `BK-20`.
4. Errors are readable and specific: rejected signature, insufficient USDC, wallet not connected, upstream refusal. No
   optimistic state on failure.
5. The drawer is one component used by back, fade and the `/b/` page.

## Acceptance

- From `/`, a funded wallet can back $5 in one tap plus one signature, and the signature resolves on Solscan.
- A rejected signature leaves the screen unchanged and says why.
- Bounds enforced in the drawer and again on the server at $5 to $250.
- Keyboard: Escape closes, focus returns to the button that opened it, focus is trapped while open.

## Cut 2026-12-04

Frontend, cut with BK-13. Wallet connect and the drawer are part of the screen work.

Revive by setting the state back to OPEN; nothing here was deleted.
