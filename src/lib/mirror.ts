/**
 * The Mirror contract: one request shape in, one Jupiter order payload out.
 *
 * Pure on purpose — no fetch, no Next, no env — so the route stays a thin adapter
 * and the rules (side → isYes, dollars → micro-USD, address validity) are testable
 * without a server. `src/lib/units.ts` remains the one place money is converted.
 */

import { isSolanaAddress, MAX_USD, MIN_USD, USDC_MINT, usdToMicro } from "./units.ts";

export type MirrorSide = "yes" | "no";

export interface MirrorRequest {
  marketId: string;
  side: MirrorSide;
  amountUsd: number;
  account: string;
}

/** Exactly the body Jupiter's POST /prediction/v1/orders expects. */
export interface JupiterOrderPayload {
  ownerPubkey: string;
  marketId: string;
  isYes: boolean;
  isBuy: true;
  depositAmount: string;
  depositMint: string;
}

const ALLOWED_FIELDS = ["marketId", "side", "amountUsd", "account"] as const;
const MAX_MARKET_ID = 200;

/** The row's side is the trade's side: mirroring a NO back buys NO. */
export function buildOrderPayload(request: MirrorRequest): JupiterOrderPayload {
  return {
    ownerPubkey: request.account,
    marketId: request.marketId,
    isYes: request.side === "yes",
    isBuy: true,
    depositAmount: usdToMicro(request.amountUsd),
    depositMint: USDC_MINT,
  };
}

export type MirrorRequestResult = { ok: true; value: MirrorRequest } | { ok: false; message: string };

function reject(message: string): MirrorRequestResult {
  return { ok: false, message };
}

/**
 * Validates an untrusted body. Rejects unknown fields rather than ignoring them so a
 * client cannot smuggle a second amount or a different mint past the sheet.
 */
export function parseMirrorRequest(body: unknown): MirrorRequestResult {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return reject("Body must be a JSON object: { marketId, side, amountUsd, account }.");
  }
  const record = body as Record<string, unknown>;

  for (const key of Object.keys(record)) {
    if (!(ALLOWED_FIELDS as readonly string[]).includes(key)) {
      return reject(`Unexpected field "${key}". Mirror accepts marketId, side, amountUsd, account.`);
    }
  }

  const { marketId, side, amountUsd, account } = record;

  if (typeof marketId !== "string" || marketId.trim() === "") {
    return reject("marketId must be a non-empty string.");
  }
  if (marketId.length > MAX_MARKET_ID) {
    return reject(`marketId must be at most ${MAX_MARKET_ID} characters.`);
  }

  if (side !== "yes" && side !== "no") {
    return reject('side must be "yes" or "no".');
  }

  if (typeof amountUsd !== "number" || !Number.isFinite(amountUsd)) {
    return reject(`amountUsd must be a number between $${MIN_USD} and $${MAX_USD}.`);
  }
  if (amountUsd < MIN_USD || amountUsd > MAX_USD) {
    return reject(`amountUsd must be between $${MIN_USD} and $${MAX_USD}.`);
  }

  if (typeof account !== "string" || !isSolanaAddress(account)) {
    return reject("account must be a valid Solana wallet address.");
  }

  return { ok: true, value: { marketId: marketId.trim(), side, amountUsd, account } };
}
