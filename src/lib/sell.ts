/**
 * The sell contract: one request shape in, one Jupiter prediction order payload out.
 *
 * Pure on purpose — no fetch, no Next, no env — so the route stays a thin adapter and the
 * rules (which position is sold, which side, what the upstream body looks like) are testable
 * without a server.
 *
 * Measured 2026-12-08 against the live gateway: `isBuy: false` without a `positionPubkey` is
 * refused with "Please select a position to sell", and with one it builds a base64
 * transaction that sells that position. `contracts` is the quantity field, and leaving it
 * out sells the whole position — which is the only thing this ticket sells. `depositAmount`
 * is ignored on a sell (50 USDC, 158.03 and 200 USDC all built the same full 158.03), so the
 * "1" here is a placeholder carried because every working request had the field, never a
 * price.
 */

import { isSolanaAddress, USDC_MINT } from "./units.ts";

export type SellSide = "yes" | "no";

export interface SellRequest {
  /** The wallet that signs. Jupiter refuses a position this wallet does not own. */
  ownerPubkey: string;
  marketId: string;
  /** The position account itself: this is what selects which position is sold. */
  positionPubkey: string;
  /** The side the position holds, not the side being bought. */
  side: SellSide;
}

/**
 * Exactly the body Jupiter's POST /prediction/v1/orders expects for a sell. `contracts` is
 * absent by design — sending it turns the order into a part sell.
 */
export interface JupiterSellPayload {
  ownerPubkey: string;
  marketId: string;
  positionPubkey: string;
  isYes: boolean;
  isBuy: false;
  depositMint: string;
  depositAmount: string;
}

const ALLOWED_FIELDS = ["ownerPubkey", "marketId", "positionPubkey", "side"] as const;
const MAX_MARKET_ID = 200;

/** Present because every measured working sell body carried it; ignored upstream. */
const IGNORED_SELL_DEPOSIT = "1";

/** The payload the server sends upstream. The side is the position's own side. */
export function buildSellPayload(request: SellRequest): JupiterSellPayload {
  return {
    ownerPubkey: request.ownerPubkey,
    marketId: request.marketId,
    positionPubkey: request.positionPubkey,
    isYes: request.side === "yes",
    isBuy: false,
    depositMint: USDC_MINT,
    depositAmount: IGNORED_SELL_DEPOSIT,
  };
}

export type SellRequestResult = { ok: true; value: SellRequest } | { ok: false; message: string };

function reject(message: string): SellRequestResult {
  return { ok: false, message };
}

/**
 * Validates an untrusted body. Rejects unknown fields rather than ignoring them: a body
 * carrying `contracts` or `depositAmount` is asking for something this route does not do
 * (a part sell, a dollar-denominated sell that the gateway would ignore), and silently
 * dropping it would sign a different order than the client displayed.
 */
export function parseSellRequest(body: unknown): SellRequestResult {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return reject("Body must be a JSON object: { ownerPubkey, marketId, positionPubkey, side }.");
  }
  const record = body as Record<string, unknown>;

  for (const key of Object.keys(record)) {
    if (!(ALLOWED_FIELDS as readonly string[]).includes(key)) {
      return reject(
        `Unexpected field "${key}". Sell accepts ownerPubkey, marketId, positionPubkey, side.`,
      );
    }
  }

  const { ownerPubkey, marketId, positionPubkey, side } = record;

  if (typeof ownerPubkey !== "string" || !isSolanaAddress(ownerPubkey)) {
    return reject("ownerPubkey must be the Solana wallet that holds the position.");
  }

  if (typeof marketId !== "string" || marketId.trim() === "") {
    return reject("marketId must be a non-empty string.");
  }
  if (marketId.length > MAX_MARKET_ID) {
    return reject(`marketId must be at most ${MAX_MARKET_ID} characters.`);
  }

  if (typeof positionPubkey !== "string" || !isSolanaAddress(positionPubkey)) {
    return reject("positionPubkey must be the Solana address of the position being sold.");
  }

  if (side !== "yes" && side !== "no") {
    return reject('side must be "yes" or "no": the side the position holds.');
  }

  return { ok: true, value: { ownerPubkey, marketId: marketId.trim(), positionPubkey, side } };
}
