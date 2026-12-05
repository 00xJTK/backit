---
id: BK-29
title: "A row does not say enough for a stranger to understand the bet"
requirements: [R-FR-5, R-QUAL-3]
state: OPEN
owner: Muse
estimate: 0.3d
blocked_by: []
gate: G3
---

# BK-29 — Say what the market actually asks

## What Temi saw, 2026-12-05

"Look at the market, it still needs more detail for anyone to understand."

A row renders two strings, an event title and a market title. For most markets the second string is a
fragment that means nothing on its own:

- `Chelsea FC vs. Liverpool FC - More Markets` / `Over` — over what line? at what score? settling when?
- `Bitcoin Up or Down - December 5, 9:20AM-9:25AM ET` / `Down` — down from what opening price?
- `What price will Bitcoin hit in 2026?` / `↓ 40,000` — a target, with no price, no volume, no close.

Upstream already carries the missing facts: `rulesPrimary`, `rulesSecondary`, `sportsLine`, `sportsMarketType`,
`openTime`, `closeTime`, `outcomes`, `pricing.volume`. We read none of them.

## Build

1. Every row, both tabs, prints: the full question as a sentence (event + line + outcome), the YES price in
   cents, the money already on the market, and when it closes in the viewer's clock.
2. Sports markets expand the line: "Chelsea v Liverpool, total goals over 2.5" rather than "More Markets / Over".
   Use `sportsLine` and `sportsMarketType` verbatim, never a guess.
3. Strike markets expand the target and the window (BK-25 already owns the formatter, this is the wiring).
4. `/b/predict/<id>` carries `rulesPrimary` and `rulesSecondary` in full, plus the source link.
5. A market whose detail cannot be resolved says so in one line and does not print an invented line or strike.

## Acceptance

- Screenshot of three consecutive rows from three different event types (sports line, 5 minute window, yearly
  strike) where a stranger can state what each bet pays out on without leaving the page.
- `/b/predict/<id>` shows the upstream rules text for the same three ids.
- No row prints a placeholder such as "Untitled market" when the feed had a title.
- Unit test: `Over` + `sportsLine: 2.5` renders the line; a missing `sportsLine` renders the plain title, not "2.5".
