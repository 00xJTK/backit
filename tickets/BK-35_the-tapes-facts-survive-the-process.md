---
id: BK-35
title: "A restart still starts cold, and the rows it cannot buy stay bare for the tab's life"
requirements: [R-FR-5, R-DIST-1]
state: OPEN
owner: Muse
estimate: 0.5d
blocked_by: []
gate: G3
---

# BK-35 — The tape's facts survive the process

## What BK-33 and BK-34 left open

BK-33 stopped the tape re-buying facts it already had, and BK-34 stopped a short poll from
sitting on screen for ten seconds. Both work inside one process. A restart still empties the
cache, and the first poll of the new process can only buy what its three-second budget allows:
measured 2026-12-08 on the live site, 20 rows and 18 unresolved on the first poll after a restart.

That first poll matters more than it looks. A trade that arrives in it and scrolls out of the
20-row feed before a later poll resolves it can never be repaired: the browser buffer keeps a row
by trade id, and nothing asks about that market again. Observed: a tab open across the 09:24
restart held 11 bare rows out of 25 for the rest of its life.

## Build

1. `src/lib/market-store.ts` — the resolved facts written to `.cache/market-facts.json`.
   - **Same freshness rule, not a longer one.** Entries carry the timestamp they were read at, and
     `freshFacts` still refuses anything older than `MARKET_META_TTL_MS` (15 minutes). Persistence
     makes a restart cheaper; it never serves data staler than the window already accepted.
   - **Atomic.** Write a temp file, then rename. A crash mid-write cannot leave half a store.
   - **Bounded.** 2000 entries, newest first, pruned on load as well as on write.
   - **Cheap.** Writes are coalesced over 5 seconds, so a poll that resolves eighteen markets is
     one write, not eighteen. Flushed on SIGTERM, SIGINT and beforeExit.
   - **Never fatal.** A missing, corrupt or unreadable file reads as an empty store.
2. `rememberFacts()` in `markets.ts` — one path that both caches and persists, used by per-id
   lookups and by bulk hits, so what is saved is exactly what the process knows.
3. `src/lib/warm.ts` + `src/instrumentation.ts` — one background pass at boot that reads the feed
   and resolves its markets before the first visitor arrives. Not awaited: a throttled upstream
   must never delay the site opening. It covers the first boot and a store that has aged out.

## Acceptance

- Unit tests: round trip, TTL honoured across a restart, corrupt and missing files, the size cap,
  and a forced save leaving no temp file.
- Live: the store file appears after the first polls, and **the first poll after a second restart
  comes back resolved**, which is the thing this ticket exists to fix.
- Suite, typecheck, lint and build clean.

## Out of scope

Nothing on the browser side changes: a row still keeps its trade id, and a tab that was open
across a restart still cannot repair rows that left the feed. It no longer needs to, because the
new process starts with the facts already known.
