/**
 * BK-44. Polymarket publishes some event titles with the level left blank — "Bitcoin above ___ on
 * December 11?" — and puts the real number in each sub-market. Measured on the live feed: four
 * events carry a blank, every one answered by a numeric market title.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { fillTitleBlank } from "../src/lib/labels.ts";

test("BK-44: the blank is filled from the market's own strike", () => {
  assert.equal(
    fillTitleBlank("Bitcoin above ___ on December 11?", "50,000"),
    "Bitcoin above $50,000 on December 11?",
  );
  assert.equal(fillTitleBlank("Bitcoin above __ on December 15", "↑ 52,500"), "Bitcoin above $52,500 on December 15");
});

test("BK-44: a title with no blank is left exactly as published", () => {
  const t = "Fed Decision in December?";
  assert.equal(fillTitleBlank(t, "25 bps increase"), t);
});

test("BK-44: a blank with no numeric market title stays blank rather than inventing a number", () => {
  assert.equal(fillTitleBlank("Will Variational launch a token by ___ ?", "December 31, 2026"), "Will Variational launch a token by ___ ?");
  assert.equal(fillTitleBlank("Bitcoin above ___?", "Yes"), "Bitcoin above ___?");
});
