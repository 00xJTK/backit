# Back or Fade

**Proof it works on mainnet:** https://solscan.io/tx/3giBiSaYCcnP87xNext2zzje5jc4jLqrAVLvbAKCbQ6yjAEnGJ945N7WuBFohFs6LJFvaFXZFAjrWWuaJ4MTDFpj — signed 2026-12-08 20:56:22 UTC, slot
479134498, no error, 5.00 USDC for 4.9945 contracts through the prediction program. The signing wallet
holds 7.49 YES contracts on `POLY-7664624-0` ("Up") at a cost of $4.87.

A watch-and-act app for Jupiter Prediction markets. It shows what real traders are doing on Solana
right now, and lets you take the same side, or the other side, in one tap and one wallet signature.

Live demo: <https://wrote-represents-spencer-principle.trycloudflare.com> (a temporary tunnel in front
of this build; if it is down, three commands below bring it up locally).

## What it does

- **The tape.** A live strip of real prediction trades read from Jupiter's prediction API: who backed
  what, at what price, for how much, in which market, and when that market closes.
- **Back or fade.** Every row has two buttons. Back repeats the trade you are looking at; fade takes
  the opposite side. Both build a transaction you sign yourself. The app never holds a key.
- **A market you can explain.** Each row opens `/b/predict/<id>`: close time, the resolution rules as
  Jupiter publishes them, volume, outcomes, and a link to the same market on jup.ag.
- **Share as an Action.** `/b/predict/<id>` is also a Solana Action, so the same link carries a share
  card and can be signed from a Blink client without this app open.
- **Trending and traders.** Events ranked by volume with their markets expanded, and the wallets whose
  fills appear on the tape.
- **Positions.** What a wallet currently holds, read from chain.

## Run it

Node 20 or newer, and a Jupiter API key from `api.jup.ag`. The free tier is enough.

```bash
cp .env.example .env.local     # then fill in the values below
npm install
npm run dev
```

Open <http://localhost:3000>.

| Variable | What it is |
| --- | --- |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | Mainnet RPC endpoint. Any provider works. |
| `NEXT_PUBLIC_APP_URL` | Public origin, used for share cards and Action metadata. |
| `JUPITER_API_KEY` | Server-side only. Reads go through this app's own routes, never from the browser. |
| `BACKIT_MARKET_STORE` | Optional. Where resolved market facts are cached. Default `.cache/market-facts.json`. |

```bash
npm test                      # 114 tests on node --test, no network, no browser
npm run lint
npm run build && npm start
```

## Endpoints

| Route | Purpose |
| --- | --- |
| `GET /api/tape` | Recent prediction trades with each market's detail attached. |
| `GET /api/trending` | Events by volume, markets expanded. |
| `GET /api/traders` | The wallets behind the recent tape. |
| `GET /api/positions` | Positions for a wallet. |
| `POST /api/mirror/order` | Builds the unsigned transaction for a Back or Fade. Nothing is sent on your behalf. |
| `GET /actions.json` | Solana Actions map. |
| `GET,POST /api/actions/predict/[marketId]` | The Action behind a market link. |
| `GET,POST /api/actions/perp/[symbol]` | The Action behind a perps card. |

## What works, and what does not

A demo that hides its edges is not worth reading.

- **Works:** the tape, market pages, trending, traders, positions, and Back or Fade building a real
  transaction you sign. Every market page was checked against live Jupiter data.
- **X unfurling is not enabled.** The share card renders, but making X unfurl a Blink from a post
  needs approval from Dialect, which is not ours to grant. Until that lands, shares work as plain
  links and on clients that already read Actions.
- **Perps are price-only.** Pushing a perps order needs an order API Jupiter does not publish, so the
  perps card shows a live price and links to jup.ag to trade. That ticket was closed rather than
  faked: `tickets/BK-07_perps-execution-closed-because-jupiter-publishes-no-order-api.md`.
- **Sports lines appear only on sports markets.** Crypto Up/Down windows carry no line, so that field
  is empty there by design.

## The rate limit, in one paragraph

Jupiter's prediction API allows 10 requests per 10 seconds per key. The tape asks about the same
markets repeatedly, so this app caches each market's facts for fifteen minutes, keeps that cache on
disk so a restart does not start cold, warms it once at boot, and asks again after 2.5 seconds when a
poll comes back with rows it could not fill. That is what keeps the first screen full on one free key
with no extra bill. The measurements live in `EVIDENCE.md` and in `tickets/BK-33`, `BK-34`, `BK-35`.

## Where the thinking is

- `EVIDENCE.md` — numbers measured on the live app, not intentions.
- `tickets/` — one file per piece of work, including the ones that were cut and why.
- `docs/REQUIREMENTS.md` — what this project promised itself, and what it refused to ship without.
- `docs/BRAND.md` — the paper-zine look and the rules it follows.

## Stack

Next.js 16 (App Router), React 19, Tailwind 4. Signing through `@solana/wallet-adapter`, Blink metadata
through `@solana/actions`, share cards through `@vercel/og`. Tests use Node's built-in runner, so the
suite runs without a browser and without network.
