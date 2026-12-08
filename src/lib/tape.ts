/**
 * The one place the tape's money units are converted.
 *
 * Jupiter returns both `priceUsd` and `amountUsd` in micro-USD: 860000 is 86c and $0.86;
 * 1207782000 is $1,207.78. Cents are micro / 10_000, dollars are micro / 1_000_000.
 * Never divide a value twice, and never format one straight into JSX.
 */

import { createCachedRead } from "./feed-cache.ts";

export type TradeSide = "yes" | "no";

export interface TradeRow {
  id: string;
  ownerPubkey: string;
  marketId: string;
  eventTitle: string;
  marketTitle: string;
  eventImageUrl: string | null;
  side: TradeSide;
  action: "buy" | "sell";
  /** micro-USD */
  amountUsd: number;
  /** micro-USD */
  priceUsd: number;
  timestamp: string;
  /** unix seconds; null when the market could not be resolved (BK-24) */
  closeTime?: number | null;
  /** true only when the close time has passed, never from upstream status (BK-24) */
  closed?: boolean;
  /**
   * BK-29: market detail carried by `attachMarketMeta`, verbatim from upstream. Every field is
   * optional because a row is still honest without it: a missing line is absent, not guessed.
   */
  sportsLine?: string | null;
  sportsMarketType?: string | null;
  rulesPrimary?: string | null;
  rulesSecondary?: string | null;
  /** unix seconds */
  openTime?: number | null;
  /** USD, `pricing.volume` (the market field is dollars; only trade amounts are micro-USD) */
  marketVolumeUsd?: number | null;
  outcomes?: string[] | null;
}

const MICRO = 1_000_000;

export function microToCents(micro: number): number {
  return Math.round(micro / 10_000);
}

export function microToUsd(micro: number): number {
  return micro / MICRO;
}

export function formatCents(micro: number): string {
  const cents = microToCents(micro);
  // Long-shot markets price below a cent; "0c" would read as free, so they say "<1c".
  if (cents === 0) return micro > 0 ? "<1c" : "0c";
  return `${cents}c`;
}

export function formatUsd(micro: number): string {
  const usd = microToUsd(micro);
  // Cents are kept below a million dollars: a $1,207.78 back must not read as "$1,208".
  // Above that the number is an aggregate (event volume), and an exact figure is unreadable.
  if (usd >= 1_000_000_000) return `$${(usd / 1_000_000_000).toFixed(2)}B`;
  if (usd >= 1_000_000) return `$${(usd / 1_000_000).toFixed(2)}M`;
  return `$${usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function shortWallet(pubkey: string): string {
  return `${pubkey.slice(0, 4)}…${pubkey.slice(-4)}`;
}

export interface RawTrade {
  id: string;
  ownerPubkey: string;
  marketId: string;
  eventTitle?: string;
  marketTitle?: string;
  eventImageUrl?: string | null;
  side?: string;
  action?: string;
  amountUsd?: string | number;
  priceUsd?: string | number;
  timestamp?: string;
}

/**
 * The feed sends `timestamp` as unix seconds ("1796423648"), not ISO. Everything downstream
 * orders and labels rows by time, so it is normalised here once: seconds become milliseconds,
 * an ISO string is kept, and an unusable value falls back to now rather than to 1970.
 */
export function toIsoTimestamp(value: unknown): string {
  const numeric =
    typeof value === "number" ? value : typeof value === "string" && /^\d+$/.test(value.trim()) ? Number(value) : NaN;
  if (Number.isFinite(numeric)) {
    // Anything past 1e12 is already milliseconds (year 2001+ in seconds is 1e9).
    const ms = numeric > 1e12 ? numeric : numeric * 1000;
    const date = new Date(ms);
    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return new Date(parsed).toISOString();
  }
  return new Date().toISOString();
}

/** Map one API row to the shape the UI renders. Throws on an unusable row rather than rendering a lie. */
export function toTradeRow(raw: RawTrade): TradeRow {
  const side = String(raw.side ?? "").toLowerCase();
  if (side !== "yes" && side !== "no") throw new Error(`unusable side: ${raw.side}`);
  const amount = Number(raw.amountUsd ?? NaN);
  const price = Number(raw.priceUsd ?? NaN);
  if (!Number.isFinite(amount) || !Number.isFinite(price)) throw new Error("unusable amounts");
  return {
    id: String(raw.id),
    ownerPubkey: String(raw.ownerPubkey),
    marketId: String(raw.marketId),
    eventTitle: String(raw.eventTitle ?? ""),
    marketTitle: String(raw.marketTitle ?? ""),
    eventImageUrl: raw.eventImageUrl ?? null,
    side,
    action: String(raw.action ?? "buy").toLowerCase() === "sell" ? "sell" : "buy",
    amountUsd: amount,
    priceUsd: price,
    timestamp: toIsoTimestamp(raw.timestamp),
  };
}

const API = "https://api.jup.ag/prediction/v1";

const readFeed = createCachedRead(async () => {
  const key = process.env.JUPITER_API_KEY;
  const res = await fetch(`${API}/trades`, {
    headers: key ? { "x-api-key": key } : {},
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`trades feed returned ${res.status}`);
  const body = (await res.json()) as { data?: RawTrade[] };
  const rows: TradeRow[] = [];
  for (const raw of body.data ?? []) {
    try {
      rows.push(toTradeRow(raw));
    } catch {
      // skip an unusable row; the tape shows money that is real or nothing
    }
  }
  return rows;
});

/**
 * BK-36: the feed hands back exactly twenty fills per read and ignores every paging parameter
 * (measured 2026-12-08: `limit`, `offset`, `cursor`, `page`, `skip`, `before` and `after` all
 * returned the same twenty rows). So a tape longer than twenty can only be built from what the
 * process has already seen: each read is merged into a rolling window, and the window is what the
 * routes serve. A first visitor after a restart still starts at twenty and reaches fifty within a
 * couple of polls, which is the honest ceiling of this endpoint.
 */
export const TAPE_HISTORY_CAP = 60;

/** Newest first, one row per trade id, capped. Pure so the merge can be proved without a clock. */
export function mergeTradeHistory(
  previous: readonly TradeRow[],
  incoming: readonly TradeRow[],
  cap: number = TAPE_HISTORY_CAP,
): TradeRow[] {
  const byId = new Map<string, TradeRow>();
  for (const row of incoming) byId.set(row.id, row);
  for (const row of previous) if (!byId.has(row.id)) byId.set(row.id, row);
  return [...byId.values()]
    .sort((left, right) => Date.parse(right.timestamp) - Date.parse(left.timestamp) || (left.id < right.id ? 1 : -1))
    .slice(0, cap);
}

let history: TradeRow[] = [];

/**
 * The global feed, cached in-process for 10s so N visitors cost one upstream call, not N:
 * the API key is a 10 rps tier and the page must not be able to exhaust it.
 */
/** The tape keeps this many fills and serves up to this many; the two are deliberately close. */
export const TAPE_SERVE = 50;

export async function getRecentTrades(limit = TAPE_SERVE): Promise<TradeRow[]> {
  const rows = await readFeed();
  history = mergeTradeHistory(history, rows);
  return history.slice(0, limit);
}

