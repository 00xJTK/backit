/**
 * The rolling buffer the live tape keeps in the browser.
 *
 * The feed hands out exactly 20 rows and ignores limit/offset/cursor, so anything longer than
 * 20 is whatever we have seen since the page opened. These functions are pure and tested:
 * merge (dedupe by id, newest first, hard cap), the $25 filter, and the two labels that say
 * honestly how old the buffer is.
 */

import type { TradeRow } from "./tape.ts";

/** The most rows a tab holds. 60 = three feed pages' worth of the last backs seen. */
export const BUFFER_CAP = 60;

/** $25 in micro-USD. The feed is mostly small: filtering server-side is not possible. */
export const MIN_FILTER_MICRO = 25_000_000;

/** Milliseconds for ordering; an unparseable stamp sorts last instead of poisoning the sort. */
function timeOf(row: TradeRow): number {
  const parsed = Date.parse(row.timestamp);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * BK-28: the live tape is live bets only. A market whose close time has passed is not
 * tradable, whatever the trade feed says about the match time, so its fills are dropped
 * here. The `closed` flag resolved in `markets.ts` is authoritative; a close time already in
 * the past closes a row even when the flag has not caught up. The market page reads the
 * unfiltered feed, because there the closed fills are the history.
 */
export function liveTrades<T extends Pick<TradeRow, "closed" | "closeTime">>(
  rows: readonly T[],
  nowMs: number = Date.now(),
): T[] {
  return rows.filter((row) => {
    if (row.closed === true) return false;
    const closeTime = row.closeTime;
    return !(typeof closeTime === "number" && Number.isFinite(closeTime) && closeTime * 1000 < nowMs);
  });
}

/**
 * Merge what we hold with a fresh page from the feed: one row per trade id (the newer copy
 * wins, so a corrected row replaces the one on screen), newest first, never more than `cap`.
 * Closed markets never enter or stay in the result. Returning a new array keeps React state
 * updates honest.
 */
export function mergeTrades(
  held: readonly TradeRow[],
  incoming: readonly TradeRow[],
  cap: number = BUFFER_CAP,
  nowMs: number = Date.now(),
  keepClosed = false,
): TradeRow[] {
  const byId = new Map<string, TradeRow>();
  for (const row of held) byId.set(row.id, row);
  for (const row of incoming) byId.set(row.id, row);
  // BK-46: the tape window keeps closed fills and marks them, so fifty rows can be shown and a
  // quiet night is not an empty strip. Callers that want the live-only list pass nothing.
  const merged = keepClosed ? [...byId.values()] : liveTrades([...byId.values()], nowMs);
  return merged
    .sort((left, right) => timeOf(right) - timeOf(left))
    .slice(0, cap);
}

/** Client-side size filter: `$25+` keeps rows of exactly $25.00 too. */
export function filterByMinAmount(rows: readonly TradeRow[], minMicro: number = MIN_FILTER_MICRO): TradeRow[] {
  return rows.filter((row) => row.amountUsd >= minMicro);
}

/** The tape's steady poll beat. */
export const TAPE_POLL_MS = 10_000;
/** BK-34: the fast beat used while a poll is still missing detail for some of its rows. */
export const TAPE_SHORT_POLL_MS = 2_500;
/** Consecutive fast beats allowed before falling back to the steady one. */
export const TAPE_SHORT_RETRIES = 2;

/**
 * BK-34: true when a poll carries a row whose market did not resolve.
 *
 * A resolved market always has a close time and an unresolved one never does: BK-29 fills the
 * rest of the detail (line, rules, volume) from the same lookup, so `closeTime` is the single
 * honest tell. Such a row prints its title and nothing else until a later poll buys the lookup,
 * which on a busy feed is up to a whole steady beat away.
 */
export function rowsNeedDetail(rows: readonly Pick<TradeRow, "closeTime">[]): boolean {
  return rows.some((row) => row.closeTime === null || row.closeTime === undefined);
}

/**
 * The delay before the next poll. Two fast beats when the last poll came back short, then the
 * steady beat: the server resolves the remainder from its own cache on the next read, so one
 * fast retry usually fills the rows, and a feed that stays short must not spin the key.
 */
export function nextPollDelayMs(short: boolean, retriesSoFar: number): number {
  return short && retriesSoFar <= TAPE_SHORT_RETRIES ? TAPE_SHORT_POLL_MS : TAPE_POLL_MS;
}

function pad(value: number): string {
  return value.toString().padStart(2, "0");
}

/**
 * `HH:MM:SS UTC`, built from UTC getters rather than `toLocaleTimeString`: the server and the
 * browser would otherwise disagree by a timezone and hydration would rewrite the label.
 */
export function clockTime(iso: string | null): string {
  if (!iso) return "--:--:-- UTC";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "--:--:-- UTC";
  return `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())} UTC`;
}

/** How long ago a back landed, coarse enough not to tick between a server render and hydration. */
export function relativeTime(iso: string, now: number = Date.now()): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return "just now";
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  if (seconds < 30) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return `${seconds}s ago`;
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function str(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function optionalText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function optionalStrings(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const strings = value.filter((entry): entry is string => typeof entry === "string");
  return strings.length > 0 ? strings : null;
}

/**
 * `/api/trades` is our own route, but it is still a network response: a row is accepted only
 * when every field the row renders is present and of the right type, and a malformed row is
 * dropped rather than rendered as `NaN` or `undefined`.
 */
export function parseTradeRows(value: unknown): TradeRow[] {
  if (!Array.isArray(value)) return [];
  const rows: TradeRow[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const raw = item as Record<string, unknown>;
    const id = str(raw.id);
    const ownerPubkey = str(raw.ownerPubkey);
    const marketId = str(raw.marketId);
    const eventTitle = str(raw.eventTitle);
    const marketTitle = str(raw.marketTitle);
    const side = str(raw.side);
    const amountUsd = num(raw.amountUsd);
    const priceUsd = num(raw.priceUsd);
    const timestamp = str(raw.timestamp);
    const closeTime = num(raw.closeTime);
    if (!id || !ownerPubkey || !marketId || eventTitle === null || marketTitle === null) continue;
    if (side !== "yes" && side !== "no") continue;
    if (amountUsd === null || priceUsd === null || !timestamp) continue;
    rows.push({
      id,
      ownerPubkey,
      marketId,
      eventTitle,
      marketTitle,
      eventImageUrl: str(raw.eventImageUrl),
      side,
      action: raw.action === "sell" ? "sell" : "buy",
      amountUsd,
      priceUsd,
      timestamp,
      closeTime: closeTime === null ? null : Math.round(closeTime),
      closed: raw.closed === true,
      sportsLine: optionalText(raw.sportsLine),
      sportsMarketType: optionalText(raw.sportsMarketType),
      rulesPrimary: optionalText(raw.rulesPrimary),
      rulesSecondary: optionalText(raw.rulesSecondary),
      openTime: num(raw.openTime),
      marketVolumeUsd: num(raw.marketVolumeUsd),
      outcomes: optionalStrings(raw.outcomes),
    });
  }
  return rows;
}
