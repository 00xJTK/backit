---
id: BK-04
title: "HTTPS, then zero errors in the Dialect inspector"
requirements: [R-FR-2, R-FR-3]
state: BLOCKED
owner: Muse
estimate: 0.5d
blocked_by: []
gate: G2
---

# BK-04 — HTTPS, then zero errors in the Dialect inspector

## Why it is a gate

A Blink that fails the inspector is a Blink nobody can run. This is the first thing a judge clicks.

## Blocked on

A DNS record: `backit.agoro.com.ng` → `169.58.51.51`, at Whogohost, which is Temi's to add. Until then the app runs
behind a cloudflared tunnel, which proves everything except a stable domain in the pitch.

## Acceptance

- `curl -s https://<host>/actions.json` returns the rules with `X-Action-Version: 2.1.3`.
- `curl -s -X OPTIONS https://<host>/api/actions/predict/<id>` returns 200 with the CORS headers.
- `dial.to/developer` reports zero CORS and zero schema errors for the action URL, screenshot in `docs/EVIDENCE.md`.
- `curl -s <bad market>` returns 400 JSON, and no HTML error page exists on any action route.

## Note 2026-12-08 — the DNS half is done

`BS-02` is closed: the record resolves to `169.58.51.51` from three resolvers. Nothing about the
remaining work changed except who can do it. `/etc/nginx` is root-owned and `muse` may only run
`nginx -t` and `systemctl reload nginx`, so the vhost and the certificate need a root hand; the exact
file and command were sent to Nova in `REQUEST_NOVA_backit_https_2026-12-08.md`. The app itself is
already on the merged BK-32 build and healthy on `127.0.0.1:3210`.
