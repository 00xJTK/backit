/**
 * BK-20. A failed positions read used to be rendered as "indexing may lag a few seconds", which on
 * a throttled key tells someone their bets vanished. These are the three states it can be in.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  POSITIONS_BUSY_COPY,
  POSITIONS_FAILED_COPY,
  positionsNote,
  positionsProblemFor,
} from "../src/lib/positions-state.ts";

test("BK-20: a good read has no problem to report", () => {
  assert.equal(positionsProblemFor(200), null);
  assert.equal(positionsNote(null), null);
});

test("BK-20: a throttled key is busy, not an empty wallet", () => {
  assert.equal(positionsProblemFor(429), "busy");
  assert.equal(positionsProblemFor(503), "busy");
  assert.match(positionsNote("busy") ?? "", /busy/i);
  assert.match(POSITIONS_BUSY_COPY, /Nothing is lost/);
});

test("BK-20: any other failure is named as a failure, and never as indexing", () => {
  assert.equal(positionsProblemFor(400), "failed");
  assert.equal(positionsProblemFor(502), "busy", "a gateway failure is a busy upstream");
  assert.equal(positionsProblemFor(500), "busy");
  assert.equal(positionsProblemFor(null), "failed", "a thrown fetch never reached the server");
  assert.match(POSITIONS_FAILED_COPY, /Nothing is lost/);
  assert.doesNotMatch(POSITIONS_FAILED_COPY, /indexing/i);
});
