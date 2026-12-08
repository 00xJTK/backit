import assert from "node:assert/strict";
import { test } from "node:test";

import {
  BUFFER_CAP,
  MIN_FILTER_MICRO,
  TAPE_POLL_MS,
  TAPE_SHORT_POLL_MS,
  TAPE_SHORT_RETRIES,
  clockTime,
  filterByMinAmount,
  mergeTrades,
  nextPollDelayMs,
  parseTradeRows,
  relativeTime,
  rowsNeedDetail,
} from "../src/lib/buffer.ts";
import { formatCents, formatUsd, toIsoTimestamp, type TradeRow } from "../src/lib/tape.ts";

const WALLET = "Ghe74U54qzzLmD3DLjM8s9CWYWzs663woWxQoNwKGd82";

function row(id: string, at: string, amountUsd = 5_000_000): TradeRow {
  return {
    id,
    ownerPubkey: WALLET,
    marketId: "POLY-701502",
    eventTitle: "What price will Bitcoin hit in 2026?",
    marketTitle: "↓ 45,000",
    eventImageUrl: null,
    side: "yes",
    action: "buy",
    amountUsd,
    priceUsd: 678_999,
    timestamp: at,
  };
}

/** Newest first, one row per id, never more than the cap. */
test("merge: keeps one row per trade id", () => {
  const held = [row("order-1", "2026-12-04T10:00:05.000Z"), row("order-2", "2026-12-04T10:00:04.000Z")];
  const incoming = [row("order-1", "2026-12-04T10:00:05.000Z"), row("order-3", "2026-12-04T10:00:06.000Z")];
  const merged = mergeTrades(held, incoming);
  assert.deepEqual(
    merged.map((entry) => entry.id),
    ["order-3", "order-1", "order-2"],
  );
  assert.equal(new Set(merged.map((entry) => entry.id)).size, merged.length);
});

test("merge: the fresh copy of a repeated id wins", () => {
  const held = [row("order-1", "2026-12-04T10:00:05.000Z", 5_000_000)];
  const incoming = [row("order-1", "2026-12-04T10:00:05.000Z", 53_160_000)];
  const merged = mergeTrades(held, incoming);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].amountUsd, 53_160_000);
});

test("merge: newest first even when the feed page is unordered", () => {
  const merged = mergeTrades([], [
    row("order-a", "2026-12-04T10:00:01.000Z"),
    row("order-c", "2026-12-04T10:00:09.000Z"),
    row("order-b", "2026-12-04T10:00:05.000Z"),
  ]);
  assert.deepEqual(
    merged.map((entry) => entry.id),
    ["order-c", "order-b", "order-a"],
  );
});

test("merge: caps at 60 and drops the oldest, not the newest", () => {
  const held = Array.from({ length: 55 }, (_, index) =>
    row(`held-${index}`, new Date(Date.UTC(2026, 11, 4, 10, 0, 0) + index * 1000).toISOString()),
  );
  const incoming = Array.from({ length: 20 }, (_, index) =>
    row(`fresh-${index}`, new Date(Date.UTC(2026, 11, 4, 11, 0, 0) + index * 1000).toISOString()),
  );
  const merged = mergeTrades(held, incoming);
  assert.equal(merged.length, BUFFER_CAP);
  assert.equal(merged[0].id, "fresh-19");
  assert.equal(merged.some((entry) => entry.id === "held-0"), false);
});

test("merge: the cap applies to what is held, not to what arrived", () => {
  const incoming = Array.from({ length: 70 }, (_, index) =>
    row(`order-${index}`, new Date(Date.UTC(2026, 11, 4, 10, 0, 0) + index * 1000).toISOString()),
  );
  const merged = mergeTrades([], incoming);
  assert.equal(merged.length, 60);
  assert.equal(merged[0].id, "order-69");
  assert.equal(merged[59].id, "order-10");
});

/** The $25 filter is client-side because the feed ignores minAmount. */
test("filter: $25+ drops a $7.95 back and keeps a $53.16 back", () => {
  const small = row("order-small", "2026-12-04T10:00:00.000Z", 7_950_000);
  const large = row("order-large", "2026-12-04T10:00:01.000Z", 53_160_000);
  const kept = filterByMinAmount([small, large]);
  assert.deepEqual(
    kept.map((entry) => entry.id),
    ["order-large"],
  );
});

test("filter: exactly $25.00 is kept, a cent under is not", () => {
  const boundary = row("order-25", "2026-12-04T10:00:00.000Z", 25_000_000);
  const under = row("order-under", "2026-12-04T10:00:01.000Z", 24_999_999);
  assert.equal(MIN_FILTER_MICRO, 25_000_000);
  assert.deepEqual(
    filterByMinAmount([boundary, under]).map((entry) => entry.id),
    ["order-25"],
  );
});

