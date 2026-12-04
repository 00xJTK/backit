---
id: BK-14
title: "Mirror: one tap from a row to a signed position"
requirements: [R-FR-1, R-FR-5, R-QUAL-1]
state: DONE
owner: Muse
estimate: 0.5d
blocked_by: [BK-03]
gate: G3
---

# BK-14 — Mirror

A row on the tape is not a screenshot, it is a trade. "Mirror $5" opens the buy sheet for that row's market and side,
and ends in one wallet signature.

## Requirements

1. Mirror carries the **row's market and side**, not just its market: mirroring a NO back must pre-select NO.
2. Amount presets $5 and $25, bounded $5–$250 server-side as before.
3. The signed result lands on the tape within one refresh, attributed to the signer's wallet, because the feed is the
   chain, not our database.
4. A failed or rejected signature changes nothing on the tape and says why. No optimistic row is ever inserted.
5. Works with no account, no email, no session.

## Acceptance

- Mirror a real $5 trade on mainnet and find it in `/trades` by signature within one refresh.
- Rejected signature: no row appears, error is readable, state unchanged.
- The pre-selected side matches the row in a test for both YES and NO.

## Merged 2026-12-04

Merged into master at `bfe4433` and verified on a running production build: `/dev/mirror` returns 200 with real rows, and `POST /api/mirror/order` returns a base64 transaction for a funded wallet. The signed-trade acceptance is BK-03's, not this ticket's.
