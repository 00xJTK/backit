---
id: BK-22
title: "Page hygiene: privacy, terms, 404, error, robots, manifest"
requirements: [R-QUAL-3, R-DIST-1]
state: DONE
owner: Muse
estimate: 0.2d
blocked_by: []
gate: G5
---

# BK-22 — The pages a judge clicks when they stop trusting you

Cheap, and their absence is what makes a working product look unfinished.

## Build

1. `/privacy` and `/terms`: plain, short, and true. No accounts, no database, local receipts stay in the browser, positions
   read on chain, no analytics unless stated.
2. `not-found.tsx` and `error.tsx`: a bad market id or a failed fetch shows a designed screen with a way back, never a white
   page.
3. `robots.txt`: index everything public, disallow `/dev/*` and `/api/*`.
4. `manifest.webmanifest` plus an app icon and favicon, so the site can be added to a phone home screen.
5. One default share image so a link posted anywhere has a card.

## Acceptance

- `/privacy` and `/terms` render, are linked from the footer, and contain no claim we cannot keep.
- A nonexistent market id returns a designed 404, not a stack trace and not a blank.
- `robots.txt` blocks `/dev/` and `/api/`; the manifest validates in a browser's application panel.

## Note 2026-12-05

Verified 2026-12-05: `/privacy`, `/terms`, `/manifest.webmanifest`, `/robots.txt` all return 200 on the built server, and a nonexistent route returns the designed 404 page rather than a blank.
