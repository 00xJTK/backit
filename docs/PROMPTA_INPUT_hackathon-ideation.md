# Context for a fresh hackathon ideation session

## The event
- Solana "Perps and Prediction Markets" hackathon. Main track $100,000.
- Deadline: Tuesday 8 December 2026, 16:00 ET. It is Friday 4 December, evening. About three working days:
  Saturday, Sunday, Monday, with Tuesday morning for submission.
- 147 submissions already registered.
- Judges: operators from Phoenix (market structure and order books), Solflare (consumer wallet), and World.
- Their stated test: "Could this be a real product that people will actually use?" They want one narrow wedge done excellently,
  not a broad app done adequately.
- The demo must work live, on mainnet, in about ninety seconds, from a judge's own machine or phone.

## What is already built and verified live (not claims, tested today)
- Jupiter Prediction API works from the server with a key: market discovery, live pricing, and order construction.
  A real order built for a real market: `POST /prediction/v1/orders` returned a 1,140-character base64 transaction
  for 11 contracts at about 45c, plus `orderPubkey` and `contracts`.
- A global trade feed exists: `GET /prediction/v1/trades` with no market id returns the last 20 backs across every market,
  each with eventTitle, marketTitle, eventImageUrl, side, action, priceUsd, amountUsd, ownerPubkey, timestamp.
  Money fields are micro-USD: 860000 is 86c and $0.86; 1207782000 is $1,207.78.
- Reality of that feed: last 20 trades, 0 above $100, 3 above $25, median $7.95, largest $53.16.
- `GET /prediction/v1/leaderboards` returns winRatePct, totalVolumeUsd, predictionsCount, realizedPnlUsd per wallet,
  plus all-time / weekly / monthly summaries. The PnL figure looks implausible at the top of the table and is unverified.
- Providers reachable: polymarket, kalshi, bisonfi. bisonfi carries "Bitcoin Up/Down (5m)" and "(15m)" events, but every
  market inspected returned `tradable: false` and `pricing: null`, with 0 of 10 live. Cross-venue events exist for Kalshi.
- Jupiter Perps has no REST order API. It is an on-chain Anchor program; docs are WIP. Any perps trade must be a quote
  plus a deep link to Jupiter's own screen, never a fake transaction.
- Wallet: a Solflare account holding 5.12 USDC and 0.026 SOL on mainnet. Enough for one $5 trade, no retakes.
- Server: Next 16 app deployed behind HTTPS on our own box, RPC via Helius, no database, no user accounts, no login.

## What is already working in the app
- A 1200x630 social card route that never 500s, including for a dead market.
- A perps Action route with real mark prices and an honest refusal instead of a fake trade.
- A shared row contract with one micro-USD conversion and a ten-second cached feed reader.
- A mirror route that builds a Jupiter order for the signing wallet, validated $5 to $250.
- A share control that copies an absolute per-market link and previews the card.

## What we tried and cut
- A Telegram bot loop (card in chat, mini app, buy) was cut: the token, the WebView wallet, and the 1.5 days were not
  affordable against the deadline.
- Registering with Dialect for native X unfurls was demoted: `dial.to` returned 403, `dialect.to` returned 503, and
  `docs.dialect.to` did not resolve.
- A "whale tape" framing was cut when the data showed a median trade of $7.95, so the word whale overpromised.
- A zero-loss yield product was rejected: it promises principal safety we cannot guarantee.

## The current direction, which the principal is not convinced by
A live "conviction tape": the homepage shows the last real backs across all prediction markets with wallet, size, side and
price, and every row has Mirror $5 / Mirror $25 which ends in one wallet signature. The thesis behind it is social: a
person says "I am not talking about it, I am backing it", and others can see the money and copy it.

The principal's own doubt: this may still not be enough of a product, and it may not be distinct from copying a
Polymarket link into a group chat.
