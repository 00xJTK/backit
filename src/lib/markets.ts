/**
 * BK-24 — market truth comes from the clock, not from `status`.
 *
 * Measured 2026-12-05: the event "76ers vs. Hawks" closed at 04 Dec 05:00Z and Jupiter still
 * answered `status: "open"` for both of its markets twenty hours later. Any screen that filters
 * on `status` therefore offers a finished game as bettable. `closeTime` (unix seconds) is the
 * field that does not lie, so every row resolves its close time here, once, and `closed` is
 * derived from it and nothing else.
 *
 * Two upstream shapes carry the same value. `/events?includeMarkets=true` returns markets
 * inline, ten events a page, and is the cheap bulk source; `/markets/<id>` is one market and
 * costs one request, so it is only used for ids the bulk page did not contain and is capped
 * at 24 per call. Both are cached for 10s and concurrent misses share one in-flight request,
 * which keeps the API key's 10 rps tier intact while the tape and Trending read on every poll.
 *
 * An id nobody can resolve resolves to `{ closeTime: null, closed: false }`. An unknown close
 * time is not evidence of an open market, but it is not evidence of a closed one either, so it
 * is reported as unknown and never guessed.
 */

import { createCachedRead } from "./feed-cache.ts";
import { JupiterError, jupGet } from "./jupiter.ts";
import { loadStoredFacts, requestStoreSave } from "./market-store.ts";

export interface MarketMeta {
  /** Unix seconds, exactly as Jupiter reports it. Never milliseconds. */
  closeTime: number | null;
  /** True only when a close time is known and has passed. */
  closed: boolean;
  /** Event title from the bulk page; null when the market was resolved on its own. */
  eventTitle: string | null;
  /** BK-29: verbatim upstream detail, null when the market does not carry it. */
  sportsLine: string | null;
  sportsMarketType: string | null;
  rulesPrimary: string | null;
  rulesSecondary: string | null;
  openTime: number | null;
  /**
   * `pricing.volume`, in USD. Measured: the event-level `volumeUsd` is this sum times 1e6,
   * so the market field is already dollars, not micro-USD.
   */
  volumeUsd: number | null;
  outcomes: string[] | null;
}

const NO_DETAIL: MarketDetail = Object.freeze({
  sportsLine: null,
  sportsMarketType: null,
  rulesPrimary: null,
  rulesSecondary: null,
  openTime: null,
  volumeUsd: null,
  outcomes: null,
});

/** Shared, frozen: the honest answer for a market nobody could resolve. */
export const UNRESOLVED_MARKET: MarketMeta = Object.freeze({
  ...NO_DETAIL,
  closeTime: null,
  closed: false,
  eventTitle: null,
});

/** One request per id, so a cold tape costs at most this many extra calls in a read. */
export const MARKET_LOOKUP_CAP = 24;
export const MARKET_LOOKUP_TIMEOUT_MS = 8_000;
/**
 * BK-33: how long a resolved market's facts are reused. It used to be 10 seconds, which is shorter
 * than the poll and far shorter than the data's real churn. Measured 2026-12-08: the gateway allows
 * 10 requests per 10s window (60 a minute), and the tape asks for 18 distinct markets every poll,
 * so re-reading unchanged facts cost 108 calls a minute on its own. Ten polls over two minutes
 * returned the identical 18 market ids every time, so that spend bought nothing new. A 15-minute
 * window is far shorter than a market lives and far longer than a poll: the first read pays and the
 * following polls hit memory. Only `pricing.volume` moves inside that window, so a row's volume can
 * be up to fifteen minutes old; close time, open time, rules, line and outcomes do not move at all.
 */
export const MARKET_META_TTL_MS = 15 * 60_000;
/**
 * Per-id lookups run one at a time, and the phase gives up after this long. Measured on the
 * shared key: six requests fired together come back 429, six sent in sequence come back 200.
 * A burst is what the gateway punishes, so the misses are serialised rather than pooled.
 */
export const MARKET_MISS_BUDGET_MS = 3_000;
/** After a lookup is finally refused, stop asking for this long: the key is shared and throttled. */
export const MARKET_THROTTLE_COOLDOWN_MS = 5_000;
const RETRY_BACKOFF_MS = [500];

