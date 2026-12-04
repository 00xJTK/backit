---
id: BK-16
title: "Top traders tab: real stats, and their last visible back"
requirements: [R-FR-5]
state: CUT
owner: Muse
estimate: 0.4d
blocked_by: [BK-13]
gate: G3
---

# BK-16 — Top traders

`/positions?ownerPubkey=` returned **0 rows for 8 of 8** leaderboard wallets, so this tab cannot show their open bets.
It shows what is true.

## Build

1. Leaderboard rows ranked by win rate and volume, both shown, plus predictions count and a shortened wallet.
2. `realisedPnlUsd` is never displayed (scale unverified).
3. Where a leaderboard wallet appears in the live buffer, show that back inline with Mirror / Fade / Share.
4. Where it does not, say "no recent back on the tape". Never pair a stranger's market with a trader's name.

## Acceptance

- A wallet present in the buffer renders its back; a wallet absent renders the honest empty line, never a fabricated bet.
- No PnL figure appears anywhere in the rendered HTML.
- The tab renders with the feed empty (upstream failure) by naming the failure, not by showing an empty table.

## Cut 2026-12-04

Frontend, cut with BK-13.

Revive by setting the state back to OPEN; nothing here was deleted.
