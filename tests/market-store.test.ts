/**
 * BK-35. The disk store is the only thing between a restart and a cold tape, so its failure modes
 * matter more than its happy path: a corrupt file, a missing file, a stale entry, a full disk.
 */

import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
  MARKET_STORE_MAX_ENTRIES,
  flushStoreNow,
  loadStoredFacts,
  marketStorePath,
  requestStoreSave,
  writeStoredFacts,
  type StoredFacts,
} from "../src/lib/market-store.ts";

function scratchStore(): string {
  const dir = mkdtempSync(join(tmpdir(), "backit-store-"));
  const file = join(dir, "market-facts.json");
  process.env.BACKIT_MARKET_STORE = file;
  return file;
}

function facts(at: number, closeTime: number | null = 1_796_715_900): StoredFacts {
  return {
    closeTime,
    eventTitle: "Solana above $200 on 12 Dec?",
    sportsLine: null,
    sportsMarketType: null,
    rulesPrimary: "This market resolves using the Pyth SOL/USD feed.",
    rulesSecondary: null,
    openTime: 1_796_400_000,
    volumeUsd: 12_345.67,
    outcomes: ["Yes", "No"],
    at,
  };
}

test("BK-35: what the process learned is on disk and comes back identical", () => {
  const file = scratchStore();
  const now = 1_796_700_000_000;
  const wrote = writeStoredFacts(new Map([["POLY-7652821-1", facts(now - 5_000)]]), now);
  assert.equal(wrote, true);
  assert.equal(existsSync(file), true);

  const loaded = loadStoredFacts(15 * 60_000, now);
  assert.equal(loaded.size, 1);
  assert.deepEqual(loaded.get("POLY-7652821-1"), {
    closeTime: 1_796_715_900,
    eventTitle: "Solana above $200 on 12 Dec?",
    sportsLine: null,
    sportsMarketType: null,
    rulesPrimary: "This market resolves using the Pyth SOL/USD feed.",
    rulesSecondary: null,
    openTime: 1_796_400_000,
    volumeUsd: 12_345.67,
    outcomes: ["Yes", "No"],
    at: now - 5_000,
  });
});

test("BK-35: a restart does not extend the freshness window it already accepts", () => {
  const now = 1_796_700_000_000;
  scratchStore();
  writeStoredFacts(
    new Map([
      ["fresh", facts(now - 60_000)],
      ["stale", facts(now - 16 * 60_000)],
    ]),
    now,
  );
  const loaded = loadStoredFacts(15 * 60_000, now);
  assert.equal(loaded.has("fresh"), true);
  assert.equal(loaded.has("stale"), false, "an entry older than the TTL must not come back");
});

test("BK-35: a corrupt or missing store costs one cold poll, never a failed start", () => {
  const file = scratchStore();
  assert.deepEqual([...loadStoredFacts(15 * 60_000)], [], "missing file reads as empty");

  writeFileSync(file, "{ this is not json", "utf8");
  assert.deepEqual([...loadStoredFacts(15 * 60_000)], [], "corrupt file reads as empty");

  writeFileSync(file, JSON.stringify({ v: 1, savedAt: 0, markets: { "POLY-1": { at: "yesterday" } } }), "utf8");
  assert.deepEqual([...loadStoredFacts(15 * 60_000)], [], "an entry without a usable read time is dropped");
});

test("BK-35: the store is bounded, keeping the most recently read markets", () => {
  const now = 1_796_700_000_000;
  const file = scratchStore();
  const big = new Map<string, StoredFacts>();
  for (let i = 0; i < MARKET_STORE_MAX_ENTRIES + 50; i += 1) {
    big.set(`POLY-${i}`, facts(now - (MARKET_STORE_MAX_ENTRIES + 50 - i) * 1_000));
  }
  writeStoredFacts(big, now);

  const onDisk = JSON.parse(readFileSync(file, "utf8")) as { markets: Record<string, unknown> };
  assert.equal(Object.keys(onDisk.markets).length, MARKET_STORE_MAX_ENTRIES);
  assert.equal("POLY-0" in onDisk.markets, false, "the oldest entries are the ones dropped");
  assert.equal(`POLY-${MARKET_STORE_MAX_ENTRIES + 49}` in onDisk.markets, true);
});

test("BK-35: a save leaves no temp file behind and can be forced instead of waiting", () => {
  const file = scratchStore();
  const now = 1_796_700_000_000;
  const snapshot = () => new Map([["POLY-42", facts(now)]]);
  requestStoreSave(snapshot);
  flushStoreNow();

  assert.equal(existsSync(file), true);
  assert.equal(existsSync(`${file}.tmp`), false);
  assert.equal(marketStorePath(), file);
  assert.equal(loadStoredFacts(15 * 60_000, now).has("POLY-42"), true);
});
