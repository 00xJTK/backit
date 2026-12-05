import { after, before, test } from "node:test";
import assert from "node:assert/strict";

import { UNRESOLVED_MARKET, attachMarketMeta, isClosed, resolveMarketMeta } from "../src/lib/markets.ts";
import { buildTrendingEvents, type TrendingRawEvent, unresolvedCloseTimeIds } from "../src/lib/trending.ts";

/**
 * BK-24. The fixtures are built from the measured 2026-12-05 payload: the "76ers vs. Hawks"
 * markets closed at 04 Dec 05:00Z and Jupiter still said `status: "open"` for them twenty
 * hours later. Every clock in here is injected, so nothing depends on the day the suite runs.
 */
const SIXERS_CLOSE = Math.floor(Date.parse("2026-12-04T05:00:00Z") / 1000);
const LIVE_CLOSE = Math.floor(Date.parse("2026-12-05T06:00:00Z") / 1000);
const NOW = Date.parse("2026-12-05T01:05:00Z");

const EVENTS_PAGE = {
  data: [
    {
      eventId: "EVT-NBA-76ERS-HAWKS",
      metadata: { title: "76ers vs. Hawks" },
      markets: [
        {
          marketId: "POLY-76ERS-1",
          title: "76ers to win",
          status: "open",
          closeTime: SIXERS_CLOSE,
          pricing: { buyYesPriceUsd: 860_000 },
        },
        {
          marketId: "POLY-HAWKS-1",
          title: "Hawks to win",
          status: "open",
          closeTime: SIXERS_CLOSE,
          pricing: { buyYesPriceUsd: 140_000 },
        },
        {
          marketId: "POLY-LIVE-1",
          title: "Will Bitcoin close above $100k this week?",
          status: "open",
          closeTime: LIVE_CLOSE,
          pricing: { buyYesPriceUsd: 420_000 },
        },
      ],
    },
  ],
};

const realFetch = globalThis.fetch;
const requested: string[] = [];
let throttledHits = 0;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

before(() => {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    requested.push(url);
    if (url.includes("/prediction/v1/events")) return jsonResponse(EVENTS_PAGE);
    if (url.includes("/prediction/v1/markets/POLY-THROTTLED-1")) {
      // The gateway answers 429 under a burst; the wrapper maps that to 502. First call fails,
      // the retry succeeds — a throttled lookup must not be remembered as "unknown".
      throttledHits += 1;
      return throttledHits === 1
        ? jsonResponse({ message: "Too many requests" }, 429)
        : jsonResponse({ marketId: "POLY-THROTTLED-1", status: "open", closeTime: LIVE_CLOSE });
    }
    if (url.includes("/prediction/v1/markets/")) {
      // The real endpoint answers 404 for an id nobody knows; the resolver must turn that into
      // "unknown", not into a closed market and not into a thrown error.
      return jsonResponse({ message: "Market not found" }, 404);
    }
    return jsonResponse({ message: "unexpected path" }, 500);
  }) as typeof fetch;
});

after(() => {
  globalThis.fetch = realFetch;
});

test('BK-24 case 1: the 76ers payload — closeTime in the past with status "open" resolves closed:true', async () => {
  const meta = await resolveMarketMeta(["POLY-76ERS-1"], NOW);
  const sixers = meta.get("POLY-76ERS-1");
  assert.ok(sixers, "every requested id is present in the map");
  assert.equal(sixers.closeTime, SIXERS_CLOSE, "closeTime is echoed in unix seconds");
  assert.equal(sixers.closed, true, "the close has passed, so the market is closed");
  assert.equal(sixers.eventTitle, "76ers vs. Hawks");
});

test("BK-24 case 2: a market whose close time is in the future resolves closed:false", async () => {
  const meta = await resolveMarketMeta(["POLY-LIVE-1"], NOW);
  const live = meta.get("POLY-LIVE-1");
  assert.ok(live);
  assert.equal(live.closeTime, LIVE_CLOSE);
  assert.equal(live.closed, false);
});

test("BK-24 case 3: an unknown id resolves closeTime:null and closed:false without throwing", async () => {
  const meta = await resolveMarketMeta(["POLY-DOES-NOT-EXIST"], NOW);
  assert.deepEqual(meta.get("POLY-DOES-NOT-EXIST"), UNRESOLVED_MARKET);
  assert.equal(meta.get("POLY-DOES-NOT-EXIST")?.closeTime, null);
  assert.equal(meta.get("POLY-DOES-NOT-EXIST")?.closed, false);
});

test("BK-24: a bulk hit costs no per-market request", async () => {
  await resolveMarketMeta(["POLY-HAWKS-1"], NOW);
  const before = requested.filter((url) => url.includes("/prediction/v1/markets/")).length;
  const meta = await resolveMarketMeta(["POLY-HAWKS-1"], NOW);
  const afterCount = requested.filter((url) => url.includes("/prediction/v1/markets/")).length;
  assert.equal(meta.get("POLY-HAWKS-1")?.closed, true);
  assert.equal(afterCount, before, "the bulk page already answered for this id");
});

