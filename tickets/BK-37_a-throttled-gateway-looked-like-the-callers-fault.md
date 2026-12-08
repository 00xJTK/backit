---
id: BK-37
title: "A throttled Jupiter key reaches the buyer as a 400 saying too many requests"
requirements: [R-FR-1, R-QUAL-2]
state: DONE
owner: Muse
estimate: 0.1d
blocked_by: []
gate: G3
---

# BK-37 — Busy is busy, whoever's fault it looks like

## What was seen

Probing the order endpoint from the live site with a real row:
`POST /api/mirror/order` → `400 {"message":"[API Gateway] Too many requests"}`, and the same minute
`GET /api/actions/predict/<id>` → `400` with an **empty body**.

A market read gets a clean `429` when the key is throttled (BK-32 handled that). The order and action
gateways instead answer **400 with a rate-limit body**. Mapped the naive way, a judge who presses
Back while the key is busy is told they made too many requests — wrong, and it reads as the app
failing. The empty-bodied 400 from the action route is worse: a Blink client gets nothing to show.

## Build

`isThrottled(status, message)` in `jupiter-error.ts`: true for 429 and 5xx, and true for any status
whose body says "too many requests". One wording, `THROTTLED_MESSAGE`, so no caller invents its own.
The order route answers **503** for a throttled gateway; the action route answers a 400 **with a
body**, since that is what a Blink client can render.

## Acceptance

- `POST /api/mirror/order` while the key is throttled returns 503 and the sentence "Nothing was
  signed".
- `GET /api/actions/predict/<id>` while throttled returns a JSON body, never an empty one.
- A genuine client error ("Insufficient USDC balance") still comes back as a client error.
- Three tests on the classification, including that a non-throttle 400 stays one.
