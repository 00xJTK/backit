# back.it ticket ledger

**Generated** by `tools/ledger.py` — do not edit by hand.

**Tickets:** 49  
**OPEN:** 11  **PARKED:** 3  **DONE:** 32  **CUT:** 3  
**Requirements:** 14  
**Code base:** `f0e980b`  
**Deadline:** Tuesday 8 December 2026, 16:00 ET

| id | state | est | gate | requirements | blocked_by | title |
|---|---|---|---|---|---|---|
| BK-01 | DONE | 0.1d | G1 | R-FR-1 | Gate 1: prove Jupiter answers from this box | — |
| BK-02 | DONE | 0.3d | G1 | R-FR-1, R-FR-2, R-QUAL-2 | Scaffold, shared CORS, actions.json, prediction GET | — |
| BK-03 | OPEN | 0.5d | G2 | R-FR-1, R-QUAL-3 | One real mainnet prediction trade, signed and linked | — |
| BK-04 | OPEN | 0.5d | G2 | R-FR-2, R-FR-3 | HTTPS, then zero errors in the Dialect inspector | — |
| BK-05 | DONE | 0.5d | G3 | R-FR-4, R-QUAL-1 | OG cards that survive a dead market | — |
| BK-06 | DONE | 0.5d | G3 | R-FR-1, R-QUAL-1 | Perps surface: a real price, and a link that actually trades | — |
| BK-07 | CUT | 0.4d | G3 | R-FR-1 | Perps execution: closed, because Jupiter publishes no order API | — |
| BK-08 | PARKED | 1d | G4 | R-FR-4, R-FR-3 | Studio: market to shareable link in under a minute | — |
| BK-09 | DONE | 0.6d | G4 | R-FR-3, R-SEC-2 | The fallback page that signs outside X | — |
| BK-10 | PARKED | 0.5d | G4 | R-FR-1, R-FR-3 | Positions and one-click claim | BK-03 |
| BK-11 | PARKED | 0.3d | G4 | R-QUAL-3, R-FR-4 | A static strip of real trades, no database | BK-03 |
| BK-12 | OPEN | 0.6d | G5 | R-DIST-1, R-QUAL-3 | Submission pack, by 16:00 ET Tuesday | — |
| BK-13 | DONE | 0.6d | G3 | R-FR-5, R-FR-3, R-QUAL-1 | Tape shell: three tabs, one row, a buffer that holds | — |
| BK-14 | DONE | 0.5d | G3 | R-FR-1, R-FR-5, R-QUAL-1 | Mirror: one tap from a row to a signed position | BK-03 |
| BK-15 | DONE | 0.3d | G4 | R-FR-4, R-FR-3 | Share a row: card plus /b/ link plus the Action behind it | BK-05 |
| BK-16 | DONE | 0.4d | G3 | R-FR-5 | Top traders tab: real stats, and their last visible back | BK-13 |
| BK-17 | DONE | 0.4d | G3 | R-FR-5, R-FR-3 | Trending tab: events by volume, markets expanded | BK-13 |
| BK-18 | DONE | 0.3d | G3 | R-FR-1, R-FR-5 | Fade: take the other side of the row in one tap | BK-14 |
| BK-19 | OPEN | 0.4d | G5 | R-DIST-2, R-FR-5 | The ninety-second demo, captured rather than described | BK-03 |
| BK-20 | OPEN | 0.4d | G4 | R-FR-7, R-FR-1 | My Positions: a fourth tab, a connected wallet, and every position, and every receipt | BK-03 |
| BK-21 | OPEN | 0.4d | G3 | R-FR-1, R-FR-7 | Wallet connect and the sign drawer, on the real page and not a harness | BK-03 |
| BK-22 | DONE | 0.2d | G5 | R-QUAL-3, R-DIST-1 | Page hygiene: privacy, terms, 404, error, robots, manifest | — |
| BK-23 | CUT | 0.4d | G3 | R-FR-5, R-QUAL-3 | Paper Zine theme: tokens, texture, ink mascot | BK-13 |
| BK-24 | DONE | 0.3d | G3 | R-FR-5, R-QUAL-1 | Market truth: filter on close time, not on a stale status | — |
| BK-25 | DONE | 0.3d | G3 | R-FR-5, R-QUAL-3 | Say when the bet was taken, and when the market closes, in the viewer's clock | — |
| BK-26 | DONE | 0.2d | G3 | R-FR-5 | A strike is a target: label it, never float it | — |
| BK-27 | DONE | 0.1d | G3 | R-QUAL-1 | Delete the trending module nothing imports | — |
| BK-28 | DONE | 0.2d | G3 | R-FR-5, R-QUAL-1 | The live tape shows fills from markets that are already closed | — |
| BK-29 | DONE | 0.3d | G3 | R-FR-5, R-QUAL-3 | A row does not say enough for a stranger to understand the bet | — |
| BK-30 | DONE | 0.3d | G3 | R-FR-5, R-QUAL-1 | Trending shows one board and prices of 0.1c and 100c | — |
| BK-31 | DONE | 0.05d | G5 | R-QUAL-2 | The public link serves a build that no longer exists on disk | — |
| BK-32 | DONE | 0.2d | G4 | R-FR-3 | A shared market link says MARKET CLOSED when Jupiter is only rate limited | — |
| BK-33 | DONE | 0.1d | G3 | R-FR-5, R-DIST-1 | The tape buys the same facts six times a minute and runs out of budget mid-poll | — |
| BK-34 | DONE | 0.1d | G3 | R-FR-5, R-DIST-1 | A visitor who lands on a short poll stares at bare rows for ten seconds | — |
| BK-35 | DONE | 0.5d | G3 | R-FR-5, R-DIST-1 | A restart still starts cold, and the rows it cannot buy stay bare for the tab's life | — |
| BK-36 | DONE | 0.5d | G3 | R-FR-5, R-QUAL-1, R-DIST-1 | Trending ranks the wrong column, traders ranks size instead of skill, and the tape stops at twenty | — |
| BK-37 | DONE | 0.1d | G3 | R-FR-1, R-QUAL-2 | A throttled Jupiter key reaches the buyer as a 400 saying too many requests | — |
| BK-38 | OPEN | 0.3d | G3 | R-FR-2, R-FR-5 | A position you can leave: sell what you hold from My Positions | — |
| BK-39 | DONE | 0.1d | G3 | R-DIST-2, R-QUAL-2 | Every share preview carries a localhost image address | — |
| BK-40 | OPEN | 0.1d | G3 | R-QUAL-2 | A market that does not exist answers 200 | — |
| BK-41 | OPEN | 0.25d | G4 | R-FR-5, R-DIST-2 | The shared market page offers a connect prompt and no trade | BK-38 |
| BK-42 | OPEN | 0.1d | G3 | R-QUAL-2 | The market page sat on a loading line once, making no requests | — |
| BK-43 | OPEN | 0.15d | G3 | R-QUAL-2 | A 404 that Next will actually send, from the proxy, before the shell streams | — |
| BK-44 | DONE | 0.05d | G3 | R-FR-5, R-QUAL-2 | Polymarket leaves the level blank in some event titles, and we printed the blank | — |
| BK-45 | DONE | 0.05d | G3 | R-FR-1, R-QUAL-3 | The tape's Back button sent the amount under a key Jupiter does not read | — |
| BK-46 | DONE | 0.15d | G3 | R-FR-1, R-QUAL-3 | The tape's fifty-row window served nothing, because three layers dropped closed rows | — |
| BS-01 | DONE | - | - | — | A funded Solflare wallet (Temi) — received 2026-12-04 | — |
| BS-02 | DONE | - | - | — | DNS record backorfade.agoro.com.ng (Temi) | — |
| BS-03 | CUT | - | - | — | Coworker bot token for the hackathon bot (Temi) | — |

## The two rules

1. Nothing is shown as executed without a signature on Solana.
2. Native X unfurling is upside, never a promise.
