/**
 * BK-38 — the pure half of "sell a position". No React, no network, so the wording and the
 * request shape can be tested without a wallet.
 *
 * The contract is fixed in tickets/BK-38_a-position-you-can-leave.md: four fields, nothing else,
 * and `positionPubkey` is the position's own public key — in `OpenPosition` that is `id`.
 */

import type { OpenPosition } from "@/lib/feed";

export interface SellRequest {
  ownerPubkey: string;
  marketId: string;
  positionPubkey: string;
  side: "yes" | "no";
}

/** The body for POST /api/mirror/sell. Whole position: no `contracts`, which is what sells all of it. */
export function buildSellRequest(position: OpenPosition, ownerPubkey: string): SellRequest {
  return {
    ownerPubkey,
    marketId: position.marketId,
    positionPubkey: position.id,
    side: position.side,
  };
}

/** Busy is not the caller's mistake, and it is not a sale. */
export const SELL_BUSY_MESSAGE =
  "Jupiter is busy right now, so nothing was sold. Your position is untouched — try again in a few seconds.";

/** The server said nothing useful, or the reply was not JSON at all. */
export const SELL_FAILED_MESSAGE = "The sale could not be built, so nothing was sold. Try again in a moment.";

/** A refusal that arrived before anything was signed, or null when the request succeeded. */
export function sellRefusalMessage(status: number, message: string | null): string | null {
  if (status >= 200 && status < 300) return null;
  const said = message?.trim() ?? "";
  // BK-37's shape: the gateway answers 400 with a rate-limit body, and the route turns it into a 503.
  if (status === 429 || /busy|too many requests|rate.?limit/i.test(said)) return SELL_BUSY_MESSAGE;
  // Everything else is the server's own sentence, shown as it was written: it knows why.
  return said || SELL_FAILED_MESSAGE;
}

/** The market this position is in, for a label a screen reader can read out of context. */
export function sellMarketName(position: OpenPosition): string {
  return position.marketTitle.trim() || position.eventTitle.trim() || "this market";
}

/** Accessible name for the row's Sell button: names the market, the side and the size. */
export function sellButtonLabel(position: OpenPosition): string {
  return `Sell ${position.sharesText} ${position.side.toUpperCase()} on ${sellMarketName(position)}`;
}
