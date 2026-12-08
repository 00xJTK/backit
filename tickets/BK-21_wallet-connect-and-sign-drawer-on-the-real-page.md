---
id: BK-21
title: "Wallet connect and the sign drawer, on the real page and not a harness"
requirements: [R-FR-1, R-FR-7]
state: DONE
owner: Muse
estimate: 0.4d
blocked_by: [BK-03]
gate: G3
---

**Closed 2026-12-08.** A real transaction was built by the app's order route, prompted, signed in the
wallet and confirmed on chain: `3giBiSaYCcnP87xNext2zzje5jc4jLqrAVLvbAKCbQ6yjAEnGJ945N7WuBFohFs6LJFvaFXZFAjrWWuaJ4MTDFpj` (slot 479134498, err null). The fault that stood in the way was
BK-45 — the tape sent the amount under `depositMicro` and Jupiter refused before a transaction existed,
so no prompt ever appeared.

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

## Restored 2026-12-04 with BK-13.

## Note 2026-12-05

The UI is in place from `e499964`: Connect Wallet, a $5/$25/custom stake selector that feeds every row, and `Back $5` / `Fade $5` on each row. NOT closed, because no signature has been made through it yet. That is `BK-03`.

## Note 2026-12-06 — the dependency is now recorded

Seen on the live page: Connect Wallet, `TAP STAKE: $5 / $25 / $`, and `Back $5` / `Fade $5` on every row. The only
thing between this and closed is one signature made through the drawer, which is `BK-03`. `blocked_by: [BK-03]` is
now in the frontmatter so the board shows one gate instead of two free-floating opens.
