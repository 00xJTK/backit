/**
 * BK-41. The market page's trade controls, proved without a wallet or a network.
 *
 * The quiet failures worth a test:
 * 1. The body buys the side the page did not display. `back` must be YES, `fade` must be NO,
 *    and the `isYes` flag must agree — the order route rejects a disagreement, so a wrong flag
 *    would turn every tap on this page into a 400.
 * 2. A long-shot market at 0c is offered as "no quote", never as free.
 * 3. A busy Jupiter reads as the caller's mistake instead of "nothing was sent".
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildMarketOrderRequest,
  fillSummary,
  ORDER_BUSY_MESSAGE,
  ORDER_FAILED_MESSAGE,
  orderFillCents,
  orderRefusalMessage,
  parseStake,
  quoteCentsFor,
  quoteLabel,
  resolveIsYes,
  tradeActionLabel,
  tradeSideForVariant,
} from "../src/components/marketTrade.ts";

test("BK-41: the order body carries exactly the six fields /api/mirror/order accepts", () => {
  const body = buildMarketOrderRequest("POLY-3215008", "back", 5, "AGRMjjMaOwnerWallet");

  assert.deepEqual(Object.keys(body).sort(), ["account", "amountUsd", "isYes", "marketId", "side", "variant"]);
  assert.equal(body.marketId, "POLY-3215008");
  assert.equal(body.side, "yes");
  assert.equal(body.amountUsd, 5);
  assert.equal(body.account, "AGRMjjMaOwnerWallet");
});

test("BK-41: back buys YES and fade buys NO, and the flag agrees with the side", () => {
  assert.equal(tradeSideForVariant("back"), "yes");
  assert.equal(tradeSideForVariant("fade"), "no");
  assert.equal(resolveIsYes("back"), true);
  assert.equal(resolveIsYes("fade"), false);

  const back = buildMarketOrderRequest("POLY-1", "back", 25, "wallet");
  const fade = buildMarketOrderRequest("POLY-1", "fade", 25, "wallet");
  assert.equal(back.isYes, true);
  assert.equal(fade.isYes, false);
  // The page's market side is YES for both: the variant is what changes the side bought.
  assert.equal(back.side, fade.side);
});

test("BK-41: the labels say which side each control buys", () => {
  assert.equal(tradeActionLabel("back"), "Back YES");
  assert.equal(tradeActionLabel("fade"), "Fade NO");
});

test("BK-41: each control quotes its own side of the market", () => {
  assert.equal(quoteCentsFor("back", 98, 2), 98);
  assert.equal(quoteCentsFor("fade", 98, 2), 2);
  // A 0c side has no quote; it is not a free trade and must not render as "0c".
  assert.equal(quoteCentsFor("fade", 100, 0), null);
  assert.equal(quoteCentsFor("back", 0, 100), null);
  assert.equal(quoteLabel(null), "no quote");
  assert.equal(quoteLabel(98), "98c");
});

test("BK-41: the stake must be a whole number inside the server's bounds", () => {
  assert.deepEqual(parseStake("5"), { ok: true, value: 5 });
  assert.deepEqual(parseStake("25"), { ok: true, value: 25 });
  assert.deepEqual(parseStake("250"), { ok: true, value: 250 });
  assert.deepEqual(parseStake(" 12 "), { ok: true, value: 12 });

  for (const bad of ["", "abc", "4", "251", "-5"]) {
    const result = parseStake(bad);
    assert.equal(result.ok, false, `${bad} must be refused`);
    if (!result.ok) assert.match(result.message, /\$5 and \$250/);
  }
});

test("BK-41: the price shown before signing is derived from the endpoint's own contracts", () => {
  // $5 buys 5.102 contracts: 500 / 5.102 = 98.0c — the same number the page displayed.
  assert.equal(orderFillCents(5, "5.102"), 98);
  assert.equal(orderFillCents(25, "25.510"), 98);
  // No contracts is not a price of 0c; say nothing rather than invent one.
  assert.equal(orderFillCents(5, "0"), null);
  assert.equal(orderFillCents(5, ""), null);
  assert.equal(orderFillCents(5, "abc"), null);
});

test("BK-41: the drawer's pre-signature line names the size and the endpoint's price", () => {
  assert.equal(fillSummary(5, "5.102"), "5.10 contracts at 98c");
  assert.equal(fillSummary(5, "0"), "your order");
});

test("BK-41: a successful reply is not a refusal", () => {
  assert.equal(orderRefusalMessage(200, null), null);
  assert.equal(orderRefusalMessage(201, "ignored"), null);
});

test("BK-41: a busy Jupiter says nothing was sent, whatever status carried it", () => {
  assert.equal(orderRefusalMessage(503, "[API Gateway] Too many requests"), ORDER_BUSY_MESSAGE);
  assert.equal(orderRefusalMessage(400, "Jupiter is busy right now."), ORDER_BUSY_MESSAGE);
  assert.equal(orderRefusalMessage(429, null), ORDER_BUSY_MESSAGE);
  assert.match(ORDER_BUSY_MESSAGE, /nothing was sent/i);
});

test("BK-41: a refusal from the server is shown in the server's own words", () => {
  const said = "This wallet does not hold the USDC Jupiter needs.";
  assert.equal(orderRefusalMessage(400, said), said);
  assert.equal(orderRefusalMessage(502, "   "), ORDER_FAILED_MESSAGE);
  assert.equal(orderRefusalMessage(400, null), ORDER_FAILED_MESSAGE);
});
