# Submission copy — Back or Fade

Deadline: **Tuesday 8 December 2026, 16:00 ET (22:00 CET)**. Ticket BK-12.

Paste-ready. Everything below is written to be true of the build on `master` at `07604cd`; nothing
here claims a signature we do not have. One field is left open on purpose and marked **PENDING**.

---

## Portal fields

**Name:** Back or Fade

**Tagline:** Watch live Solana prediction bets. Back them or fade them in one tap.

**Short description** (131 characters):

> Watch real Solana prediction bets land in a live tape. Back the trade you are looking at, or fade
> it, in one tap and one signature.

Shorter variant, 116 characters, if the field is tight:

> A live tape of real Solana prediction bets. Back the one you are watching, or fade it, in one tap
> and one signature.

**Repo:** https://github.com/00xJTK/backit

**Live:** https://backorfade.agoro.com.ng

**Video:** PENDING (BK-19)

**Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, `@solana/wallet-adapter`,
`@solana/actions`, `@vercel/og`, Node's built-in test runner.

---

## Full description (paste this into the long field)

Back or Fade is a live tape of real trades on Jupiter Prediction markets, and a one-tap way to join
or oppose them.

Most prediction apps open with a search box and an empty screen. This one opens with what people are
doing right now: a strip of real fills, each row naming the market, the side taken, the price in
cents, the amount, and when that market closes. Each open row has three controls: Back $5 repeats
that trade, Fade $5 takes the other side, and Share copies a link to the market. The stake is yours
to set, five dollars to two hundred and fifty. Either way you get a transaction you sign yourself;
the app never holds a key and never sends anything on your behalf.

A fill whose market has closed stays in the strip, marked and with its buttons disabled, so the tape
shows history as well as the live pulse. It keeps up to fifty rows, and on a quiet night it may show
fewer, because Jupiter returns twenty fills per read and closed markets age out of that window.

The row is the entry point, not the end of it. Tapping one opens the market: the close time, the
resolution rules exactly as Jupiter publishes them, the volume, the outcomes, and a link to the same
market on jup.ag. That page carries the same Back and Fade controls with the same stake choice, so a
visitor arriving on a shared link can trade without going back to the tape.

That page is also a Solana Action, with a generated share card. Shares unfurl as plain links in X
until Dialect approves the Blink, which is not ours to grant.

Four tabs: Live Tape; Trending 24h, ranked by today's volume rather than lifetime; Top Traders,
ranked by win rate over at least twenty settled bets, because Jupiter's profit field is never
negative and ranking on it would crown the biggest losers; and My Positions, which reads a connected
wallet's open positions from Jupiter, can sell one in full, and lists the receipts this browser
stored for that wallet.

Under that, one API key at ten requests per ten seconds. Market facts are cached for fifteen minutes,
kept on disk so a restart does not start cold, warmed once at boot, and asked for again after two and
a half seconds when a poll comes back short.

What works: the tape, market pages with their rules and close times, trending, traders, positions,
and Back or Fade building a real transaction for you to sign. It is also testable without you: the
whole suite runs on `npm test`, 148 tests, no network and no browser.

What does not, and we would rather say so than let a judge find it: X does not unfurl Blink shares
without an approval from Dialect that is not ours to grant, so shares are plain links for now. Perps
are price-only, because pushing a perps order needs an order API Jupiter does not publish; that
ticket was closed rather than faked. Sports lines appear only on sports markets, since crypto
Up/Down windows carry none.

**Real trade signature:** 3giBiSaYCcnP87xNext2zzje5jc4jLqrAVLvbAKCbQ6yjAEnGJ945N7WuBFohFs6LJFvaFXZFAjrWWuaJ4MTDFpj

Wallet `CtHUits91ef7sxXgNKv8sfHtu3mcdigsjNi1ocbYBPuU`, 2026-12-08 20:56:22 UTC, slot 479134498, no error: 5.00 USDC out for 4.9945 contracts
of the market's token, with a successful instruction to the prediction program. The same wallet holds
7.49 YES contracts on `POLY-7664624-0` ("Up") at a cost of $4.87, which the prediction API reports.
https://solscan.io/tx/3giBiSaYCcnP87xNext2zzje5jc4jLqrAVLvbAKCbQ6yjAEnGJ945N7WuBFohFs6LJFvaFXZFAjrWWuaJ4MTDFpj

---

## Long write-up (for the repo, a post, or the judge notes)

Six hundred words on what was built and what was learned, written to be read without the app open.

The thesis is narrow on purpose. Prediction markets are a browsing problem before they are a trading
problem: nobody wants to search for a market, they want to see one that other people are already
arguing about. So the app inverts the usual order. The tape of real fills comes first, and everything
else, market detail, share cards, Actions, is reachable from a row.

Two constraints shaped the build. The first is that a row is only useful if a stranger can understand
it, which means the close time and the resolution rules have to be on the row, not three clicks away.
The second is a hard rate limit: ten requests per ten seconds per key. The first version ignored the
second and the tape was half bare. The fix was not a second key, which would have hidden the bug and
added a bill, and was not a slower poll, which still overspends and only makes the tape feel dead. The
fix was to stop paying for the same facts repeatedly: eighteen markets, unchanged from poll to poll,
fifteen-minute cache, on disk, warmed at boot, with one quick re-ask when a poll comes back short.

The same discipline shows up in smaller places. A shared market link used to say MARKET CLOSED when
Jupiter was only rate limiting, so a 429 is now named as a busy upstream. A row used to disappear the
moment a market closed, so the tape now filters on close time rather than on a status field that goes
stale. The test suite grew with every one of those: 148 tests, all offline, no network and no browser.

Where this goes next is written down rather than implied. Real signature capture in the demo, and X
unfurling once Dialect approves; the persistent domain and the disk-warmed cache are already done. The tickets in `tickets/` carry the ones
that were cut, with the reason, because a project that only records what it shipped is not telling
you very much.
