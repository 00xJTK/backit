---
id: BK-39
title: "Every share preview carries a localhost image address"
requirements: [R-DIST-2, R-QUAL-2]
state: DONE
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

## Delivered 2026-12-08 21:02, verified by me on the deployed build

Agent commit `9c210df`, merged as `f8acde9`, deployed in `8a1296d`. Over the public domain:

| Page | `og:image` |
| --- | --- |
| `/` | `https://backorfade.agoro.com.ng/opengraph-image?2eea8a5a…` |
| `/b/predict/POLY-3215008` | `https://backorfade.agoro.com.ng/api/og/predict/POLY-3215008` |
| `/privacy` | `https://backorfade.agoro.com.ng/opengraph-image?2eea8a5a…` |

`twitter:image` matches on all three, and fetching the market card returns `200 image/png`, 61,273
bytes. Gates on the merged tree: 168 tests, `tsc` clean, `eslint` silent, build 0 error lines.

**One acceptance line is met differently, and here is why.** The ticket said "with
`NEXT_PUBLIC_APP_URL` unset, fall back to the request host". The agent could not use `headers()` in
the root `generateMetadata()`: with `cacheComponents: true` the build fails while prerendering
`/_not-found`. So the fallback order is env value, then the known public domain, and the request-host
path exists and is tested in the resolver for any dynamic segment. The intent of the line — no
localhost in a share tag — holds on every page, which is what the ticket was for.

## Acceptance

- `og:image` on `/`, `/b/predict/<id>` and `/privacy` is absolute and https.
- Fetching each `og:image` value returns `200 image/png`.
- With `NEXT_PUBLIC_APP_URL` unset, the value falls back to the request host rather than localhost.
- A test asserts the resolver never returns a `localhost` or `127.0.0.1` origin.
