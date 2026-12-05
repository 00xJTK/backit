import assert from "node:assert/strict";
import { test } from "node:test";

import { JupiterError } from "../src/lib/jupiter.ts";
import {
  TRENDING_MAX_PRICE_MICRO,
  TRENDING_MARKETS_CAP,
  TRENDING_MARKETS_PER_EVENT,
  TRENDING_MIN_PRICE_MICRO,
  buildTrendingEvents,
  buildTrendingTab,
  toTrendingRows,
  trendingFailureReason,
  type TrendingRawEvent,
} from "../src/lib/trending.ts";

/**
 * BK-30. The fixture is the measured 2026-12-05 shape: one 58-market nominee board that used to
 * fill the whole tab, plus nine ordinary events that never appeared. Prices are micro-USD, the
 * same unit upstream sends, and include the 100c and 0.1c rows the ticket was filed about.
 *
 * Every clock is injected, so this runs offline and gives the same answer on any day.
 */
const NOW = Date.parse("2026-12-05T16:00:00Z");
const OPEN_CLOSE = Math.floor(Date.parse("2026-12-20T00:00:00Z") / 1000);
const PAST_CLOSE = Math.floor(Date.parse("2026-12-01T00:00:00Z") / 1000);

const BIG_EVENT_VOLUME = 9_000_000_000;

/** 58 markets: 20 settled at 100c, 19 dust at 0.1c, 18 offers, and one closed offer. */
function bigBoard(): TrendingRawEvent {
  const markets: NonNullable<TrendingRawEvent["markets"]> = [];
  for (let index = 0; index < 20; index += 1) {
    markets.push({
      marketId: `BIG-SETTLED-${index}`,
      title: `Settled favourite ${index}`,
      status: "open",
      closeTime: OPEN_CLOSE,
      pricing: { buyYesPriceUsd: 1_000_000, buyNoPriceUsd: 0, volume: 50_000_000 - index },
    });
  }
  for (let index = 0; index < 19; index += 1) {
    markets.push({
      marketId: `BIG-DUST-${index}`,
      title: `Long shot ${index}`,
      status: "open",
      closeTime: OPEN_CLOSE,
      pricing: { buyYesPriceUsd: 1_000, buyNoPriceUsd: 999_000, volume: 40_000_000 - index },
    });
  }
  for (let index = 0; index < 18; index += 1) {
    markets.push({
      marketId: `BIG-OFFER-${String(index + 1).padStart(2, "0")}`,
      title: `Candidate ${index + 1}`,
      status: "open",
      closeTime: OPEN_CLOSE,
      pricing: {
        buyYesPriceUsd: 210_000 - index * 10_000,
        buyNoPriceUsd: 790_000 + index * 10_000,
        volume: 9_000_000 - index * 100_000,
      },
    });
  }
  markets.push({
    marketId: "BIG-CLOSED-1",
    title: "Already decided",
    status: "open",
    closeTime: PAST_CLOSE,
    pricing: { buyYesPriceUsd: 400_000, buyNoPriceUsd: 600_000, volume: 99_000_000 },
  });
  return {
    eventId: "EVT-NOMINEE-2028",
    metadata: { title: "Democratic Presidential Nominee 2028", imageUrl: "https://example.test/nominee.png" },
    volumeUsd: BIG_EVENT_VOLUME,
    markets,
  };
}

const NORMAL_EVENTS = [
  "Brazil vs. Argentina",
  "What price will Bitcoin hit in 2026?",
  "Ethereum above $5k by June?",
  "Best Picture 2027",
  "UK general election next?",
  "Lakers vs. Celtics",
  "Will GPT-6 ship in 2026?",
  "Will it rain in Lagos on Sunday?",
  "Grammy Album of the Year",
];

/** Nine events, five offers each, volumes below the big board so the board sorts first. */
function normalEvents(): TrendingRawEvent[] {
  return NORMAL_EVENTS.map((title, eventIndex) => ({
    eventId: `EVT-NORMAL-${eventIndex + 1}`,
    metadata: { title, imageUrl: null },
    volumeUsd: 500_000_000 - eventIndex * 10_000_000,
    markets: Array.from({ length: 5 }, (_, marketIndex) => ({
      marketId: `N${eventIndex + 1}-M${marketIndex + 1}`,
      title: `${title} outcome ${marketIndex + 1}`,
      status: "open",
      closeTime: OPEN_CLOSE,
      pricing: {
        buyYesPriceUsd: 300_000 + marketIndex * 20_000,
        buyNoPriceUsd: 700_000 - marketIndex * 20_000,
        volume: 2_000_000 - marketIndex * 100_000 - eventIndex,
      },
    })),
  }));
}