test("BK-24: a throttled lookup is retried once instead of being remembered as unknown", async () => {
  const meta = await resolveMarketMeta(["POLY-THROTTLED-1"], NOW);
  const throttled = meta.get("POLY-THROTTLED-1");
  assert.ok(throttled);
  assert.equal(throttled.closeTime, LIVE_CLOSE);
  assert.equal(throttled.closed, false);
  assert.equal(throttledHits, 2, "one 429, one retry");
});

test("BK-24: a close time exactly now has not passed yet", () => {
  assert.equal(isClosed(LIVE_CLOSE, LIVE_CLOSE * 1000), false);
  assert.equal(isClosed(LIVE_CLOSE, LIVE_CLOSE * 1000 + 1), true);
  assert.equal(isClosed(null, NOW), false, "an unknown close time is never closed");
});

// --- Trending ------------------------------------------------------------------------------

const TRENDING_FIXTURE: TrendingRawEvent[] = [
  {
    eventId: "EVT-NBA-76ERS-HAWKS",
    metadata: { title: "76ers vs. Hawks", imageUrl: "https://example.test/nba.png" },
    volumeUsd: 500_000_000,
    markets: [
      { marketId: "POLY-76ERS-1", title: "76ers to win", status: "open", closeTime: SIXERS_CLOSE, pricing: { buyYesPriceUsd: 860_000 } },
      { marketId: "POLY-LIVE-1", title: "Will Bitcoin close above $100k?", status: "open", closeTime: LIVE_CLOSE, pricing: { buyYesPriceUsd: 420_000 } },
      // No close time anywhere: unknown is not closed, so it is kept rather than hidden.
      { marketId: "POLY-UNKNOWN-CLOSE", title: "Will it rain in Lagos?", status: "open", pricing: { buyYesPriceUsd: 310_000 } },
    ],
  },
];

test("BK-24: Trending keeps only the live market — the expired one is dropped despite status open", () => {
  const events = buildTrendingEvents(TRENDING_FIXTURE, new Map(), NOW);
  assert.equal(events.length, 1);
  const marketIds = events[0].markets.map((market) => market.marketId);
  assert.deepEqual(marketIds, ["POLY-LIVE-1", "POLY-UNKNOWN-CLOSE"]);
  assert.ok(!marketIds.includes("POLY-76ERS-1"), "a finished market is never offered as bettable");
});

test("BK-24: Trending drops the unpriced market it already dropped, and takes a resolved close time", () => {
  const fixture: TrendingRawEvent[] = [
    {
      eventId: "EVT-BISONFI",
      metadata: { title: "Solana Up or Down — 8:00PM-8:05PM ET" },
      volumeUsd: 1_000_000,
      markets: [
        { marketId: "BISON-5MIN-1", title: "Up", status: "open", closeTime: SIXERS_CLOSE, pricing: { buyYesPriceUsd: 0 } },
        { marketId: "LOOKED-UP-1", title: "Down", status: "open", pricing: { buyYesPriceUsd: 500_000 } },
      ],
    },
  ];
  // The id whose close time the payload omitted is resolved separately (as /api/tape does).
  assert.deepEqual(unresolvedCloseTimeIds(fixture), ["LOOKED-UP-1"]);
  const events = buildTrendingEvents(fixture, new Map([["LOOKED-UP-1", SIXERS_CLOSE]]), NOW);
  assert.equal(events.length, 0, "0c on both sides and a past close both disqualify");
});

// --- /api/tape rows ------------------------------------------------------------------------

test("BK-24: /api/tape rows gain closeTime and closed, and nothing else changes", async () => {
  const rows = [
    {
      id: "trade-1",
      ownerPubkey: "2cSGx9YmigEyNvdwvX65cw4VvzUoMSAq2znL1t2ngsiJ",
      marketId: "POLY-76ERS-1",
      eventTitle: "76ers vs. Hawks",
      marketTitle: "76ers to win",
      eventImageUrl: null,
      side: "yes" as const,
      action: "buy" as const,
      amountUsd: 86_000_000,
      priceUsd: 860_000,
      timestamp: "2026-12-04T04:59:00.000Z",
    },
  ];
  const meta = await resolveMarketMeta(["POLY-76ERS-1"], NOW);
  const [row] = attachMarketMeta(rows, meta);
  const { closeTime, closed, ...rest } = row;
  assert.equal(closeTime, SIXERS_CLOSE);
  assert.equal(closed, true);
  // BK-29 widened the row on purpose so a stranger can read the bet: detail travels with the trade.
  // Guard kept strict: these seven keys and no others may be added, and they are empty when upstream
  // has no market detail for the id.
  const { sportsLine, sportsMarketType, rulesPrimary, rulesSecondary, openTime, marketVolumeUsd, outcomes, ...original } = rest;
  assert.deepEqual(original, rows[0], "the original row shape is untouched, and nothing else was added");
  assert.deepEqual(
    [sportsLine, sportsMarketType, rulesPrimary, rulesSecondary, openTime, marketVolumeUsd, outcomes],
    [null, null, null, null, null, null, null],
    "the BK-29 detail fields exist and stay null when upstream has no detail",
  );
});
