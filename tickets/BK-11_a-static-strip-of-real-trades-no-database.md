---
id: BK-11
title: "A static strip of real trades, no database"
requirements: [R-QUAL-3, R-FR-4]
state: PARKED
owner: Muse
estimate: 0.3d
blocked_by: [BK-03]
gate: G4
---

# BK-11 — A static strip of real trades, no database

## Decision

The PRD's "Recent Blinks Tape" is cut. It contradicted the stateless rule. Instead, on Day 4, the homepage carries
three to five hardcoded Solscan links to trades we actually made. Judges see proof, not a promise, and we ship no
store.

## Acceptance

- Every link in the strip resolves to a confirmed mainnet transaction we signed.
- The strip reads from a committed data file, not from an API call.
- If only two trades land by Day 4, the strip shows two.

## Parked 2026-12-04: superseded. The live tape from /trades does this job without a hardcoded strip.
