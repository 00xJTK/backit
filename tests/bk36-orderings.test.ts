/**
 * BK-36. Three orderings were wrong or too small, and each is proved here without a network.
 *
 * 1. Trending sorted on lifetime volume, so the tab showed the biggest books ever rather than
 *    today's action. The endpoint ignores `sortBy` (measured: `volume` and `volume24hr` return
 *    byte-identical lists), so the sort has to happen on `volume24hr` in our own code.
 * 2. Traders sorted on volume, so rank one was a wallet with a single bet.
 * 3. The tape could only ever be twenty rows, because the feed ignores every paging parameter.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { rankTraders, TRADER_MIN_PREDICTIONS } from "../src/lib/leaderboard.ts";
import { mergeTradeHistory, TAPE_HISTORY_CAP } from "../src/lib/tape.ts";
import type { TradeRow } from "../src/lib/tape.ts";
import { buildTrendingEvents, type TrendingRawEvent } from "../src/lib/trending.ts";

const NOW = Date.parse("2026-12-08T10:00:00Z");
const OPEN_CLOSE = Math.floor(Date.parse("2026-12-20T00:00:00Z") / 1000);

function event(id: string, title: string, lifetimeMicro: number, todayMicro: number): TrendingRawEvent {
  return {
    eventId: id,
    metadata: { title },
    volumeUsd: lifetimeMicro,
    volume24hr: todayMicro,
    markets: [
      {
        marketId: `${id}-M1`,
        title: "Yes",
        status: "open",
        closeTime: OPEN_CLOSE,
        pricing: { buyYesPriceUsd: 500_000, buyNoPriceUsd: 500_000, volume: 1_000_000 },
      },
    ],
  };
}

test("BK-36: trending ranks today's volume above lifetime volume", () => {
  const events = buildTrendingEvents(
    [
      // The biggest book of all time having a quiet day.
      event("BIG-EVER", "What price will Bitcoin hit in 2026?", 115_000_000_000_000, 1_600_000_000_000),
      // A smaller book that is where the money is right now.
      event("HOT-TODAY", "Fed Decision in December?", 123_000_000_000_000, 8_100_000_000_000),
    ],
    new Map(),
    NOW,
  );
  assert.deepEqual(
    events.map((entry) => entry.eventId),
    ["HOT-TODAY", "BIG-EVER"],
    "the busiest today comes first, whatever its lifetime total",
  );
  assert.equal(events[0].todayMicro, 8_100_000_000_000);
});

test("BK-36: an event that has traded nothing today falls back to lifetime volume", () => {
  const events = buildTrendingEvents(
    [
      event("QUIET-SMALL", "Quiet small book", 1_000_000_000, 0),
      event("QUIET-BIG", "Quiet big book", 900_000_000_000, 0),
    ],
    new Map(),
    NOW,
  );
  assert.deepEqual(events.map((entry) => entry.eventId), ["QUIET-BIG", "QUIET-SMALL"]);
});

function trader(wallet: string, winRatePct: number, predictions: number, volumeMicro: number) {
  return { ownerPubkey: wallet, winRatePct, predictions, correct: 0, volumeMicro };
}

test("BK-36: one lucky bet does not outrank a long record", () => {
  const lucky = trader("LuckyWallet11111111111111111111111111111111", 100, 1, 313_927_064_940);
  const consistent = trader("ConsistentWallet111111111111111111111111111111", 68.12, 414, 61_201_650_000);
  const ranked = rankTraders([lucky, consistent]);
  assert.equal(ranked[0].ownerPubkey, consistent.ownerPubkey);
  assert.equal(
    ranked.some((row) => row.ownerPubkey === lucky.ownerPubkey),
    false,
    "a wallet under the sample floor is dropped, not ranked",
  );
  assert.equal(ranked.length, 1);
});

test("BK-36: equal win rates are separated by sample size, then volume", () => {
  const small = trader("Small111111111111111111111111111111111111111", 70, 40, 900_000_000_000);
  const large = trader("Large111111111111111111111111111111111111111", 70, 400, 100_000_000_000);
  assert.deepEqual(
    rankTraders([small, large]).map((row) => row.ownerPubkey),
    [large.ownerPubkey, small.ownerPubkey],
  );
  assert.equal(TRADER_MIN_PREDICTIONS, 20);
});

test("BK-36: a quiet leaderboard still fills the tab rather than going blank", () => {
  const thin = [
    trader("A111111111111111111111111111111111111111111", 100, 1, 500_000_000),
    trader("B111111111111111111111111111111111111111111", 50, 2, 400_000_000),
  ];
  assert.deepEqual(
    rankTraders(thin).map((row) => row.ownerPubkey),
    [thin[0].ownerPubkey, thin[1].ownerPubkey],
    "with nothing above the floor, the unfiltered list is ranked instead",
  );
});

function trade(id: string, iso: string, amountUsd = 5_000_000): TradeRow {
  return {
    id,
    ownerPubkey: "Ghe74U54qzzLmD3DLjM8s9CWYWzs663woWxQoNwKGd82",
    marketId: "POLY-701502",
    eventTitle: "What price will Bitcoin hit in 2026?",
    marketTitle: "↓ 45,000",
    eventImageUrl: null,
    side: "yes",
    action: "buy",
    amountUsd,
    priceUsd: 450_000,
    timestamp: iso,
  };
}

test("BK-36: the tape window keeps what it has seen, newest first, without duplicates", () => {
  const seen = [trade("order-1", "2026-12-08T09:00:00.000Z"), trade("order-2", "2026-12-08T09:00:10.000Z")];
  const next = [trade("order-3", "2026-12-08T09:00:20.000Z"), trade("order-2", "2026-12-08T09:00:10.000Z")];
  const merged = mergeTradeHistory(seen, next);
  assert.deepEqual(
    merged.map((row) => row.id),
    ["order-3", "order-2", "order-1"],
    "new rows land on top, an overlapping row is not doubled, and the older row is kept",
  );
});

test("BK-36: the window is capped, and it drops the oldest row first", () => {
  const rows: TradeRow[] = [];
  for (let index = 0; index < TAPE_HISTORY_CAP + 10; index += 1) {
    rows.push(trade(`order-${index}`, new Date(Date.UTC(2026, 11, 8, 9, 0, index)).toISOString()));
  }
  const merged = mergeTradeHistory([], rows);
  assert.equal(merged.length, TAPE_HISTORY_CAP);
  assert.equal(merged[0].id, `order-${TAPE_HISTORY_CAP + 9}`, "the newest row is first");
  assert.equal(merged.at(-1)?.id, "order-10", "the ten oldest rows are the ones dropped");
});
