---
id: BK-08
title: "Studio: market to shareable link in under a minute"
requirements: [R-FR-4, R-FR-3]
state: PARKED
owner: Muse
estimate: 1d
blocked_by: []
gate: G4
---

# BK-08 — Studio: market to shareable link in under a minute

## What it must do

Search events then markets (the API hangs markets off events), pick one, choose an amount, and get three things:
the `dial.to/?action=solana-action:<encoded url>` link, the `/b/predict/<id>` fallback, and a ready-to-post X
template with the link at the end. The live OG card previews before any of them is copied.

## Acceptance

- Typing a search term returns markets from the live API, with empty, loading and error states all visible.
- Changing the selected market changes all three outputs and the preview together.
- The generated dial.to link, pasted in a browser, resolves the action and shows the same odds.
- No wallet is needed to use the Studio.

## Parked 2026-12-04 on Temi's instruction: the tape is the product. Studio returns if there is time after BK-12.
