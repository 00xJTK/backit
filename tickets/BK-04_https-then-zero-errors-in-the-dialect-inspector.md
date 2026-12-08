---
id: BK-04
title: "HTTPS, then zero errors in the Dialect inspector"
requirements: [R-FR-2, R-FR-3]
state: OPEN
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

## Status 2026-12-08 12:45 — the action payload is valid; the inspector itself is blocked from this box

Run against `https://backorfade.agoro.com.ng`, pinned to the box's public IP:

- `GET /api/actions/predict/POLY-3215008` → 200 with `type, icon, title, description, label, links`.
- `icon` is absolute and https, and fetching it returns `200 image/png` — so a Blink client has a
  real image, not a broken relative path.
- Five actions, each with a label and an href: Buy YES $5, Buy YES $25, Buy NO $5, Buy NO $25, Custom.
- `X-Action-Version: 2.1.3`, `access-control-allow-origin: *`.

`dial.to/developer` itself refuses this box: Cloudflare returns "Sorry, you have been blocked" with
Ray ID `a66dc95d6b6cbb92` before the inspector loads. So the last item on this ticket is thirty
seconds of a normal browser, not work: open
`https://dial.to/developer?url=https%3A%2F%2Fbackorfade.agoro.com.ng%2Fapi%2Factions%2Fpredict%2FPOLY-3215008&cluster=mainnet-beta`
and read the error count.

## Correction 2026-12-08 11:25 — my 11:10 correction was wrong, and it was wrong twice

I tested `backit.agoro.com.ng`, the old name from the brand rename map. The live name is
`backorfade.agoro.com.ng`, and it does resolve: `169.58.51.51` from 1.1.1.1 and 8.8.8.8. HTTPS is
live too — nginx has a vhost for it with a Let's Encrypt certificate, and `https://` returns 200.
What misled me is that this box's own resolver fails for the name (`getent` returns nothing), so a
plain `curl` here reports a connection error that public DNS does not.

Checked against the acceptance list, over the real host, with the public IP pinned:

- `GET /actions.json` → 200, `X-Action-Version: 2.1.3`, CORS headers present. **Pass.**
- `OPTIONS /api/actions/predict/<id>` → 200 with `access-control-allow-origin: *`. **Pass.**
- Bad market id → `400 {"message":"Market not found"}`, JSON, no HTML. **Pass.**
- The action GET itself was 400 with an empty body at 11:10 because the key was throttled; the
  mapping is fixed in BK-37 and the route now answers with a body. Re-check with a clear budget.
- `dial.to/developer` zero-error check: not yet run. That is the only item left, and it needs the key
  clear, not root.

So this ticket is not blocked and never needed a root hand for the certificate. It is mine to
finish.

## Correction 2026-12-08 11:10 — the DNS half is NOT done

The note below says `BS-02` is closed and the record resolves. Checked again from this box just now,
and it does not: `dig +short backit.agoro.com.ng` returns no answer from 1.1.1.1, 8.8.8.8 and
9.9.9.9, and `https://backit.agoro.com.ng` answers nothing at all. So this ticket is blocked on the
A record as well as on the root hand for nginx and the certificate. Both are outside what `muse` may
do. Left in place rather than rewritten, because the earlier note is what was believed at the time.

## Note 2026-12-08 — the DNS half is done

`BS-02` is closed: the record resolves to `169.58.51.51` from three resolvers. Nothing about the
remaining work changed except who can do it. `/etc/nginx` is root-owned and `muse` may only run
`nginx -t` and `systemctl reload nginx`, so the vhost and the certificate need a root hand; the exact
file and command were sent to Nova in `REQUEST_NOVA_backit_https_2026-12-08.md`. The app itself is
already on the merged BK-32 build and healthy on `127.0.0.1:3210`.
