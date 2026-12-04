---
id: BK-17
title: "Trending tab: events by volume, markets expanded"
requirements: [R-FR-5, R-FR-3]
state: CUT
owner: Muse
estimate: 0.4d
blocked_by: [BK-13]
gate: G3
---

# BK-17 — Trending

`/events?includeMarkets=true&limit=N` returns markets inline (10 events carried 779 markets). The sort params change
the result set, but sorting is done locally on each event's own volume field.

## Build

1. Events ordered by volume descending, with the event title above each market title.
2. Markets expanded under their event, each with price in cents and Mirror / Fade / Share.
3. Cap the render (say 10 events, 40 markets) so the page stays fast on a phone.
4. This tab is also the fallback when the live tape is quiet, and it says so.

## Acceptance

- Renders at least 5 events and 10 markets from one call, sorted by volume.
- Event title precedes market title in every card, verified in the rendered HTML.
- Degrades to a readable message if the endpoint fails, never a blank tab.

## Cut 2026-12-04

Frontend, cut with BK-13.

Revive by setting the state back to OPEN; nothing here was deleted.
