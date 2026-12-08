---
id: BK-39
title: "Every share preview carries a localhost image address"
requirements: [R-DIST-2, R-QUAL-2]
state: OPEN
owner: Muse
estimate: 0.1d
blocked_by: []
gate: G3
---

# BK-39 — The card is blank in every chat

## Measured 2026-12-08, over the public domain

```
GET https://backorfade.agoro.com.ng/                       og:image = http://localhost:3000/opengraph-image?2eea8a5a…
GET https://backorfade.agoro.com.ng/b/predict/POLY-3215008  og:image = http://localhost:3210/api/og/predict/POLY-3215008
```

The images are good: `/opengraph-image` returns `200 image/png`, 57,855 bytes, and the per-market card
returns `200 image/png`, 60,402 bytes. The address in the tag is this box, so a client fetching the
preview gets nothing. Every link posted to X, Telegram or Discord previews as a bare URL.

Cause: no `metadataBase` in the app, so Next falls back to the local origin. The action endpoint is
unaffected — its `icon` is already absolute and https (`BK-04`).

## Build

Set `metadataBase` once, from `NEXT_PUBLIC_APP_URL` with the request host as the fallback, so the
same build works on the domain and on a tunnel. Do not hardcode the domain in component code.

## Acceptance

- `og:image` on `/`, `/b/predict/<id>` and `/privacy` is absolute and https.
- Fetching each `og:image` value returns `200 image/png`.
- With `NEXT_PUBLIC_APP_URL` unset, the value falls back to the request host rather than localhost.
- A test asserts the resolver never returns a `localhost` or `127.0.0.1` origin.
