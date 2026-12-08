/**
 * BK-35 — the tape's facts survive a restart.
 *
 * BK-33 gave a resolved market's facts a 15-minute life in memory, and BK-34 made the page ask
 * again quickly when a poll came back short. Both fix a running process. A restart still emptied
 * memory: the first poll after it could buy only what its three-second budget allowed (measured:
 * 9 to 11 of 18 rows bare), and any trade that left the feed in that window stayed bare for the
 * life of the tab that was open at the time.
 *
 * So the same facts are written to disk and read back at startup. This is not a longer cache: an
 * entry keeps the timestamp it was read at, and `freshFacts` still refuses anything older than
 * `MARKET_META_TTL_MS`. Persistence makes one restart cheaper, it does not make the data staler
 * than the window we already accept.
 *
 * The file is public market data (titles, close times, rules text, volume), never a key or a
 * wallet. Writes are debounced, atomic (temp file then rename, so a crash mid-write cannot leave
 * half a store), bounded, and flushed on shutdown.
 */

import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

/** Facts kept on disk. The tape needs tens; trending a few hundred; this leaves room to grow. */
export const MARKET_STORE_MAX_ENTRIES = 2_000;
/** Coalesce writes: a poll that resolves eighteen markets should not mean eighteen disk writes. */
export const MARKET_STORE_SAVE_DEBOUNCE_MS = 5_000;

export interface StoredFacts {
  closeTime: number | null;
  eventTitle: string | null;
  sportsLine: string | null;
  sportsMarketType: string | null;
  rulesPrimary: string | null;
  rulesSecondary: string | null;
  openTime: number | null;
  volumeUsd: number | null;
  outcomes: string[] | null;
  /** Epoch ms of the upstream read. The freshness rule reads this, not the file's mtime. */
  at: number;
}

interface StoreFile {
  v: 1;
  savedAt: number;
  markets: Record<string, StoredFacts>;
}

/**
 * Where the facts live. Overridable so tests never touch the deployed file, and so a future
 * deploy can point it at a persistent volume without a code change.
 *
 * Under `node --test` the path moves to the OS temp directory, one file per test process: a test
 * that resolves a market would otherwise flush into the repository's own `.cache` on exit, and a
 * leftover file would hydrate into the next run and hide the cache miss a test is asserting on.
 */
export function marketStorePath(): string {
  const configured = process.env.BACKIT_MARKET_STORE;
  if (configured) return configured;
  if (process.env.NODE_TEST_CONTEXT) return join(tmpdir(), `backit-market-facts.${process.pid}.test.json`);
  return join(process.cwd(), ".cache", "market-facts.json");
}

function asTextOrNull(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function asNumberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** A stored row is only usable if it has the one field the tape's rows are ordered by. */
function asStoredFacts(value: unknown): StoredFacts | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  const at = asNumberOrNull(raw.at);
  if (at === null || at <= 0) return null;
  const outcomes = Array.isArray(raw.outcomes)
    ? raw.outcomes.filter((entry): entry is string => typeof entry === "string")
    : null;
  return {
    closeTime: asNumberOrNull(raw.closeTime),
    eventTitle: asTextOrNull(raw.eventTitle),
    sportsLine: asTextOrNull(raw.sportsLine),
    sportsMarketType: asTextOrNull(raw.sportsMarketType),
    rulesPrimary: asTextOrNull(raw.rulesPrimary),
    rulesSecondary: asTextOrNull(raw.rulesSecondary),
    openTime: asNumberOrNull(raw.openTime),
    volumeUsd: asNumberOrNull(raw.volumeUsd),
    outcomes: outcomes && outcomes.length > 0 ? outcomes : null,
    at,
  };
}

/**
 * Read the store. A missing, unreadable or corrupt file is an empty store, never an error: a
 * lost cache costs one cold poll, and refusing to start costs the site.
 */
export function loadStoredFacts(maxAgeMs: number, nowMs: number = Date.now()): Map<string, StoredFacts> {
  const out = new Map<string, StoredFacts>();
  let raw: string;
  try {
    raw = readFileSync(marketStorePath(), "utf8");
  } catch {
    return out;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return out;
  }
  const markets = (parsed as Partial<StoreFile> | null)?.markets;
  if (typeof markets !== "object" || markets === null) return out;

  const usable: [string, StoredFacts][] = [];
  for (const [marketId, value] of Object.entries(markets)) {
    const facts = asStoredFacts(value);
    // Anything past the freshness window would be refused by the reader anyway: drop it here so
    // the file shrinks on every load instead of growing forever.
    if (!facts || !marketId.trim() || nowMs - facts.at >= maxAgeMs) continue;
    usable.push([marketId, facts]);
  }
  usable.sort((a, b) => b[1].at - a[1].at);
  for (const [marketId, facts] of usable.slice(0, MARKET_STORE_MAX_ENTRIES)) out.set(marketId, facts);
  return out;
}

/** Write the newest `MARKET_STORE_MAX_ENTRIES` entries atomically. Returns false on any failure. */
export function writeStoredFacts(facts: ReadonlyMap<string, StoredFacts>, nowMs: number = Date.now()): boolean {
  const newest = [...facts.entries()].sort((a, b) => b[1].at - a[1].at).slice(0, MARKET_STORE_MAX_ENTRIES);
  const file: StoreFile = { v: 1, savedAt: nowMs, markets: Object.fromEntries(newest) };
  const target = marketStorePath();
  const temp = `${target}.tmp`;
  try {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(temp, JSON.stringify(file), "utf8");
    renameSync(temp, target);
    return true;
  } catch {
    try {
      unlinkSync(temp);
    } catch {
      // The temp file may not exist; there is nothing else to do about a failed write.
    }
    return false;
  }
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let snapshot: (() => ReadonlyMap<string, StoredFacts>) | null = null;
let listenersBound = false;

function flushNow(): void {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  const pending = snapshot;
  snapshot = null;
  if (pending) writeStoredFacts(pending());
}

/**
 * Ask for a save soon, coalescing every request inside the debounce window into one write.
 * A write that fails is retried on the next request; there is no retry loop here because a full
 * disk must not turn into a busy process.
 */
export function requestStoreSave(getSnapshot: () => ReadonlyMap<string, StoredFacts>): void {
  snapshot = getSnapshot;
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    flushNow();
  }, MARKET_STORE_SAVE_DEBOUNCE_MS);
  // Node's server keeps the loop alive anyway; a pending flush must not be the reason it cannot exit.
  if (typeof saveTimer.unref === "function") saveTimer.unref();

  if (!listenersBound) {
    listenersBound = true;
    const onExit = () => flushNow();
    process.once("SIGTERM", onExit);
    process.once("SIGINT", onExit);
    process.once("beforeExit", onExit);
  }
}

/** Test and shutdown hook: write immediately instead of waiting out the debounce. */
export function flushStoreNow(): void {
  flushNow();
}
