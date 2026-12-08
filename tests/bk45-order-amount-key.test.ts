/**
 * BK-45. The tape's Back button built a Jupiter order with `depositMicro`, a key Jupiter does not
 * read, so every tap answered 400 "Please enter an amount" and the wallet prompt never opened. The
 * market page path used `depositAmount` and worked, which is how the difference was found.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { buildOrderPayload } from "../src/lib/mirror.ts";

test("BK-45: an order names the amount the way Jupiter reads it", () => {
  const payload = buildOrderPayload({ marketId: "POLY-1", side: "yes", variant: "back", isYes: true, amountUsd: 5, account: "Ghe74U54qzzLmD3DLjM8s9CWYWzs663woWxQoNwKGd82" });
  assert.equal(payload.depositAmount, "5000000");
  assert.equal("depositMicro" in payload, false, "the key Jupiter ignores must not be sent");
  assert.equal("amountUsd" in payload, false);
});
