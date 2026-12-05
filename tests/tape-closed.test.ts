import assert from "node:assert/strict";
import { test } from "node:test";

import { liveTrades, mergeTrades } from "../src/lib/buffer.ts";
import { attachMarketMeta, type MarketMeta } from "../src/lib/markets.ts";
import { type TradeRow } from "../src/lib/tape.ts";

const WALLET = "Ghe74U54qzzLmD3DLjM8s9CWYWzs663woWxQoNwKGd82";

/** 2026-12-05T15:00:00Z: the measured moment the tape showed 6 closed rows of 20. */
const NOW = Date.UTC(2026, 11, 5, 15, 0, 0);
/** 12:30Z, three hours before NOW: the Chelsea v Liverpool close. */
const CLOSED_AT = Math.floor(Date.UTC(2026, 11, 5, 12, 30, 0) / 1000);
/** 18:00Z, three hours after NOW. */
const OPEN_UNTIL = Math.floor(Date.UTC(2026, 11, 5, 18, 0, 0) / 1000);

function row(id: string, overrides: Partial<TradeRow> = {}): TradeRow {
  return {
    id,
    ownerPubkey: WALLET,
    marketId: "POLY-7391104-0",
    eventTitle: "Chelsea FC vs. Liverpool FC",
    marketTitle: "Over",
    eventImageUrl: null,
    side: "yes",
    action: "buy",
    amountUsd: 5_000_000,
    priceUsd: 211_000,
    timestamp: "2026-12-05T14:22:12.000Z",
    closeTime: OPEN_UNTIL,
    closed: false,
    ...overrides,
  };
}

/** The measured page: 20 rows, 6 on markets whose close time has passed. */
function feedPage(): TradeRow[] {
  const rows: TradeRow[] = [];
  for (let i = 0; i < 20; i += 1) {
    const closed = i < 6;
    rows.push(
      row(`trade-${i}`, {
        marketId: `POLY-${closed ? "closed" : "open"}-${i}`,
        closeTime: closed ? CLOSED_AT : OPEN_UNTIL,
        closed,
      }),
    );
  }
  return rows;
}

test("merge: a page of 20 rows with 6 closed leaves 14 on the live tape", () => {
  const page = feedPage();
  const live = mergeTrades([], page, 60, NOW);
  assert.equal(page.length, 20);
  assert.equal(live.length, 14);
  assert.equal(live.filter((entry) => entry.closed === true).length, 0);
});

test("merge: all 20 feed ids stay available to the market page, which reads unfiltered", () => {
  const page = feedPage();
  // The market page never calls mergeTrades: it filters the raw feed by market id, so the
  // closed market's fills are still there to render as history.
  const marketPage = page.filter((entry) => entry.marketId === "POLY-closed-0");
  assert.equal(marketPage.length, 1);
  assert.equal(page.length, 20);
  assert.equal(liveTrades(page, NOW).length, 14);
});

test("filter: a close time already past drops the row even when the closed flag is false", () => {
  const stale = row("stale", { closeTime: CLOSED_AT, closed: false });
  assert.deepEqual(liveTrades([stale], NOW), []);
});

test("filter: closed wins over the feed's timestamp, whatever the trade time says", () => {
  // Filled 112 minutes after its own close, exactly the measured Chelsea row.
  const late = row("late", {
    timestamp: "2026-12-05T14:22:12.000Z",
    closeTime: CLOSED_AT,
    closed: true,
  });
  assert.equal(liveTrades([late], NOW).length, 0);
  assert.equal(liveTrades([late], Date.parse("2026-12-05T14:00:00.000Z")).length, 0);
});

test("filter: an unknown close time is not evidence of a closed market", () => {
  const unknown = row("unknown", { closeTime: null, closed: false });
  assert.equal(liveTrades([unknown], NOW).length, 1);
});

test("merge: a row that closes while the tab is open leaves on the next merge", () => {
  const held = [row("held-1", { closeTime: OPEN_UNTIL, closed: false })];
  const incoming = [row("held-1", { closeTime: CLOSED_AT, closed: true })];
  assert.deepEqual(mergeTrades(held, incoming, 60, NOW), []);
});

test("history: attachMarketMeta keeps a closed fill and its real close time", () => {
  const meta = new Map<string, MarketMeta>([
    [
      "POLY-7391104-0",
      {
        closeTime: CLOSED_AT,
        closed: true,
        eventTitle: "Chelsea FC vs. Liverpool FC",
        sportsLine: "2.5",
        sportsMarketType: "totals",
        rulesPrimary: "Over 2.5 goals settles when the match ends.",
        rulesSecondary: null,
        openTime: CLOSED_AT - 3_600,
        volumeUsd: 39028,
        outcomes: ["Yes", "No"],
      },
    ],
  ]);
  const history = attachMarketMeta([row("history-1")], meta);
  assert.equal(history.length, 1);
  assert.equal(history[0]?.closed, true);
  assert.equal(history[0]?.closeTime, CLOSED_AT);
  assert.equal(liveTrades(history, NOW).length, 0);
});