/**
 * Epoch ms until which per-id lookups are skipped. The API key is shared (the gateway answers
 * 429 under a burst), so one refusal is a signal to stop asking rather than to retry harder:
 * the rows fall back to `closeTime: null` for the cooldown and the tape stays fast.
 */
let throttledUntil = 0;

function isThrottled(): boolean {
  return Date.now() < throttledUntil;
}

/**
 * Unix seconds to a usable close time, or null. A zero/empty/NaN value is unknown, not 1970:
 * turning it into a date would mark every such market closed and hide it forever.
 */
export function asCloseTime(value: unknown): number | null {
  const numeric =
    typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : Number.NaN;
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
}

/** `closed = closeTime * 1000 < now`. Strictly past: a market closing this second is still open. */
export function isClosed(closeTime: number | null, nowMs: number = Date.now()): boolean {
  return closeTime !== null && closeTime * 1000 < nowMs;
}

/** BK-29: the market detail a row prints, all of it verbatim upstream text or numbers. */
export interface MarketDetail {
  sportsLine: string | null;
  sportsMarketType: string | null;
  rulesPrimary: string | null;
  rulesSecondary: string | null;
  openTime: number | null;
  /**
   * `pricing.volume`, in USD. Measured: the event-level `volumeUsd` is this sum times 1e6,
   * so the market field is already dollars, not micro-USD.
   */
  volumeUsd: number | null;
  outcomes: string[] | null;
}

function asText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** A sports line can arrive as a string ("-1.5") or a number (-1.5); both print verbatim. */
function asLine(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return asText(value);
}

function asVolumeUsd(value: unknown): number | null {
  const numeric = typeof value === "number" ? value : Number.NaN;
  return Number.isFinite(numeric) && numeric >= 0 ? numeric : null;
}

function asOutcomes(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const outcomes = value.filter((entry): entry is string => typeof entry === "string");
  return outcomes.length > 0 ? outcomes : null;
}

interface RawDetailShape {
  sportsLine?: unknown;
  sportsMarketType?: unknown;
  rulesPrimary?: unknown;
  rulesSecondary?: unknown;
  openTime?: unknown;
  outcomes?: unknown;
  pricing?: { volume?: unknown } | null;
}

/** Read the fields a row needs, and only those: a missing value stays null rather than guessed. */
function detailOf(raw: RawDetailShape): MarketDetail {
  return {
    sportsLine: asLine(raw.sportsLine),
    sportsMarketType: asText(raw.sportsMarketType),
    rulesPrimary: asText(raw.rulesPrimary),
    rulesSecondary: asText(raw.rulesSecondary),
    openTime: asCloseTime(raw.openTime),
    volumeUsd: asVolumeUsd(raw.pricing?.volume),
    outcomes: asOutcomes(raw.outcomes),
  };
}

/** The same shape, copied field by field from an already-normalised market. */
function pickDetail(facts: MarketDetail): MarketDetail {
  return {
    sportsLine: facts.sportsLine,
    sportsMarketType: facts.sportsMarketType,
    rulesPrimary: facts.rulesPrimary,
    rulesSecondary: facts.rulesSecondary,
    openTime: facts.openTime,
    volumeUsd: facts.volumeUsd,
    outcomes: facts.outcomes,
  };
}

interface RawBulkMarket extends RawDetailShape {
  marketId?: unknown;
  closeTime?: unknown;
}

interface RawBulkEvent {
  metadata?: { title?: unknown } | null;
  markets?: RawBulkMarket[] | null;
}

/** A bulk page's markets carry exactly the facts a lookup does, so the index keys on the same shape. */
type BulkIndex = MarketFacts;

/** Last successful bulk page. A 429 on refresh must not erase close times we already know. */
let lastGoodBulk: Map<string, BulkIndex> | null = null;

const readBulkMarkets = createCachedRead(async () => {
  const body = await jupGet<{ data?: RawBulkEvent[] }>("/prediction/v1/events?includeMarkets=true&limit=10");
  const index = new Map<string, BulkIndex>();
  for (const event of body.data ?? []) {
    const rawTitle = event.metadata?.title;
    const eventTitle = typeof rawTitle === "string" && rawTitle.trim() ? rawTitle.trim() : null;
    for (const market of event.markets ?? []) {
      const marketId = typeof market.marketId === "string" ? market.marketId.trim() : "";
      const closeTime = asCloseTime(market.closeTime);
      // A market with no id or no close time cannot contribute truth to this index.
      if (!marketId || closeTime === null) continue;
      index.set(marketId, { ...detailOf(market), closeTime, eventTitle });
    }
  }
  if (index.size > 0) lastGoodBulk = index;
  return index;
}, MARKET_META_TTL_MS);

