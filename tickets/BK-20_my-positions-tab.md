---
id: BK-20
title: "My Positions: a fourth tab, a connected wallet, and every position, and every receipt"
requirements: [R-FR-7, R-FR-1]
state: OPEN
owner: Muse
estimate: 0.4d
blocked_by: [BK-03]
gate: G4
---

# BK-20 — My Positions

A $5 back that leaves no trace reads as money gone. This tab is the answer, and it needs no database and no route.

## Verified today, correcting an earlier claim of mine

`GET /prediction/v1/positions?ownerPubkey=<wallet>` **does work**. My earlier "empty for 8 of 8" was measured against
top leaderboard wallets, most of which had no open positions at that moment. Across 10 recent buyers, one returned a real
open position; with `&status=open` another returned **3**. Fields include `pubkey`, `owner`, `market`, `marketId`,
`marketIdHash`, plus position state. So the live section is real, and it must be filtered to `status=open`.

## Build

1. Fourth tab on `/`: **My Positions**, with a link to it from the wallet popover.
2. Not connected: one line, "Connect a wallet to see your bets", and the connect control.
3. Connected: two sections, same card style as the tape.
   - **Open positions**, from `/positions?ownerPubkey=<wallet>&status=open`, each with event title, market, side, size or
     shares, and a **Manage on Jupiter** external link. No custom sell or claim transaction: that is `BK-10`, parked.
   - **Receipts**, from `localStorage` keyed by wallet pubkey: market title, side, amount, timestamp and the Solscan link
     for the signature. Written by the sign drawer at confirmation, before the indexer catches up.
4. Empty states: no positions but receipts present says "indexing may lag a few seconds" and shows the receipts. Neither
   present says "no bets yet" with a link back to Live.
5. A receipt is only written after a confirmed signature. A rejected or failed signature writes nothing.

## Acceptance

- Buy on a funded wallet, close the drawer, and the receipt appears immediately with a working Solscan link.
- `status=open` positions render with real fields; a wallet with none shows the honest empty line.
- `localStorage` is namespaced per wallet, so switching wallets never shows another wallet's receipts.
- No server storage, no account, no email. Clearing `localStorage` loses only the receipts, never the positions.

## Restored 2026-12-04 with BK-13.

## Status 2026-12-08 12:15 — built, and one acceptance line rides on the signature

Checked the live site rather than the code: the fourth tab exists, activates, and shows "Connect a
wallet to see your bets" with the connect control. `/api/positions?ownerPubkey=…&status=open` is
what the tab reads, receipts are stored per wallet under `backorfade_receipts_v1:<wallet>`, and the
"Manage on Jupiter" link and both empty states are in place. So the four pieces of this ticket are
built.

**One lie found and fixed while checking.** Any non-OK response from `/api/positions` set the list to
empty, and the tab then printed "indexing may lag a few seconds". A throttled key answers 429, so a
person whose bets were fine was told they were being indexed. It now distinguishes busy from failed
from empty (`lib/positions-state.ts`, three tests), and the busy line says nothing is lost.

**Not closed, deliberately.** The acceptance that a receipt appears after a confirmed signature
cannot be proved without a signature. That is BK-03, so this ticket now waits on BK-03 rather than
on BK-21, and closes the moment that trade lands.

## Note 2026-12-05

The fourth tab renders (`My Positions`) from `e499964`, and `/api/positions?ownerPubkey=` returns clean JSON for a connected wallet. NOT closed: it has never shown a real position, because none exists yet.
