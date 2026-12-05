import assert from "node:assert/strict";
import { test } from "node:test";

import { betAge, closeLabel, strikeDetail, strikeHeadline, strikeLabel, strikeValue, windowLabel } from "../src/lib/labels.ts";

/** Fixed clock: 4 December 2026, 12:00 UTC — inside the ET window's own day. */
const NOW = Date.UTC(2026, 11, 4, 12, 0);
const NOW_SEC = Math.floor(NOW / 1000);
const LAGOS = "Africa/Lagos";

test("windowLabel: an ET window becomes the viewer's WAT clock", () => {
  // Jupiter writes "December 4, 8:00PM-8:05PM ET"; 20:00 EST is 01:00 UTC on 5 December,
  // which is 02:00 in Lagos. The reader must see today's 02:00, not yesterday's 20:00.
  assert.equal(windowLabel("December 4, 8:00PM-8:05PM ET", NOW, LAGOS), "Dec 5, 2:00–2:05 AM WAT");
  assert.equal(windowLabel("December 4, 8:00PM-8:05PM ET", NOW, "America/New_York"), "Dec 4, 8:00–8:05 PM EST");
});

test("windowLabel: a title that is not a window is untouched", () => {
  assert.equal(windowLabel("Marine Le Pen", NOW, LAGOS), "Marine Le Pen");
  assert.equal(windowLabel("↑ 100", NOW, LAGOS), "↑ 100");
  assert.equal(windowLabel("December 31, 2026", NOW, LAGOS), "December 31, 2026");
});

test("windowLabel: a window inside a longer title keeps the title", () => {
  // The live tape sends this exact shape: the window is the tail of the event name.
  assert.equal(
    windowLabel("Solana Up or Down - December 4, 8:30PM-8:45PM ET", NOW, LAGOS),
    "Solana Up or Down - Dec 5, 2:30–2:45 AM WAT",
  );
});

test("closeLabel: a close in four minutes says so", () => {
  assert.equal(closeLabel(NOW_SEC + 4 * 60, NOW, LAGOS), "closes in 4m");
});

test("closeLabel: a close twenty hours past reads closed 20h ago", () => {
  assert.equal(closeLabel(NOW_SEC - 20 * 60 * 60, NOW, LAGOS), "closed 20h ago");
});

test("closeLabel: a distant close carries its zone, never a bare date", () => {
  const close = Math.floor(Date.UTC(2026, 11, 31, 23, 59) / 1000);
  assert.equal(closeLabel(close, NOW, LAGOS), "closes 1 Jan 2027 00:59 WAT");
  assert.equal(closeLabel(close, NOW, "UTC"), "closes 31 Dec 23:59 UTC");
});

test("closeLabel: no close time renders nothing rather than a guess", () => {
  assert.equal(closeLabel(null, NOW, LAGOS), null);
  assert.equal(closeLabel(undefined, NOW, LAGOS), null);
  assert.equal(closeLabel(Number.NaN, NOW, LAGOS), null);
});

test("strikeLabel: a long-form title is left alone", () => {
  assert.equal(strikeLabel("Marine Le Pen", 3, NOW_SEC + 3600, NOW, LAGOS), null);
  assert.equal(strikeLabel("No change", 41, NOW_SEC + 3600, NOW, LAGOS), null);
  assert.equal(strikeLabel("25 bps increase", 12, NOW_SEC + 3600, NOW, LAGOS), null);
});

test("strikeLabel: a bare threshold becomes a target with its price and close", () => {
  const close = Math.floor(Date.UTC(2026, 11, 31, 23, 59) / 1000);
  assert.equal(
    strikeLabel("↑ 100", 3, close, NOW, LAGOS),
    "target $100 · 3c · closes 1 Jan 2027 00:59 WAT",
  );
  assert.equal(strikeLabel("↓ 40,000", 12, null, NOW, LAGOS), "target $40,000 · 12c");
  assert.equal(strikeValue("$250"), 250);
  assert.equal(strikeValue("100"), 100);
  assert.equal(strikeValue("December 31, 2026"), null);
  // The parts, for surfaces that print the close on its own line.
  assert.equal(strikeHeadline("↑ 100"), "target $100");
  assert.equal(strikeDetail("↑ 100", 3, null, NOW, LAGOS), "3c");
});

test("betAge: the bet's own age, labelled at every scale", () => {
  assert.equal(betAge(new Date(NOW - 32_000).toISOString(), NOW), "32s ago");
  assert.equal(betAge(new Date(NOW - 4 * 60_000).toISOString(), NOW), "4m ago");
  assert.equal(betAge(new Date(NOW - 2 * 3_600_000).toISOString(), NOW), "2h ago");
  assert.equal(betAge("not a time", NOW), "time unknown");
});

test("a closed row states both facts and keeps its history", () => {
  // The exact line the row prints: bet age, then the close that has already happened.
  const takenAt = new Date(NOW - 32_000).toISOString();
  const line = `bet ${betAge(takenAt, NOW)} · ${closeLabel(NOW_SEC - 20 * 60 * 60, NOW, LAGOS)}`;
  assert.equal(line, "bet 32s ago · closed 20h ago");
});
