---
id: BK-40
title: "A market that does not exist answers 200"
requirements: [R-QUAL-2]
state: OPEN
owner: Muse
estimate: 0.1d
blocked_by: []
gate: G3
---

# BK-40 — A polite dead end, with the wrong status code

## Measured 2026-12-08

```
GET /b/predict/NOTREAL       -> 200, 25,000 bytes, "Market unavailable — Jupiter has no market with this id."
GET /nope-not-a-page         -> 404, 15,238 bytes
```

The page handles the case well for a human. The status code tells a crawler, a link preview, or a
judge's tooling that the page exists, and it will be indexed as a real market.

## Build

Call `notFound()` when the market read returns "not found", so the app's own 404 renders with a 404
status. Keep the current copy, which is better than a generic 404.

## Acceptance

- `GET /b/predict/NOTREAL` → **404**, and still shows the market-unavailable copy with a way back.
- A genuinely throttled upstream still answers 200 with the "Jupiter is busy, retrying" line, because
  busy is not missing.