function fixture(): TrendingRawEvent[] {
  return [bigBoard(), ...normalEvents()];
}

test("BK-30: the 58-market board contributes 4 markets, not 20", () => {
  const events = buildTrendingEvents(fixture(), new Map(), NOW);
  assert.equal(events[0]?.eventId, "EVT-NOMINEE-2028");
  assert.equal(events[0]?.markets.length, TRENDING_MARKETS_PER_EVENT);
  assert.deepEqual(
    events[0]?.markets.map((market) => market.marketId),
    ["BIG-OFFER-01", "BIG-OFFER-02", "BIG-OFFER-03", "BIG-OFFER-04"],
    "the four highest-volume offers on the board, in volume order",
  );
});

test("BK-30: at least five distinct events, none contributing more than four markets", () => {
  const events = buildTrendingEvents(fixture(), new Map(), NOW);
  assert.equal(events.length, 10, "ten events fit the cap");
  assert.ok(events.length >= 5);
  for (const event of events) {
    assert.ok(event.markets.length <= TRENDING_MARKETS_PER_EVENT, `${event.eventId} over the per-event cap`);
  }
  const total = events.reduce((sum, event) => sum + event.markets.length, 0);
  assert.equal(total, TRENDING_MARKETS_CAP);
  assert.ok(
    events.some((event) => event.eventId !== "EVT-NOMINEE-2028"),
    "the board is not the only event on the screen",
  );
});

test("BK-30: events sort by volume, markets by their own volume", () => {
  const events = buildTrendingEvents(fixture(), new Map(), NOW);
  const volumes = events.map((event) => event.volumeMicro);
  assert.deepEqual(volumes, [...volumes].sort((left, right) => right - left));
  for (const event of events) {
    const marketVolumes = event.markets.map((market) => market.volumeMicro);
    assert.deepEqual(marketVolumes, [...marketVolumes].sort((left, right) => right - left));
  }
});

test("BK-30: no market priced outside 2c..98c, and both edges are kept", () => {
  const events = buildTrendingEvents(fixture(), new Map(), NOW);
  const prices = events.flatMap((event) => event.markets.map((market) => market.priceMicro));
  assert.ok(prices.length > 0);
  for (const price of prices) {
    assert.ok(price >= TRENDING_MIN_PRICE_MICRO, `${price} is below 2c`);
    assert.ok(price <= TRENDING_MAX_PRICE_MICRO, `${price} is above 98c`);
  }
  assert.ok(!prices.includes(1_000_000), "a 100c YES is a settled fact, not an offer");
  assert.ok(!prices.includes(1_000), "a 0.1c YES cannot pay enough to be worth a tap");

  const edges: TrendingRawEvent[] = [
    {
      eventId: "EVT-EDGES",
      metadata: { title: "Edges" },
      volumeUsd: 1_000,
      markets: [
        { marketId: "EDGE-2C", title: "two cents", status: "open", closeTime: OPEN_CLOSE, pricing: { buyYesPriceUsd: 20_000 } },
        { marketId: "EDGE-98C", title: "ninety eight", status: "open", closeTime: OPEN_CLOSE, pricing: { buyYesPriceUsd: 980_000 } },
        { marketId: "EDGE-19999", title: "below", status: "open", closeTime: OPEN_CLOSE, pricing: { buyYesPriceUsd: 19_999 } },
        { marketId: "EDGE-980001", title: "above", status: "open", closeTime: OPEN_CLOSE, pricing: { buyYesPriceUsd: 980_001 } },
      ],
    },
  ];
  const kept = buildTrendingEvents(edges, new Map(), NOW)[0]?.markets.map((market) => market.marketId);
  assert.deepEqual(kept, ["EDGE-2C", "EDGE-98C"]);
});

