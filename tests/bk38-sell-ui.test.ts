/**
 * BK-38. The UI half of "a position you can leave", proved without a wallet or a network.
 *
 * Three things can go wrong quietly here, and each has a test:
 * 1. The sell body names the wrong key. The position's own pubkey is what Jupiter sells — a market
 *    id in that field would sell nothing, or the wrong thing.
 * 2. A busy upstream reads as the caller's mistake. It must say nothing was sold.
 * 3. The Sell control is announced as "Sell", with no market and no size, so a screen-reader user
 *    cannot tell two rows apart.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildSellRequest,
  SELL_BUSY_MESSAGE,
  SELL_FAILED_MESSAGE,
  sellButtonLabel,
  sellMarketName,
  sellRefusalMessage,
} from "../src/components/sellPosition.ts";
import type { OpenPosition } from "../src/lib/feed.ts";

function position(overrides: Partial<OpenPosition> = {}): OpenPosition {
  return {
    id: "FGJt8PSrxeW2positionPubkey",
    marketId: "POLY-7311858",
    eventTitle: "Will the Fed cut in December?",
    marketTitle: "Fed cuts rates at the December meeting",
    side: "yes",
    sharesText: "158.03 shares",
    valueText: "$79.02",
    ...overrides,
  };
}

test("BK-38: the sell body carries exactly the four contract fields", () => {
  const body = buildSellRequest(position(), "AGRMjjMaOwnerWallet");

  assert.deepEqual(Object.keys(body).sort(), ["marketId", "ownerPubkey", "positionPubkey", "side"]);
  assert.equal(body.ownerPubkey, "AGRMjjMaOwnerWallet");
  assert.equal(body.marketId, "POLY-7311858");
  // The position pubkey selects what is sold; `id` is that key.
  assert.equal(body.positionPubkey, "FGJt8PSrxeW2positionPubkey");
  assert.equal(body.side, "yes");
});

test("BK-38: a NO position is sold as no, whole, with no quantity field", () => {
  const body = buildSellRequest(position({ side: "no" }), "AGRMjjMaOwnerWallet");

  assert.equal(body.side, "no");
  // Omitting `contracts` is what sells the whole position; a stray amount would be a part sell.
  assert.equal("contracts" in body, false);
  assert.equal("amountUsd" in body, false);
});

test("BK-38: a successful reply is not a refusal", () => {
  assert.equal(sellRefusalMessage(200, null), null);
  assert.equal(sellRefusalMessage(204, "ignored"), null);
});

test("BK-38: a refusal from the server is shown in the server's own words", () => {
  const said = "That position belongs to a different wallet.";
  assert.equal(sellRefusalMessage(400, said), said);
  assert.equal(sellRefusalMessage(403, "Sell quantity exceeds available contracts"), "Sell quantity exceeds available contracts");
});

test("BK-38: a busy Jupiter says nothing was sold, whatever status carried it", () => {
  // BK-37's shape: the gateway answers 400 with a rate-limit body, the route re-labels it 503.
  assert.equal(sellRefusalMessage(503, "[API Gateway] Too many requests"), SELL_BUSY_MESSAGE);
  assert.equal(sellRefusalMessage(400, "Jupiter is busy right now."), SELL_BUSY_MESSAGE);
  assert.equal(sellRefusalMessage(429, null), SELL_BUSY_MESSAGE);
  assert.match(SELL_BUSY_MESSAGE, /nothing was sold/i);
  assert.doesNotMatch(SELL_BUSY_MESSAGE, /slippage|liquidity/i);
});

test("BK-38: a refusal with no message still says nothing was sold", () => {
  assert.equal(sellRefusalMessage(400, null), SELL_FAILED_MESSAGE);
  assert.equal(sellRefusalMessage(502, "   "), SELL_FAILED_MESSAGE);
  assert.match(SELL_FAILED_MESSAGE, /nothing was sold/i);
});

test("BK-38: the Sell button names the market, the side and the size", () => {
  const label = sellButtonLabel(position());

  assert.match(label, /Fed cuts rates at the December meeting/);
  assert.match(label, /158\.03 shares/);
  assert.match(label, /YES/);
  assert.match(sellButtonLabel(position({ side: "no" })), /NO/);
});

test("BK-38: the label falls back to the event when a market has no title of its own", () => {
  const untitled = position({ marketTitle: "" });
  assert.equal(sellMarketName(untitled), "Will the Fed cut in December?");
  assert.match(sellButtonLabel(untitled), /Will the Fed cut in December\?/);
  assert.equal(sellMarketName(position({ marketTitle: " ", eventTitle: " " })), "this market");
});
