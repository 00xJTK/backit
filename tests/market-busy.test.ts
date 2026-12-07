import assert from "node:assert/strict";
import { after, test } from "node:test";

import { JupiterError, getMarket } from "../src/lib/jupiter.ts";
import { backoffDelayMs, createMarketReader, type MarketRead } from "../src/lib/market-read.ts";
import { staleNotice, unavailableBadge } from "../src/lib/market-view.ts";

/**
 * BK-32. The defect: a 429 from Jupiter rendered "BACK OR FADE · MARKET CLOSED" on a live
 * market. These tests drive the read-state machine with a counting loader, an injected clock
 * and an injected random source — no socket, no wall clock — and assert the four states and
 * the upstream-call budget.
 */

const T0 = Date.UTC(2026, 11, 6, 12, 0, 0);
const TTL = 45_000;

function market(title: string, closeTime: number) {
  return {
    provider: "jupiter",
    marketId: "POLY-BK32-1",
    status: "open",
    title,
    closeTime,
    pricing: {
      buyYesPriceUsd: 620_000,
      buyNoPriceUsd: 380_000,
      sellYesPriceUsd: 610_000,
      sellNoPriceUsd: 390_000,
      volume: 42_000,
    },
    outcomes: ["Yes", "No"],
    eventId: "EVT-BK32",
  };
}

const LIVE = market("Will BTC close above $100k?", Math.floor(Date.UTC(2026, 11, 7, 0, 0, 0) / 1000));

/** A loader whose answer and call count the test controls. */
function stubLoader(answers: (() => Promise<ReturnType<typeof market>>)[]) {
  const state = { calls: 0, index: 0 };
  const load = async () => {
    state.calls += 1;
    const answer = answers[Math.min(state.index, answers.length - 1)];
    state.index += 1;
    return answer();
  };
  return { load, state };
}

const ok = (body: ReturnType<typeof market>) => () => Promise.resolve(body);
const throttled = () =>
  Promise.reject(new JupiterError("[API Gateway] Too many requests", 429));
const notFound = () => Promise.reject(new JupiterError("Market not found", 404));

function readerWith(answers: (() => Promise<ReturnType<typeof market>>)[], clock: { at: number }) {
  const stub = stubLoader(answers);
  const reader = createMarketReader({
    load: stub.load,
    now: () => clock.at,
    random: () => 0, // deterministic jitter: the floor of the window
  });
  return { reader, calls: () => stub.state.calls, clock };
}

test("BK-32: ten loads inside the 45s TTL cost one upstream call", async () => {
  const clock = { at: T0 };
  const { reader, calls } = readerWith([ok(LIVE)], clock);

  const results: MarketRead[] = [];
  for (let i = 0; i < 10; i += 1) {
    if (i > 0) clock.at += 4_000; // 36s of polling, still inside the TTL
    results.push(await reader.read("POLY-BK32-1"));
  }

  assert.equal(calls(), 1, "ten viewers, one upstream call");
  assert.equal(results.every((entry) => entry.kind === "ok"), true);
  assert.equal(results.every((entry) => entry.kind === "ok" && entry.stale === false), true);
  assert.equal(results[0].kind === "ok" && results[0].market.title, LIVE.title);
});

test("BK-32: a fresh 200 is not fetched again inside the TTL", async () => {
  const clock = { at: T0 };
  const { reader, calls } = readerWith([ok(LIVE)], clock);

  await reader.read("POLY-BK32-1");
  clock.at += TTL - 1_000;
  const again = await reader.read("POLY-BK32-1");

  assert.equal(calls(), 1);
  assert.equal(again.kind, "ok");
  assert.equal(again.kind === "ok" && again.ageMs, TTL - 1_000);
});

test("BK-32: a 429 after a good body serves that body as slightly old, then backs off", async () => {
  const clock = { at: T0 };
  const { reader, calls } = readerWith([ok(LIVE), throttled, ok(LIVE)], clock);

  const first = await reader.read("POLY-BK32-1");
  assert.equal(first.kind, "ok");
  assert.equal(first.kind === "ok" && first.stale, false);

  clock.at += 60_000; // TTL expired: the refresh is attempted and refused
  const stale = await reader.read("POLY-BK32-1");
  assert.equal(stale.kind, "ok", "the last good body is served, not an error page");
  assert.equal(stale.kind === "ok" && stale.stale, true);
  assert.equal(stale.kind === "ok" && stale.market.title, LIVE.title);
  assert.equal(stale.kind === "ok" && stale.ageMs, 60_000);
  assert.equal(calls(), 2, "one good read, one refused refresh");

  // Cool-down: the next read must not spend another upstream call.
  const during = await reader.read("POLY-BK32-1");
  assert.equal(during.kind === "ok" && during.stale, true);
  assert.equal(calls(), 2, "no retry on the next poll tick");

  clock.at += 1_000; // past the cool-down (500ms with random() = 0)
  const recovered = await reader.read("POLY-BK32-1");
  assert.equal(recovered.kind, "ok");
  assert.equal(recovered.kind === "ok" && recovered.stale, false);
  assert.equal(calls(), 3);
});

