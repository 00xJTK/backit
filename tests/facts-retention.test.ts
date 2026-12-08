import { after, before, test } from "node:test";
import assert from "node:assert/strict";

import { attachMarketMeta, resolveMarketMeta } from "../src/lib/markets.ts";
import { betQuestion } from "../src/lib/rowDetail.ts";

/**
 * BK-29. A market's facts are read once per TTL window. The lookup phase that fills in the
 * markets the bulk page missed is capped by a budget and stops at the first 429 — but a market
 * already read costs no request, so neither limit may discard it. Measured on the live feed:
 * five of seven ids lost their close time between two polls one second apart, and a row that
 * had read "Over (totals 3.5)" fell back to "Over".
 *
 * The loader is `globalThis.fetch`, stubbed the way tests/markets.test.ts stubs it: no network.
 * The clock is the `nowMs` argument: no dependence on the day the suite runs.
 */
const CLOSE = Math.floor(Date.parse("2026-12-09T17:00:00Z") / 1000);
const NOW = Date.parse("2026-12-07T23:51:00Z");
const VOLUME_USD = 2_784;

const KEEP = "POLY-KEEP-1";
const REFUSE = "POLY-REFUSE-1";

/** The bulk page does not carry KEEP, so it must be read on its own. */
const EVENTS_PAGE = {
  data: [{ eventId: "EVT-OTHER", metadata: { title: "Some other event" }, markets: [] }],
};

/** What `/markets/<id>` answers for POLY-KEEP-1: a totals market with a line and money on it. */
const KEEP_BODY = {
  marketId: KEEP,
  title: "Over",
  closeTime: CLOSE,
  sportsLine: "2.5",
  sportsMarketType: "totals",
  pricing: { volume: VOLUME_USD },
};

const realFetch = globalThis.fetch;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

before(() => {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (url.includes("/prediction/v1/events")) return jsonResponse(EVENTS_PAGE);
    if (url.includes(`/prediction/v1/markets/${KEEP}`)) return jsonResponse(KEEP_BODY);
    // Any other per-market id is refused the way the gateway refuses a burst.
    if (url.includes("/prediction/v1/markets/")) return jsonResponse({ message: "Too many requests" }, 429);
    return jsonResponse({ message: "unexpected path" }, 500);
  }) as typeof fetch;
});

after(() => {
  globalThis.fetch = realFetch;
});

test("BK-29: a refusal in a later phase must not discard facts already read", async () => {
  const first = await resolveMarketMeta([KEEP], NOW);
  assert.equal(first.get(KEEP)?.closeTime, CLOSE, "precondition: the first phase read the market");
  assert.equal(first.get(KEEP)?.sportsLine, "2.5", "precondition: the line was read");

  // Second phase, same market, but the budget/cooldown bite: POLY-REFUSE-1 is refused twice and
  // sets the 429 cooldown, so the phase stops before reaching KEEP. KEEP was read a moment ago
  // and must come back whole anyway — it costs no request.
  const second = await resolveMarketMeta([REFUSE, KEEP], NOW);
  const kept = second.get(KEEP);

  assert.ok(kept, "every requested id is present in the map");
  assert.equal(kept.closeTime, CLOSE, "a refusal must not discard the close time already read");
  assert.equal(kept.volumeUsd, VOLUME_USD, "a refusal must not discard the money already read");
  assert.equal(kept.sportsLine, "2.5", "a refusal must not discard the line already read");
  assert.equal(kept.sportsMarketType, "totals", "a refusal must not discard the sports type");

  // ...and the row built from it still says what the bet pays on, not a bare title.
  const [row] = attachMarketMeta(
    [{ marketId: KEEP, eventTitle: "Manchester United FC vs. RB Leipzig", marketTitle: "Over" }],
    second,
  );
  assert.equal(row.marketVolumeUsd, VOLUME_USD);
  assert.equal(
    betQuestion(row, NOW, "UTC"),
    "Manchester United FC vs. RB Leipzig · Over (totals 2.5)",
    "the row keeps its line instead of falling back to a bare title",
  );
});
