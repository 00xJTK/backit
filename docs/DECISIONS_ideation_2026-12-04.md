# Ideation decisions, 4 December 2026 (append-only)

Five ideas came from an outside ideation session, plus a three-tab proposal. Each verdict is recorded with the evidence
that decided it, so a later session cannot quietly re-propose a dead one.

| Idea | Verdict | Evidence |
|---|---|---|
| Cross-venue arb terminal (Polymarket vs Kalshi) | **Rejected** | Kalshi events are reachable, but pairing "the same event" across venues is title matching; one wrong pair advertises an arbitrage that loses money. Not social, and days of work. |
| Portfolio crash shield (wallet-aware hedging) | **Deferred** | Needs a holdings scan and a payoff model; "caps a 15% drawdown" is a claim we cannot verify in the time. A second screen at best. |
| 15-minute BTC turbo on bisonfi | **Rejected** | Every bisonfi market inspected returned `tradable: false`, `pricing: null`, and 0 of 10 live. It demos in a slide and fails on the day. |
| Zero-loss yield betting | **Rejected** | Promises principal safety we cannot guarantee, and needs a lending integration we do not have. It is a liability in a pitch, not a feature. |
| Whale tape / copy-betting | **Adopted, re-plumbed** | The right idea with the wrong plumbing: `/prediction/v1/trades` already returns the global feed, so no Helius indexing was needed. Renamed the conviction tape once the feed's median trade measured $7.95. |
| Three tabs (live, top traders, trending) | **Adopted with one limitation** | `/positions?ownerPubkey=` returned 0 rows for 8 of 8 leaderboard wallets, so "their open bets" cannot be built; the tab shows stats plus a latest visible back when one exists. |
| Fade $5 (take the other side) | **Adopted** | New: it is the one idea in the set that is a product idea rather than a copy of one. Filed as `BK-18`, requirement `R-FR-6`. |

## What the evidence killed that opinion would have kept

- A `$100+` whale filter would have rendered an empty homepage: 0 of 20 recent trades were above $100, median $7.95.
- `limit=50` is silently ignored by `/trades`; a "50-row tape" is a rolling buffer, not a query parameter.
- A "Top PnL" badge rests on a leaderboard figure that reads like $201k on a single prediction. Off the screen until its
  scale is verified.
