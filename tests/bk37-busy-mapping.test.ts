/**
 * BK-37. The order and action gateways report "busy" differently from the market reads: a 400
 * whose body says "Too many requests". Mapped naively, that reaches a judge as a client error
 * saying they made too many requests, which is both wrong and reads as our bug.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { isBusyStatus, isThrottled, THROTTLED_MESSAGE } from "../src/lib/jupiter-error.ts";

test("BK-37: the gateway's 400 with a rate-limit body is busy, not a client error", () => {
  assert.equal(isThrottled(400, "[API Gateway] Too many requests"), true);
  assert.equal(isThrottled(400, "TOO MANY REQUESTS"), true);
  assert.equal(isThrottled(400, "Insufficient USDC balance"), false, "a real client error stays a client error");
  assert.equal(isThrottled(400, null), false);
  assert.equal(isThrottled(400, undefined), false);
});

test("BK-37: a clean 429 or 5xx is busy whatever the body says", () => {
  assert.equal(isThrottled(429), true);
  assert.equal(isThrottled(503, ""), true);
  assert.equal(isBusyStatus(429), true);
  assert.equal(isBusyStatus(400), false);
});

test("BK-37: the wording tells the caller nothing was signed", () => {
  assert.match(THROTTLED_MESSAGE, /Nothing was signed/);
  assert.match(THROTTLED_MESSAGE, /try again/i);
});