test("filter: an all-small buffer yields an empty list, not the whole buffer", () => {
  const rows = [row("a", "2026-12-04T10:00:00.000Z", 1_200_000), row("b", "2026-12-04T10:00:01.000Z", 7_950_000)];
  assert.deepEqual(filterByMinAmount(rows), []);
});

test("clock: UTC HH:MM:SS and a safe fallback", () => {
  assert.equal(clockTime("2026-12-04T23:48:12.000Z"), "23:48:12 UTC");
  assert.equal(clockTime(null), "--:--:-- UTC");
  assert.equal(clockTime("not a date"), "--:--:-- UTC");
});

test("relative time stops at the minute, so a render and its hydration agree", () => {
  const now = Date.parse("2026-12-04T12:00:00.000Z");
  assert.equal(relativeTime("2026-12-04T11:59:55.000Z", now), "just now");
  assert.equal(relativeTime("2026-12-04T11:59:20.000Z", now), "40s ago");
  assert.equal(relativeTime("2026-12-04T11:45:00.000Z", now), "15m ago");
  assert.equal(relativeTime("2026-12-04T09:00:00.000Z", now), "3h ago");
});

test("parse: a malformed row from the route is dropped, not rendered", () => {
  const good = row("order-1", "2026-12-04T10:00:00.000Z");
  const parsed = parseTradeRows([
    good,
    { ...good, id: 42 },
    { ...good, id: "order-2", side: "maybe" },
    { ...good, id: "order-3", amountUsd: "7950000" },
    { ...good, id: "order-4", timestamp: undefined },
    null,
    "nope",
  ]);
  assert.deepEqual(
    parsed.map((entry) => entry.id),
    ["order-1"],
  );
  assert.deepEqual(parseTradeRows(null), []);
  assert.deepEqual(parseTradeRows({ rows: [] }), []);
});

/** The conversion the API forces: micro-USD in, cents and dollars out, no double division. */
test("money: 860000 micro is 86c and 1207782000 micro is $1,207.78", () => {
  assert.equal(formatCents(860_000), "86c");
  assert.equal(formatUsd(860_000), "$0.86");
  assert.equal(formatUsd(1_207_782_000), "$1,207.78");
  assert.equal(formatCents(1_000), "<1c");
  assert.equal(formatCents(0), "0c");
});

test("timestamps: unix seconds from the feed become ISO, and ISO stays ISO", () => {
  assert.equal(toIsoTimestamp(1_796_423_648), new Date(1_796_423_648_000).toISOString());
  assert.equal(toIsoTimestamp("1796423648"), new Date(1_796_423_648_000).toISOString());
  assert.equal(toIsoTimestamp("2026-12-04T10:00:00.000Z"), "2026-12-04T10:00:00.000Z");
  assert.equal(toIsoTimestamp(null).endsWith("Z"), true);
});

/**
 * BK-34. The tape poll repeats sooner when the server could not resolve every row, because an
 * unresolved row prints a bare title and the next steady beat is ten seconds of that.
 */
test("BK-34: a poll with any unresolved row is short, one fully resolved poll is not", () => {
  assert.equal(rowsNeedDetail([]), false, "an empty feed is not a reason to poll faster");
  assert.equal(rowsNeedDetail([{ closeTime: 1_796_715_900 }, { closeTime: 1_796_715_901 }]), false);
  assert.equal(rowsNeedDetail([{ closeTime: 1_796_715_900 }, { closeTime: null }]), true);
  assert.equal(rowsNeedDetail([{ closeTime: undefined }]), true, "a row without the field has not resolved");
  assert.equal(rowsNeedDetail([{ closeTime: 0 }]), false, "a close time of zero is still a resolved market");
});

test("BK-34: the fast beat is used at most twice, then the steady beat returns", () => {
  assert.equal(nextPollDelayMs(false, 0), TAPE_POLL_MS);
  assert.equal(nextPollDelayMs(true, 1), TAPE_SHORT_POLL_MS);
  assert.equal(nextPollDelayMs(true, TAPE_SHORT_RETRIES), TAPE_SHORT_POLL_MS);
  assert.equal(nextPollDelayMs(true, TAPE_SHORT_RETRIES + 1), TAPE_POLL_MS, "a feed that stays short must not spin");
  assert.equal(TAPE_SHORT_POLL_MS < TAPE_POLL_MS, true);
});
