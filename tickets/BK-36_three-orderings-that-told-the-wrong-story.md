---
id: BK-36
title: "Trending ranks the wrong column, traders ranks size instead of skill, and the tape stops at twenty"
requirements: [R-FR-5, R-QUAL-1, R-DIST-1]
state: DONE
owner: Muse
estimate: 0.5d
blocked_by: []
gate: G3
---

# BK-36 — Three orderings that were telling the wrong story

## 1. Trending ranked lifetime volume

The request asked for `sortBy=volume`, so "trending" meant "the biggest books of all time":
Bitcoin in 2026, the French election, Satoshi moving coins, every day, unchanged.

Measured 2026-12-08: the endpoint **ignores `sortBy` entirely**. `sortBy=volume` and
`sortBy=volume24hr` returned byte-identical lists. The parameter was never doing anything.

What the payload does carry is `volume24hr` per event, which the app threw away. Sorting on it
locally gives today's busiest first: Fed Decision in December ($8.1M today) above Bitcoin 2026
($1.6M today), where lifetime volume puts Bitcoin first ($115M vs $123M). The candidate window also
rises from 10 events to 50, because ten is too small a pond to find today's busiest in.

## 2. Traders ranked volume, and profit is not profit

Ranked by lifetime volume, the tab's number one was a wallet with **one** settled bet.

The obvious fix, rank by `realizedPnlUsd`, is a trap, and this is why the field was never parsed
before. Of the hundred rows: **none is negative**, and three wallets with a zero win rate carry a
positive figure, including one that got all nine of its bets wrong and still reads "+$12,705". It is
a gross amount, not a signed result. Ranking "most profitable" with it would crown the biggest
losers.

So the ranking is the win rate the feed also reports, over a sample that means something:
**at least 20 settled bets**, then sample size, then volume. 68% over 414 bets now beats 100% over
one. Below the floor, a wallet is dropped rather than ranked; if nothing clears the floor the
unfiltered list is ranked, so a quiet week does not blank the tab.

## 3. The tape could not exceed twenty rows

`/prediction/v1/trades` returns exactly twenty fills and **ignores every paging parameter**.
Measured 2026-12-08: `limit`, `offset`, `cursor`, `page`, `skip`, `before`, `after` and
`sortDirection` all returned the same twenty rows.

So a longer tape is built from what the process has seen: each read is merged into a rolling window
(cap 60, newest first, one row per trade id), and the routes serve 50 of it. A first visitor after a
restart still begins at twenty and reaches fifty within a couple of polls, which is this endpoint's
honest ceiling. The window needs no extra requests, so it costs nothing against the key's budget.

## Acceptance

- Seven tests: today's volume beats lifetime volume, an idle event falls back to lifetime, a one-bet
  wallet does not outrank a long record, equal win rates break on sample size, a quiet leaderboard
  still fills, the window dedupes and orders, the window caps and drops the oldest.
- Live: Trending's first row changes from a lifetime giant to today's busiest; Traders' rank one has
  a real sample behind it; the tape passes twenty rows.
- Suite, typecheck, lint and build clean.

## Found while building

The test suite was leaving a store file in `/tmp` that hydrated into the next run and hid the cache
miss `BK-24` asserts on. The test store path is now per-process, so a run cannot inherit another's
facts.

**The one that got past the tests.** The first deploy ranked traders correctly in
`leaderboard.ts` and changed nothing on the site: the route and the page call `getTopTraders` in
`lib/feed.ts`, which fetched the leaderboard itself and returned upstream's order. Rank one was
still the one-bet wallet. The unit test proved the rule and could not prove the route used it; the
live check caught it in one request. `feed.ts` now delegates, and the second copy is deleted.

## Delivered 2026-12-08

Deployed 10:57 CET (`da900af`). Gates: 121 tests pass, `tsc` clean, `eslint` silent, build exit 0.

Live, from the running service:

- Trending, first four: **Fed Decision in December? $8,181,471 today** / Bitcoin 2026 $1,636,504 /
  French Presidential $1,185,808 / Elon tweets $1,012,315. Before the change, lifetime volume put
  Bitcoin first and the tab barely moved day to day.
- Traders, first four: **92.9% over 280 bets**, 77.2% over 618, 73.3% over 30, 72.0% over 25. Before
  the change, rank one was a wallet with one bet and a 100% win rate.
**Decision, Temi 2026-12-08:** the tape stays live-only. Closed fills are not shown greyed at the
bottom. A shorter list of bets you can still act on beats a longer list of history. The tape count
therefore reflects live markets, not the window size, and that is the intended state.

- Tape window: 20 → 21 → 22 rows across two and a half minutes, which is the merge working. The tape
  itself showed 8 rows because only 8 of those 22 fills were on markets still open; the rest are
  dropped by design (BK-28). **Two new fills in two and a half minutes** is how quiet the feed was,
  so "fifty rows" is now a ceiling the feed has to reach, not a limit the code imposes.
