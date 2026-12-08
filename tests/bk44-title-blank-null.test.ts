/**
 * A tape row can arrive without a market title. Passing that into the blank filler threw during
 * render and blanked the whole page, so the null cases are pinned here rather than trusted.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { fillTitleBlank } from "../src/lib/labels.ts";

test("BK-44: a row with no market title must not throw", () => {
  assert.equal(fillTitleBlank("Bitcoin above ___ on December 11?", undefined), "Bitcoin above ___ on December 11?");
  assert.equal(fillTitleBlank("Bitcoin above ___ on December 11?", null), "Bitcoin above ___ on December 11?");
  assert.equal(fillTitleBlank(undefined, "50,000"), "");
  assert.equal(fillTitleBlank(null, null), "");
});
