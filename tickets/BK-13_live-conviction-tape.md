---
id: BK-13
title: "Tape shell: three tabs, one row, a buffer that holds"
requirements: [R-FR-5, R-FR-3, R-QUAL-1]
state: DONE
owner: Muse
estimate: 0.6d
blocked_by: []
gate: G3
---

# BK-13 — Tape shell

Decision 2026-12-04 (Temi): one screen, **three tabs**, every row carries Mirror / Fade / Share.
Telegram and the headline matcher stay cut. API limits per `docs/EVIDENCE_tape_api_2026-12-04.md`.

## Build

1. Homepage with three tabs: **Live** (default), **Top traders** (`BK-16`), **Trending** (`BK-17`).
2. One `TapeRow` component used by all three tabs. No tab gets its own row markup.
3. Rolling buffer: poll `/trades` every 10s, merge by trade id, cap 60, newest first. Label honestly:
   "N of the last M backs, updated HH:MM:SS, refreshed every 10s".
4. Filter All / $25+, applied client-side, with an empty state that names how many rows the buffer holds.
5. Row: event title above market title, side, price in cents, size in dollars, short wallet, relative time.
6. Mirror $5 / Mirror $25 from `BK-14`, Fade $5 from `BK-18`, Share from `BK-15`.
7. Server-side cache 10s for the feed read, so N visitors cost one upstream call.

## Acceptance

- First paint shows at least 20 rows with no wallet and no key, and no empty state while the feed has rows.
- Buffer test: dedupe by id, cap at 60, newest first. Filter test: $25+ excludes a $7.95 row and keeps a $53.16 row.
- 320px to 1440px, no horizontal scroll. Four UI states per tab.
- No route-segment `export const dynamic` (`cacheComponents: true` makes it a build error).

## Restored 2026-12-04: the screens are built here; only the design direction comes from Gemini.

## Merged 2026-12-04

Merged into master (`910b31f` plus merge) and verified on a running production build: 310,852 bytes of HTML, 61 rows rendered across the three tabs, zero `export const dynamic` (the two grep hits are comments), typecheck 0, lint 0, build 0, 37 tests. At 320px the agent measured no horizontal scroll.
