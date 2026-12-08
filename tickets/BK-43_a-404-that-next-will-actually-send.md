---
id: BK-43
title: "A 404 that Next will actually send, from the proxy, before the shell streams"
requirements: [R-QUAL-2]
state: OPEN
owner: Muse
estimate: 0.15d
blocked_by: []
gate: G3
---

# BK-43 — The status code has to be decided before streaming starts

## Why this exists

BK-40 made a missing market render the right page and call `notFound()`, and the response is still
`200`. Measured on the deployed build at 21:00 on 2026-12-08:

```
GET /b/predict/NOTREAL -> 200     (page correctly says "Jupiter has no market with this id")
```

The route is Partially Prerendered. Next 16's bundled documentation
(`app/api-reference/file-conventions/loading.md`, "Status codes") says the shell starts the response
with a 200 and a request-time check inside the page runs after the shell is sent, so the status
cannot change. `notFound()` from `generateMetadata` behaves the same way, and deleting the Suspense
boundary fails the build.

## Build

A check in `src/proxy.ts`, which runs before streaming: if the path is `/b/predict/<id>` and the
market read says `missing`, answer 404 directly (or rewrite to the not-found route). Reuse the
existing `readMarket` result kinds so "busy" and "failed" never become 404 — busy is not missing, and
that distinction is the whole point of BK-32.

## Acceptance

- `GET /b/predict/NOTREAL` → 404 from the proxy, with the same copy and a way back.
- A throttled upstream still answers 200 with the busy line (test with the key throttled or a stub).
- A live market is unaffected: 200, and no extra upstream request per page view (the proxy read must
  use the cache, not a fresh fetch).
