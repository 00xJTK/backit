/**
 * BK-32: the words the market page is allowed to print.
 *
 * "MARKET CLOSED" is a statement of fact about the market, so it may only come from an upstream
 * body (or the clock). A busy gateway gets its own badge, and old prices say how old they are.
 */

import { betAge } from "./labels.ts";

export const MARKET_BUSY_BADGE = "BACK OR FADE · MARKET BUSY";
export const MARKET_UNAVAILABLE_BADGE = "BACK OR FADE · MARKET UNAVAILABLE";

export const MARKET_BUSY_TITLE = "Jupiter is busy, not closed";
export const MARKET_BUSY_MESSAGE =
  "The upstream quote service is rate limiting us, so this market's prices did not load. The market has not closed and this link still works — try again in a moment.";

const UNAVAILABLE_MESSAGE = "This market could not be read from Jupiter. Its state is unknown, not closed.";

export type UnavailableKind = "busy" | "missing" | "failed";

export function unavailableBadge(kind: UnavailableKind): string {
  return kind === "busy" ? MARKET_BUSY_BADGE : MARKET_UNAVAILABLE_BADGE;
}

export function unavailableTitle(kind: UnavailableKind): string {
  return kind === "busy" ? MARKET_BUSY_TITLE : "Market unavailable";
}

export function unavailableMessage(kind: UnavailableKind, upstream: string | null): string {
  if (kind === "busy") return MARKET_BUSY_MESSAGE;
  const base = kind === "missing" ? "Jupiter has no market with this id." : UNAVAILABLE_MESSAGE;
  return upstream ? `${base} (${upstream})` : base;
}

/** "14:05" in UTC — the server has no viewer zone, so it names the zone it used. */
function utcClock(epochMs: number): string {
  return new Date(epochMs).toISOString().slice(11, 16);
}

/**
 * The honest line above a slightly old body: when it was read, how old that is, and why it is
 * not being refreshed. Never phrased as if the price were live.
 */
export function staleNotice(readAt: number, now: number): string {
  return `Prices as of ${utcClock(readAt)} UTC (${betAge(readAt, now)}) · Jupiter is busy, retrying`;
}
