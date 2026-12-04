---
id: BK-13
title: "The Live Conviction Tape: one screen, real backs, mirror in a tap"
requirements: [R-FR-5, R-FR-3, R-QUAL-1]
state: OPEN
owner: Muse
estimate: 1.0d
blocked_by: []
gate: G3
---

# BK-13 — The Live Conviction Tape

Decision 2026-12-04 (Temi): the wedge is one screen. **Cut Telegram and the headline matcher.** Telegram becomes a
distribution idea, not a build. No bot token needed (BS-03 closed).

## What it is

The homepage IS the product: the last backs across every Jupiter prediction market, with real wallets, real sizes and
real prices, and one tap to mirror. A judge opening the site with no wallet and no account sees money moving in three
seconds.

## Verified before this ticket was written

- `GET /prediction/v1/trades` with **no market id** returns the global feed, 20 rows, no key needed.
- Each row carries `eventTitle`, `marketTitle`, `eventImageUrl`, `side`, `action`, `priceUsd`, `amountUsd`,
  `ownerPubkey`, `timestamp`, so no second API call is needed to render a legible row.
- `GET /prediction/v1/leaderboards` returns `winRatePct`, `totalVolumeUsd`, `predictionsCount`, `realizedPnlUsd` per
  wallet, plus all-time/weekly/monthly summaries.
- **One base unit, not two.** `priceUsd` and `amountUsd` are both micro-USD: `860000` = 86c = $0.86, and
  `1207782000` = $1,207.78. Cents are micro ÷ 10,000; dollars are micro ÷ 1,000,000. The trap is dividing twice, not
  mixing fields.
- Reality of the feed: last 20 trades had **0 above $100**, 3 above $25, median **$7.95**, max **$53.16**.

## Requirements

1. Homepage renders at least 15 rows from the global feed with **no wallet connected**.
2. Each row: event title first, then market/outcome, side, price in cents, size in dollars, and a relative time.
3. Filter toggle **All / $25+**, defaulting to All. When the filtered set is empty, say so honestly ("No backs over $25
   in the last N minutes") and keep the all-sizes count visible. Never a blank screen.
4. Refreshes every 10s, with "Updated HH:MM:SS" on screen and no layout shift when rows arrive.
5. **Server-side cache of 10s** so N visitors cost one upstream call, not N. The key is 10 RPS and the page must not be
   able to exhaust it.
6. Units go through one shared helper with a test: `860000 → 86c / $0.86`, `1207782000 → $1,207.78`, and a test that a
   value cannot be divided twice.
7. Leaderboard badges use **win rate and volume only**. Realised PnL stays off the screen until its scale is verified;
   the top row currently reads like $201k on one prediction, which is not credible.
8. "Mirror ($5 / $25)" wording, with "1 tap + wallet signature" stated plainly.
9. 320px to 1440px, no horizontal scroll, four UI states present.

## Does not include

Telegram, headline matching, copy of a wallet's whole position, PnL claims.
