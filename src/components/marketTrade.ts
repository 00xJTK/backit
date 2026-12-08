/**
 * BK-41 — the pure half of "trade this market from its own page". No React, no network.
 *
 * The page shows one market (YES at `yesCents`, NO at `noCents`), so its "row side" is always
 * YES: `back` buys YES, `fade` buys NO. That is the same rule the tape uses in
 * `src/lib/mirror.ts`, and the body here is the same six fields `parseMirrorRequest` accepts —
 * one order endpoint, not a second trading path.
 */

import { MAX_USD, MIN_USD } from "../lib/units.ts";

export type MarketTradeVariant = "back" | "fade";

/** Exactly the body POST /api/mirror/order accepts. `side` is this market's headline side. */
export interface MarketOrderRequest {
  marketId: string;
  side: "yes";
  variant: MarketTradeVariant;
  isYes: boolean;
  amountUsd: number;
  account: string;
}

/** Back takes YES; fade takes the other side of the same binary market. */
export function tradeSideForVariant(variant: MarketTradeVariant): "yes" | "no" {
  return variant === "back" ? "yes" : "no";
}

/** The side this variant buys, as Jupiter's `isYes`. Never trusted from the display. */
export function resolveIsYes(variant: MarketTradeVariant): boolean {
  return tradeSideForVariant(variant) === "yes";
}

export function buildMarketOrderRequest(
  marketId: string,
  variant: MarketTradeVariant,
  amountUsd: number,
  account: string,
): MarketOrderRequest {
  return {
    marketId,
    side: "yes",
    variant,
    isYes: resolveIsYes(variant),
    amountUsd,
    account,
  };
}

export function tradeSideLabel(variant: MarketTradeVariant): "YES" | "NO" {
  return tradeSideForVariant(variant) === "yes" ? "YES" : "NO";
}

export function tradeActionLabel(variant: MarketTradeVariant): string {
  return variant === "back" ? "Back YES" : "Fade NO";
}

/**
 * The price this market page shows for a variant, in cents, or null when Jupiter has no
 * quote. A 0c quote is not a free trade, so it reads as "no quote" and the control is disabled.
 */
export function quoteCentsFor(variant: MarketTradeVariant, yesCents: number, noCents: number): number | null {
  const cents = variant === "back" ? yesCents : noCents;
  return Number.isFinite(cents) && cents > 0 ? cents : null;
}

export function quoteLabel(cents: number | null): string {
  return cents === null ? "no quote" : `${cents}c`;
}

/** The stake the chips and the custom field may submit, or the sentence that explains why not. */
export function parseStake(raw: string): { ok: true; value: number } | { ok: false; message: string } {
  const trimmed = raw.trim();
  const value = Number(trimmed);
  if (trimmed === "" || !Number.isFinite(value)) {
    return { ok: false, message: `Enter an amount between $${MIN_USD} and $${MAX_USD} USDC.` };
  }
  if (value < MIN_USD || value > MAX_USD) {
    return { ok: false, message: `Amount must be between $${MIN_USD} and $${MAX_USD} USDC.` };
  }
  return { ok: true, value: Math.round(value) };
}

/**
 * The price the order actually filled at, derived from the endpoint's own `contracts` for the
 * dollars sent — so the drawer can print the endpoint's quote before asking for a signature
 * rather than repeating the page's older quote. Null when the numbers cannot support a price.
 */
export function orderFillCents(amountUsd: number, contracts: string): number | null {
  const parsed = Number(contracts);
  if (!Number.isFinite(parsed) || parsed <= 0 || !Number.isFinite(amountUsd) || amountUsd <= 0) return null;
  const cents = Math.round((amountUsd * 100) / parsed);
  return Number.isFinite(cents) && cents > 0 ? cents : null;
}

/** "5.10 contracts at 98c" before the signature, or a plain contract count when no price. */
export function fillSummary(amountUsd: number, contracts: string): string {
  const count = Number(contracts);
  const shares = Number.isFinite(count) && count > 0 ? `${count.toFixed(2)} contracts` : "your order";
  const cents = orderFillCents(amountUsd, contracts);
  return cents === null ? shares : `${shares} at ${cents}c`;
}

/** Busy is not the caller's mistake, and it is not a trade. */
export const ORDER_BUSY_MESSAGE =
  "Jupiter is busy right now, so nothing was sent. Try again in a few seconds.";

/** The server said nothing useful, or the reply was not JSON at all. */
export const ORDER_FAILED_MESSAGE = "The order could not be built, so nothing was sent. Try again in a moment.";

/** A refusal that arrived before anything was signed, or null when the request succeeded. */
export function orderRefusalMessage(status: number, message: string | null): string | null {
  if (status >= 200 && status < 300) return null;
  const said = message?.trim() ?? "";
  // BK-37's shape: the gateway answers 400 with a rate-limit body, and the route turns it into a 503.
  if (status === 429 || /busy|too many requests|rate.?limit/i.test(said)) return ORDER_BUSY_MESSAGE;
  return said || ORDER_FAILED_MESSAGE;
}

/** A cancelled wallet prompt is routine: say plainly that nothing was sent. */
export function signatureFailure(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  if (/reject|cancel|declin/i.test(raw)) return "Signature cancelled in your wallet. Nothing was sent.";
  return "Solana did not accept this order, so nothing was sent. Check My Positions before trying again.";
}