test("BK-32: a cold 429 is 'busy', never 'closed' and never 'missing'", async () => {
  const clock = { at: T0 };
  const { reader, calls } = readerWith([throttled], clock);

  const result = await reader.read("POLY-BK32-9");

  assert.equal(result.kind, "busy");
  assert.equal(calls(), 1);
  assert.match(result.kind === "busy" ? result.message : "", /too many requests|busy|cooling/i);
  assert.equal(/closed/i.test(result.kind === "busy" ? result.message : ""), false);
  assert.equal(result.kind === "busy" && result.retryAfterMs > 0, true, "a cool-down is in force");
  assert.equal(unavailableBadge("busy").includes("CLOSED"), false);
});

test("BK-32: a 404 is a missing market, not a busy one", async () => {
  const clock = { at: T0 };
  const { reader } = readerWith([notFound], clock);

  const result = await reader.read("POLY-NOT-THERE");
  assert.equal(result.kind, "missing");
});

test("BK-32: a body older than the staleness bound is not served as the market", async () => {
  const clock = { at: T0 };
  const { reader, calls } = readerWith([ok(LIVE), throttled], clock);

  await reader.read("POLY-BK32-1");
  clock.at += 11 * 60_000; // past MARKET_READ_MAX_STALE_MS (10 min)
  const result = await reader.read("POLY-BK32-1");

  assert.equal(result.kind, "busy", "an 11-minute-old price is not presented as live");
  assert.equal(calls(), 2);
});

test("BK-32: concurrent misses share one in-flight call", async () => {
  let release: ((body: ReturnType<typeof market>) => void) | null = null;
  const pending = new Promise<ReturnType<typeof market>>((resolve) => {
    release = resolve;
  });
  let calls = 0;
  const reader = createMarketReader({
    load: () => {
      calls += 1;
      return pending;
    },
    now: () => T0,
    random: () => 0,
  });

  const reads = [reader.read("POLY-BK32-1"), reader.read("POLY-BK32-1"), reader.read("POLY-BK32-1")];
  assert.equal(calls, 1, "single-flight: one call for three simultaneous viewers");
  (release as ((body: ReturnType<typeof market>) => void) | null)?.(LIVE);
  const results = await Promise.all(reads);
  assert.equal(results.every((entry) => entry.kind === "ok"), true);
  assert.equal(calls, 1);
});

test("BK-32: the cool-down widens with repeated refusals and stays jittered", () => {
  assert.equal(backoffDelayMs(0, () => 0), 500);
  assert.equal(backoffDelayMs(0, () => 1), 1_000);
  assert.equal(backoffDelayMs(1, () => 0), 1_000);
  assert.equal(backoffDelayMs(2, () => 0), 2_000);
  assert.equal(backoffDelayMs(3, () => 0), 4_000);
  assert.equal(backoffDelayMs(99, () => 1), 8_000, "bounded");
  // Every value is inside its window, and no two refusals of the same depth are identical
  // when the random source moves.
  const lows = new Set<number>();
  for (let draw = 0; draw <= 10; draw += 1) {
    const delay = backoffDelayMs(1, () => draw / 10);
    assert.ok(delay >= 1_000 && delay <= 2_000, `jitter out of window: ${delay}`);
    lows.add(delay);
  }
  assert.ok(lows.size > 1, "jitter actually varies");
});

test("BK-32: the stale notice names the time it is as of and does not claim live prices", () => {
  const notice = staleNotice(T0, T0 + 90_000);
  assert.match(notice, /as of 12:00 UTC/);
  assert.match(notice, /1m ago/);
  assert.match(notice, /busy, retrying/i);
  assert.equal(/closed/i.test(notice), false);
});

test("BK-32: no unavailable badge claims the market closed", () => {
  for (const kind of ["busy", "missing", "failed"] as const) {
    assert.equal(unavailableBadge(kind).includes("CLOSED"), false, `${kind} badge`);
  }
});

/** The HTTP wrapper keeps the upstream status: this is the mapping that erased 429 into 502. */
test("BK-32: jupiter.ts preserves 429 instead of collapsing it to 502", async () => {
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return new Response(JSON.stringify({ message: "[API Gateway] Too many requests" }), {
      status: 429,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;

  try {
    await assert.rejects(
      () => getMarket("POLY-BK32-HTTP-429"),
      (error: unknown) => error instanceof JupiterError && error.status === 429,
    );
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = realFetch;
  }
});

after(() => {
  // Nothing global is left behind: every reader above owns its own state.
});
