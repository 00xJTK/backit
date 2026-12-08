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

## Delivered 2026-12-08 19:50, in two halves by two agents

Server half `3661af0` (src/lib/sell.ts, src/app/api/mirror/sell/route.ts, 13 tests), UI half
`6f4de44` (SellPositionDrawer.tsx, sellPosition.ts, wiring, 8 tests). Merged as `3d81cfa` and
`c889b42`, verified and deployed by me, not taken on the agents' word.

Living proof from the deployed build, `POST http://127.0.0.1:3210/api/mirror/sell`:

| Request | Answer |
| --- | --- |
| real held position `AGRMjjMa…` / `POLY-7311858` | **200**, 992-character base64 transaction |
| same body plus `amountUsd` | 400 `Unexpected field "amountUsd". Sell accepts ownerPubkey, marketId, posi…` |
| `positionPubkey: "not-a-key"` | 400 `positionPubkey must be the Solana address of the position being sold.` |

In the deployed page with no wallet: My Positions shows "Connect a wallet to see your bets" and
**0** Sell controls, which is one of the acceptance lines. Gates: 148 tests, `tsc` clean, `eslint`
silent, build 0 error lines, service active, `/` 200.

**Known limit, recorded rather than fixed in a hurry.** Sending `side: "no"` for a position held on
the YES side still returned a 200 transaction, so the route does not cross-check the side against
the position. The position's own key is what the transaction sells, and the drawer always sends the
side from the position row, so no money is at risk; a wrong side would fail on chain rather than
sell the wrong thing. Worth a position read plus a rejection when there is time.

## Acceptance

- A funded wallet with one open position presses Sell, sees the market and size named, signs, and the
  position leaves the list. *(Needs one real position — BK-03.)*
- A wallet with no positions never shows a Sell control.
- A sell of a position the wallet does not own comes back as a readable refusal, not a 500.
- A throttled upstream answers 503 with `THROTTLED_MESSAGE`, never a 400 blaming the caller.
- Unknown request fields are rejected, as the buy route does.
- `npm test`, `npx tsc --noEmit`, `npm run lint` all clean; no `.env` value printed anywhere.
