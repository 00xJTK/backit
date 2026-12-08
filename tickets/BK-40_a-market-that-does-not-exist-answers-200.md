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

## Measured 2026-12-08 21:00 — still 200, and now we know exactly why

The fix landed (`7be3269`, merged `8a1296d`): the missing-market path calls `notFound()` and a real
`not-found.tsx` renders the same copy with a way back. Deployed, and the status is still **200**:

```
GET /b/predict/NOTREAL -> 200
```

Cause, from Next 16's own bundled docs (`app/api-reference/file-conventions/loading.md`): this route
is Partially Prerendered, and with cache components the shell is sent first, so the status is fixed
at 200 before any request-time check runs. `notFound()` called from `generateMetadata` behaves the
same, and removing the Suspense boundary fails the build. The documented fix is a check in
`src/proxy.ts` before streaming, which is a new file outside the agent's grant. Filed as BK-43.

## Acceptance

- `GET /b/predict/NOTREAL` → **404**, and still shows the market-unavailable copy with a way back.
- A genuinely throttled upstream still answers 200 with the "Jupiter is busy, retrying" line, because
  busy is not missing.
