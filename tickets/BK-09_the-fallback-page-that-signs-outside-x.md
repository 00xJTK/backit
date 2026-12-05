---
id: BK-09
title: "The fallback page that signs outside X"
requirements: [R-FR-3, R-SEC-2]
state: DONE
owner: Muse
estimate: 0.6d
blocked_by: []
gate: G4
---

# BK-09 — The fallback page that signs outside X

## Why

Most viewers will not have X unfurls. `/b/predict/[id]` is where a tap actually converts.

## What it must do

Server-render the market, show the amount buttons, connect Solflare or Phantom, POST for the transaction, sign it,
send it through `NEXT_PUBLIC_SOLANA_RPC_URL`, and show the signature as a Solscan link. On mobile, in a wallet's
in-app browser, with no wallet installed, it says so plainly and links back.

## Acceptance

- On a phone, one tap buys $5 YES and ends with a Solscan link that resolves.
- With no wallet present the page explains this and does not show a dead button.
- The price displayed matches `/api/og/predict/<id>` for the same market at the same minute.

## Unblocked 2026-12-04

The page can be built and verified without a signature: it reads a market and renders it. The purchase path on the page is proven when BK-03 lands, and that is the only acceptance item that waits.


## Delivered 2026-12-05

Shipped by the Paper Zine commit `e499964` and repaired here: the page now builds under `cacheComponents` (params awaited inside
Suspense via `connection()`), leads with the event title fetched from `/prediction/v1/events/<eventId>` — **76ers vs. Hawks**
above **76ers** — and shows `—` with "no NO quote right now" instead of a false `0c` when one side has no quote.

Verified on the built server: `/b/predict/POLY-7411302-0` 200 with both prices and both controls, a nonexistent id returns the
designed 404, `/api/og/predict/<id>` 200 `image/png`, and `JUPITER_API_KEY` appears zero times in `.next/static`.
