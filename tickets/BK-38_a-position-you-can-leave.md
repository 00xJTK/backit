---
id: BK-38
title: "A position you can leave: sell what you hold from My Positions"
requirements: [R-FR-2, R-FR-5]
state: OPEN
owner: Muse
estimate: 0.3d
blocked_by: []
gate: G3
---

# BK-38 — A one-way door is not a product

## Why

The app can back and fade, so it can open a position and never close one. My Positions lists what a
wallet holds with no way out of it. That is the first thing a judge asks and the cheapest gap to
close.

## What was measured before writing this (2026-12-08, real key, real holder)

`POST https://api.jup.ag/prediction/v1/orders` is the same endpoint for buys and sells:

| Request | Result |
| --- | --- |
| `isBuy: true`, depositAmount 5000000 | 200, base64 transaction, `order.isBuy: true`, `contracts: "4"` |
| `isBuy: false`, no position named | 400 `Please select a position to sell` |
| `isBuy: false` + `positionPubkey` | **200**, base64 transaction, `order.isBuy: false`, `contracts: "158"` |
| `isBuy: false` + `positionPubkey` + `contracts: "50"` | 200, `contractsDecimal: "50"` — **part sells work** |
| `isBuy: false` + `positionPubkey` + `contracts: "158030000"` | 400 `Sell quantity exceeds available contracts` |
| `isBuy: false` + `positionPubkey` + depositAmount 50000000, 158030000, 200000000 | all three build the **full** 158.03 — `depositAmount` is ignored on a sell |

Holder used: `AGRMjjMa…` on `POLY-7311858`, 158.03 YES contracts, position `FGJt8PSrxeW2…`.
So: the position's public key selects what is sold, `contracts` is the quantity field, and a dollar
amount means nothing on a sell.

## Contract (fixed here so two agents can build either side without touching the same files)

`POST /api/mirror/sell` — server runtime only, key never leaves it.

```jsonc
// request, exactly these four fields, anything else rejected
{ "ownerPubkey": "<solana address>", "marketId": "POLY-…", "positionPubkey": "<solana address>", "side": "yes" | "no" }
// 200
{ "transaction": "<base64, unsigned>" }
// 400 / 502 / 503
{ "message": "<one sentence a person can act on>" }
```

Build upstream as:

```jsonc
{ "ownerPubkey": …, "marketId": …, "positionPubkey": …, "isYes": side === "yes", "isBuy": false,
  "depositMint": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "depositAmount": "1" }
```

`depositAmount: "1"` is sent only because the field is present in every working request; it is
ignored on a sell and `contracts` would be the real quantity. **This ticket sells the whole
position**, which is what omitting `contracts` does. Part sells are measured and available, and are
deliberately out of scope here.

## Scope

**In:** the route above; a Sell control on every row in My Positions; a confirm drawer that names the
market, the side held and the position size before signing; the busy/failed mapping from BK-37 and
BK-20 reused rather than reinvented; tests for the pure request parse and the upstream payload.

**Out:** partial sells; closing a position that has an open order; X unfurling; perps.

## Acceptance

- A funded wallet with one open position presses Sell, sees the market and size named, signs, and the
  position leaves the list. *(Needs one real position — BK-03.)*
- A wallet with no positions never shows a Sell control.
- A sell of a position the wallet does not own comes back as a readable refusal, not a 500.
- A throttled upstream answers 503 with `THROTTLED_MESSAGE`, never a 400 blaming the caller.
- Unknown request fields are rejected, as the buy route does.
- `npm test`, `npx tsc --noEmit`, `npm run lint` all clean; no `.env` value printed anywhere.
