---
id: BK-44
title: "Polymarket leaves the level blank in some event titles, and we printed the blank"
requirements: [R-FR-5, R-QUAL-2]
state: DONE
owner: Muse
estimate: 0.05d
blocked_by: []
gate: G3
---

# BK-44 — "Bitcoin above ___ on December 11?"

## Seen by the principal at 21:15 on 2026-12-08

A tape row read "Bitcoin above ___ on December 15, target $50,000". The blank is not ours: Jupiter
carries Polymarket event titles verbatim, and four events in the live feed have an unfilled template:

```
POLY-1506984  metadata.title = "Bitcoin above ___ on December 11?"   markets: "40,000", "↑ 45,000", …
POLY-73902    metadata.title = "Will Variational launch a token by ___ ?"  markets: "December 31, 2026"
```

Every one of the blank events has a numeric sub-market title that answers it, which is what the
"target $50,000" half of the row was already saying.

## Build

`fillTitleBlank(eventTitle, marketTitle)` in `labels.ts`: if the title holds two or more underscores
and the market title is a bare strike, substitute `$<strike>`; otherwise leave the title exactly as
published. Applied to the tape row and the positions list. No guessing: a blank with no numeric
market title stays a blank, because inventing a level in a market about money is worse than a visible
gap.

## Acceptance

- "Bitcoin above ___ on December 11?" with market "50,000" renders "Bitcoin above $50,000 on
  December 11?".
- A title with no blank is untouched.
- A blank with a non-numeric market title stays blank (three tests).