/**
 * What upstream said, without `closed`: `closed` is a fact about the clock, so it is derived
 * per caller from the cached close time instead of frozen into a 10s-old cache entry.
 */
interface MarketFacts extends MarketDetail {
  closeTime: number | null;
  eventTitle: string | null;
}

interface CachedFacts extends MarketFacts {
  at: number;
}

const factsById = new Map<string, CachedFacts>();
const inFlightById = new Map<string, Promise<MarketFacts | null>>();

/**
 * BK-35: facts read by the previous process, still inside the freshness window. Loaded once, on
 * the first read that needs them, so a restart does not begin with an empty map. Anything the
 * file offers that is older than `MARKET_META_TTL_MS` was already dropped by the loader.
 */
let hydrated = false;
function hydrateFactsOnce(): void {
  if (hydrated) return;
  hydrated = true;
  for (const [marketId, facts] of loadStoredFacts(MARKET_META_TTL_MS)) {
    if (!factsById.has(marketId)) factsById.set(marketId, facts);
  }
}

/**
 * Remember facts and schedule a disk write. Every path that learns something new about a market
 * goes through here, so what is saved is exactly what the process knows.
 */
function rememberFacts(marketId: string, facts: MarketFacts, at: number = Date.now()): void {
  factsById.set(marketId, { ...facts, at });
  requestStoreSave(() => factsById);
}

function metaOf(facts: MarketFacts, nowMs: number): MarketMeta {
  return {
    ...pickDetail(facts),
    closeTime: facts.closeTime,
    closed: isClosed(facts.closeTime, nowMs),
    eventTitle: facts.eventTitle,
  };
}

/** Reject after `ms` so one slow lookup cannot hold the tape for the shared 12s wrapper timeout. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`market lookup exceeded ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RawMarket extends RawDetailShape {
  closeTime?: unknown;
  eventTitle?: unknown;
}

async function requestFacts(marketId: string): Promise<MarketFacts> {
  const market = await withTimeout(
    jupGet<RawMarket>(`/prediction/v1/markets/${encodeURIComponent(marketId)}`),
    MARKET_LOOKUP_TIMEOUT_MS,
  );
  const rawTitle = market.eventTitle;
  return {
    ...detailOf(market),
    closeTime: asCloseTime(market.closeTime),
    eventTitle: typeof rawTitle === "string" && rawTitle.trim() ? rawTitle.trim() : null,
  };
}

/**
 * One market, one request (plus backoff retries when the gateway throttles). A failure returns
 * null and is not cached: "throttled" is not "unknown", and the next read must be allowed to
 * try again.
 */
async function fetchFacts(marketId: string): Promise<MarketFacts | null> {
  for (let attempt = 0; attempt <= RETRY_BACKOFF_MS.length; attempt += 1) {
    try {
      return await requestFacts(marketId);
    } catch (error) {
      // BK-32: the wrapper now preserves 429 and 5xx instead of mapping every failure to 502;
      // both mean "throttled or broken upstream", so both back off the same way. 404 is a
      // market that does not exist.
      const throttled = error instanceof JupiterError && (error.status === 429 || error.status >= 500);
      if (!throttled) return null;
      const backoff = RETRY_BACKOFF_MS[attempt];
      if (backoff === undefined) {
        throttledUntil = Date.now() + MARKET_THROTTLE_COOLDOWN_MS;
        return null;
      }
      await wait(backoff + Math.floor(Math.random() * 150));
    }
  }
  return null;
}

/** Facts read within the TTL window, or null. Never spends a request. */
function freshFacts(marketId: string): MarketFacts | null {
  const cached = factsById.get(marketId);
  return cached && Date.now() - cached.at < MARKET_META_TTL_MS ? cached : null;
}

async function lookupMarket(marketId: string, nowMs: number): Promise<MarketMeta> {
  const cached = freshFacts(marketId);
  if (cached) return metaOf(cached, nowMs);

  const pending = inFlightById.get(marketId);
  if (pending) {
    const shared = await pending;
    return shared ? metaOf(shared, nowMs) : UNRESOLVED_MARKET;
  }

  const request = fetchFacts(marketId);
  inFlightById.set(marketId, request);
  try {
    const facts = await request;
    if (!facts) return UNRESOLVED_MARKET;
    rememberFacts(marketId, facts);
    return metaOf(facts, nowMs);
  } finally {
    inFlightById.delete(marketId);
  }
}

