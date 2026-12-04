---
id: BK-15
title: "Share a row: card plus /b/ link plus the Action behind it"
requirements: [R-FR-4, R-FR-3]
state: DONE
owner: Muse
estimate: 0.3d
blocked_by: [BK-05]
gate: G4
---

# BK-15 — Share

Keeps the social angle without making it a crutch: each row has one Share control that copies `/b/<marketId>` and opens
the card, so a back can leave the tape and land in a chat.

## Requirements

1. Share copies an absolute link to `/b/<marketId>` and offers the 1200x630 card from BK-05 as the image.
2. The `/b/` page for that market renders the same side, price and size the row showed, or says the price moved.
3. The Action route behind the link returns 200 with an absolute icon when fetched with the link's own headers.
4. No share action posts anything on the user's behalf, and no social permission is requested.

## Merged 2026-12-04

Merged into master at `bfe4433` and verified on a running production build: `/dev/share` returns 200 with three share controls, and `/api/og/predict/POLY-701502` returns `image/png`.