test("BK-30: every market carries YES, NO and a close time", () => {
  const events = buildTrendingEvents(fixture(), new Map(), NOW);
  for (const event of events) {
    for (const market of event.markets) {
      assert.ok(Number.isFinite(market.priceMicro) && market.priceMicro > 0, "YES must be priced");
      assert.ok(Number.isFinite(market.noPriceMicro) && market.noPriceMicro > 0, "NO must be priced");
      assert.equal(market.priceMicro + market.noPriceMicro, 1_000_000, "a binary pair sums to a dollar");
      assert.equal(market.closeTime, OPEN_CLOSE, "the inline close time is carried, not dropped");
    }
  }
});

test("BK-30: a closed market is dropped whatever its status says", () => {
  const events = buildTrendingEvents(fixture(), new Map(), NOW);
  const ids = events.flatMap((event) => event.markets.map((market) => market.marketId));
  assert.ok(!ids.includes("BIG-CLOSED-1"));
});

test("BK-30: NO is the complement when upstream omits it", () => {
  const raw: TrendingRawEvent[] = [
    {
      eventId: "EVT-NO-SIDE",
      metadata: { title: "One side only" },
      volumeUsd: 1_000,
      markets: [
        { marketId: "ONE-SIDED", title: "yes only", status: "open", closeTime: OPEN_CLOSE, pricing: { buyYesPriceUsd: 250_000 } },
      ],
    },
  ];
  const market = buildTrendingEvents(raw, new Map(), NOW)[0]?.markets[0];
  assert.equal(market?.priceMicro, 250_000);
  assert.equal(market?.noPriceMicro, 750_000);
});

test("BK-30: rows are the flat shape the tab renders, one per market", () => {
  const tab = buildTrendingTab(fixture(), new Map(), NOW);
  assert.equal(tab.reason, null);
  assert.equal(tab.rows.length, tab.events.reduce((sum, event) => sum + event.markets.length, 0));
  const first = tab.rows[0];
  assert.ok(first);
  assert.equal(first.eventId, "EVT-NOMINEE-2028");
  assert.equal(first.eventTitle, "Democratic Presidential Nominee 2028");
  assert.equal(first.marketTitle, "Candidate 1");
  assert.equal(first.yesPriceUsd, 210_000);
  assert.equal(first.noPriceUsd, 790_000);
  assert.equal(first.volumeUsd, 9_000_000);
  assert.equal(first.closeTime, OPEN_CLOSE);
  assert.equal(first.imageUrl, "https://example.test/nominee.png");
  assert.deepEqual(toTrendingRows(tab.events), tab.rows);
});

test("BK-30: an empty list says which kind of empty it is", () => {
  assert.equal(buildTrendingTab([], new Map(), NOW).reason, "upstream_empty");
  const noMarkets: TrendingRawEvent[] = [
    { eventId: "EVT-EMPTY", metadata: { title: "Empty board" }, volumeUsd: 1_000, markets: [] },
  ];
  assert.equal(buildTrendingTab(noMarkets, new Map(), NOW).reason, "upstream_empty");
  const allImpossible: TrendingRawEvent[] = [
    {
      eventId: "EVT-SETTLED",
      metadata: { title: "Settled board" },
      volumeUsd: 1_000,
      markets: [
        { marketId: "SETTLED-YES", title: "done", status: "open", closeTime: OPEN_CLOSE, pricing: { buyYesPriceUsd: 1_000_000 } },
        { marketId: "SETTLED-NO", title: "dust", status: "open", closeTime: OPEN_CLOSE, pricing: { buyYesPriceUsd: 1_000 } },
      ],
    },
  ];
  assert.equal(buildTrendingTab(allImpossible, new Map(), NOW).reason, "all_filtered");
});

test("BK-30: a 429 is named as a rate limit, not as a quiet day", () => {
  assert.equal(trendingFailureReason(new JupiterError("Jupiter returned 429.", 502)), "upstream_rate_limited");
  assert.equal(trendingFailureReason(new JupiterError("Rate limit exceeded", 429)), "upstream_rate_limited");
  assert.equal(trendingFailureReason(new JupiterError("Jupiter returned 503.", 502)), "upstream_unavailable");
  assert.equal(trendingFailureReason(new TypeError("fetch failed")), "upstream_unavailable");
});