/** Resolve the misses in sequence, stopping when the phase budget is spent. */
async function lookupMisses(
  marketIds: readonly string[],
  nowMs: number,
  deadlineMs: number = Date.now() + MARKET_MISS_BUDGET_MS,
): Promise<Map<string, MarketMeta>> {
  const out = new Map<string, MarketMeta>();
  for (const marketId of marketIds) {
    // A market already read inside the TTL costs no request, so the phase budget and a 429
    // cooldown must not discard it: that is how a row lost the line, volume and close time
    // it had shown a second earlier.
    const cached = freshFacts(marketId);
    if (cached) {
      out.set(marketId, metaOf(cached, nowMs));
      continue;
    }
    // Stop at the budget or at the first refusal: one 429 means the rest will 429 too.
    if (Date.now() >= deadlineMs || isThrottled()) break;
    out.set(marketId, await lookupMarket(marketId, nowMs));
  }
  return out;
}

/**
 * Resolve close time, closed and event title for the given market ids.
 *
 * Returns an entry for every id asked for: bulk hits first, then up to `MARKET_LOOKUP_CAP`
 * individual lookups, and `UNRESOLVED_MARKET` for the remainder. Never throws — a dead upstream
 * degrades to `closeTime: null`, which renders as "unknown" rather than as a finished market.
 */
export async function resolveMarketMeta(ids: readonly string[], nowMs: number = Date.now()): Promise<Map<string, MarketMeta>> {
  const unique = [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
  const resolved = new Map<string, MarketMeta>();
  if (unique.length === 0) return resolved;

  // BK-35: whatever the previous process already paid for, before the first lookup of this one.
  hydrateFactsOnce();

  let bulk = new Map<string, BulkIndex>();
  try {
    bulk = await readBulkMarkets();
  } catch {
    // No fresh bulk page: fall back to the last one we read, then to the per-id cap.
    bulk = lastGoodBulk ?? bulk;
  }

  const misses: string[] = [];
  for (const marketId of unique) {
    const hit = bulk.get(marketId);
    if (hit) {
      // The bulk page is the cheap source, so a hit is worth keeping: it goes to the same store
      // the per-id lookups use, at the moment it was actually read rather than on every poll.
      if (!freshFacts(marketId)) rememberFacts(marketId, hit);
      resolved.set(marketId, {
        ...pickDetail(hit),
        closeTime: hit.closeTime,
        closed: isClosed(hit.closeTime, nowMs),
        eventTitle: hit.eventTitle,
      });
    } else {
      resolved.set(marketId, UNRESOLVED_MARKET);
      misses.push(marketId);
    }
  }

  if (misses.length > 0) {
    const looked = await lookupMisses(misses.slice(0, MARKET_LOOKUP_CAP), nowMs);
    for (const [marketId, meta] of looked) resolved.set(marketId, meta);
  }

  return resolved;
}

/**
 * Add the market facts a row prints (close time, closed, and BK-29's verbatim detail) without
 * touching anything else in the row: the tape's own serializer stays the only place the rest
 * of the shape is built.
 */
export interface MarketRowDetail extends Omit<MarketDetail, "volumeUsd"> {
  closeTime: number | null;
  closed: boolean;
  /** `pricing.volume` renamed for the row: USD. */
  marketVolumeUsd: number | null;
}

export function attachMarketMeta<T extends { marketId: string }>(
  rows: readonly T[],
  meta: ReadonlyMap<string, MarketMeta>,
): (T & MarketRowDetail)[] {
  return rows.map((row) => {
    const resolved = meta.get(row.marketId) ?? UNRESOLVED_MARKET;
    return {
      ...row,
      closeTime: resolved.closeTime,
      closed: resolved.closed,
      sportsLine: resolved.sportsLine,
      sportsMarketType: resolved.sportsMarketType,
      rulesPrimary: resolved.rulesPrimary,
      rulesSecondary: resolved.rulesSecondary,
      openTime: resolved.openTime,
      marketVolumeUsd: resolved.volumeUsd,
      outcomes: resolved.outcomes,
    };
  });
}
