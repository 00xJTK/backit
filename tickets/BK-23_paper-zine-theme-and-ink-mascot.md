---
id: BK-23
title: "Paper Zine theme: tokens, texture, ink mascot"
requirements: [R-FR-5, R-QUAL-3]
state: CUT
owner: Muse
estimate: 0.4d
blocked_by: [BK-13]
gate: G3
---

# BK-23 — Paper Zine

The design direction is Paper Zine: ink on paper, a wordmark, and an ink mascot. This ticket exists so the restyle has an
owner, a token file and an acceptance line instead of being applied freehand to five screens.

## Build

1. `src/app/theme.css` (or equivalent) with the Paper Zine tokens: paper ground, ink text, one accent, one warning, one
   success, spacing and type scale. No hardcoded hex in components after this ticket.
2. Texture: one repeatable paper grain, CSS only, no image dependency over 20KB.
3. Wordmark **Back or Fade** with the ink mascot as an inline SVG, used in the header and on the 1200x630 card.
4. Apply to the tape rows, tabs, drawer, share sheet and the `/b/` page. Contrast stays at 4.5:1 or better on every pair,
   including the accent on paper.
5. The card route re-renders with the new palette and the tagline.

## Acceptance

- Every colour in components comes from a token; a grep for raw hex in `src/components` returns only the token file.
- Contrast measured on the four main pairs, all 4.5:1 or better.
- The card at 1200x630 shows wordmark, tagline, event title above market title, YES/NO cents and volume.
- Paper grain degrades to flat paper with `prefers-reduced-data` or when the texture fails to load.

## Cut 2026-12-04

Design direction is Gemini's (Paper Zine). Cut so the theme is not applied twice, in two different ways.

Revive by setting the state back to OPEN; nothing here was deleted.
