# Tape API, measured 2026-12-04 (do not re-litigate; re-measure only if a call fails)

All calls with the server-side key, from this box.

| Call | Result |
|---|---|
| `GET /prediction/v1/trades` | 200, **exactly 20 rows**, newest first |
| `?limit=50`, `?limit=100` | 200, still 20 rows — **ignored** |
| `?offset=20`, `?cursor=1`, `?page=2` | 200, still the same 20 — **no pagination** |
| `?sortBy=amountUsd&sortDirection=desc` | 200, unchanged — **no server sort** |
| `?minAmount=100`, `?startTime=2026-12-01` | 200, unchanged — **no size or time filter** |
| `GET /positions?ownerPubkey=<wallet>` | 200 with `pagination` envelope, **0 rows for 8 of 8 top leaderboard wallets** |
| `?wallet=` / `?owner=` | 400 |
| `GET /leaderboards` | 200: ownerPubkey, winRatePct, totalVolumeUsd, predictionsCount, correctPredictions, wrongPredictions, period. `realizedPnlUsd` present, scale unverified — do not display |
| `GET /events?includeMarkets=true&limit=5` | 200, 5 events, 355 markets inline |
| `GET /events?filter=trending&sortBy=volume&sortDirection=desc` | 200, a different smaller set (10 events, 374 markets); sort locally on the event volume field |

## What this forces

1. More than 20 rows is a **client-side rolling buffer**: poll every 10s, merge by trade id, cap at 60, newest first,
   labelled "the last N backs seen since you opened this".
2. A size filter is applied in the browser, not on the server.
3. "Top traders' open bets" cannot be built: positions come back empty. The tab shows leaderboard stats, and a wallet's
   latest back only when that wallet is in the buffer, with the words "no recent back on the tape" otherwise.
4. Money is micro-USD in both money fields: 860000 = 86c = $0.86; 1207782000 = $1,207.78. Cents = micro / 10,000.

## Feed reality, so nobody promises a whale tape

Last 20 global trades: **0 above $100**, 3 above $25, median **$7.95**, largest **$53.16**.
