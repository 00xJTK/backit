---
id: BK-31
title: "The public link serves a build that no longer exists on disk"
requirements: [R-QUAL-2]
state: DONE
owner: Muse
estimate: 0.05d
blocked_by: []
gate: G5
---

# BK-31 — The page looks unfinished because its stylesheet 500s

## What Temi saw, 2026-12-06

"The web app is not rendering properly." The link is up and the HTML is right; the page arrives with no stylesheet,
default serif type, stacked and unstyled.

## Measured

- `GET /_next/static/chunks/0pq5pbypfov88.css` → **500 Internal Server Error**, on the tunnel and on `127.0.0.1:3210`
  alike. Every JavaScript chunk returns 200.
- `.next` on disk was rebuilt at **2026-12-05 20:42** and contains `3-jpz1z17dxo1.css`. `backit.service` has been
  running since **14:56** the same day. The process is serving HTML that references the pre-20:42 chunk names, and
  those files no longer exist. Next answers 500 for a missing static asset.
- The build on disk is not stale in content: it contains the BK-28/29/30 code (`src_lib_trending_ts_*` chunks,
  "Trending will be back in a minute"). Only the running process is behind.

## Fix

One command, and it needs Temi's approval because it restarts a running service:

```
systemctl --user restart backit.service
```

Then verify: the page's `<link>` href resolves 200, `document.styleSheets.length` is 1, the computed body font is
Plus Jakarta Sans, and `/api/trending` returns `{events: [...]}` rather than the old `{rows: [...]}` shape.

## Why it happened, and the rule that prevents it

A build was run against the live tree while the service kept serving the previous build's HTML. Either the service is
restarted as the last step of every build, or the build output moves to a release directory and the service points at
it — never rebuild `.next` underneath a running process.

## Closed 2026-12-06 19:09 — restarted, styled again

`systemctl --user restart backit.service`, active since 19:09:08. On the public link: one stylesheet, body font Plus
Jakarta Sans, no sideways scroll, the tape rendering rows with close times and market volume. The stylesheet the page
asks for (`3-jpz1z17dxo1.css`) returns 200 on `127.0.0.1:3210`; the one the old process asked for returned 500.
