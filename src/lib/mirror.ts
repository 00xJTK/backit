/**
 * The Mirror contract: one request shape in, one Jupiter order payload out.
 *
 * Pure on purpose — no fetch, no Next, no env — so the route stays a thin adapter
 * and the rules (row side + variant → isYes, dollars → micro-USD, address validity)
 * are testable without a server. `src/lib/units.ts` remains the one place money is
 * converted.
 *
 * Two controls share this one rule:
 *   back  — buy the row's own side      (row YES → isYes true)
 *   fade  — buy the other side of it    (row YES → isYes false)
 * `resolveIsYes` is the only place that inversion is written, and the route rejects a
 * body whose `isYes` does not agree with the `side` + `variant` it was given, so a
 * client cannot display one side and order the other.
 */

import { isSolanaAddress, MAX_USD, MIN_USD, USDC_MINT, usdToMicro } from "./units.ts";

export type MirrorSide = "yes" | "no";

export type MirrorVariant = "back" | "fade";

export interface MirrorRequest {
  marketId: string;
  /** The side the tape row shows. Not necessarily the side this trade buys. */
  side: MirrorSide;
  variant: MirrorVariant;
  /** The side this order buys, as the client displayed it. Must agree with side + variant. */
  isYes: boolean;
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

const ALLOWED_FIELDS = ["marketId", "side", "variant", "isYes", "amountUsd", "account"] as const;
const MAX_MARKET_ID = 200;

/** back takes the row's side; fade takes the other side of the same market. */
export function tradeSideFor(rowSide: MirrorSide, variant: MirrorVariant): MirrorSide {
  if (variant === "back") return rowSide;
  return rowSide === "yes" ? "no" : "yes";
}

/** The one rule behind both controls: a row's side plus the variant yields Jupiter's isYes. */
export function resolveIsYes(rowSide: MirrorSide, variant: MirrorVariant): boolean {
  return tradeSideFor(rowSide, variant) === "yes";
}

const FULL_PRICE_MICRO = 1_000_000;

/**
 * A binary market's two sides price against $1, so the side opposite a row that last
 * traded at p is quoted near 1 − p. Derived from the row's own Jupiter price, never a
 * constant, and clamped so a crossed or one-sided quote cannot render below 0c or above 100c.
 */
export function oppositeSidePriceMicro(priceUsd: number): number {
  const complement = FULL_PRICE_MICRO - priceUsd;
  if (!Number.isFinite(complement)) return 0;
  return Math.min(FULL_PRICE_MICRO, Math.max(0, complement));
}

/** The payload the server sends upstream. `isYes` is recomputed here, never trusted from the body. */
export function buildOrderPayload(request: MirrorRequest): JupiterOrderPayload {
  return {
    ownerPubkey: request.account,
    marketId: request.marketId,
    isYes: resolveIsYes(request.side, request.variant),
    isBuy: true,
    depositAmount: usdToMicro(request.amountUsd),
    depositMint: USDC_MINT,
  };
}

export type MirrorRequestResult = { ok: true; value: MirrorRequest } | { ok: false; message: string };

function reject(message: string): MirrorRequestResult {
  return { ok: false, message };
}

function isVariant(value: unknown): value is MirrorVariant {
  return value === "back" || value === "fade";
}

/**
 * Validates an untrusted body. Rejects unknown fields rather than ignoring them so a
 * client cannot smuggle a second amount or a different mint past the sheet, and rejects
 * a body whose `isYes` disagrees with `side` + `variant` rather than quietly ordering
 * the side the server prefers.
 */
export function parseMirrorRequest(body: unknown): MirrorRequestResult {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return reject("Body must be a JSON object: { marketId, side, variant, isYes, amountUsd, account }.");
  }
  const record = body as Record<string, unknown>;

  for (const key of Object.keys(record)) {
    if (!(ALLOWED_FIELDS as readonly string[]).includes(key)) {
      return reject(`Unexpected field "${key}". Mirror accepts marketId, side, variant, isYes, amountUsd, account.`);
    }
  }

  const { marketId, side, variant, isYes, amountUsd, account } = record;

  if (typeof marketId !== "string" || marketId.trim() === "") {
    return reject("marketId must be a non-empty string.");
  }
  if (marketId.length > MAX_MARKET_ID) {
    return reject(`marketId must be at most ${MAX_MARKET_ID} characters.`);
  }

  if (side !== "yes" && side !== "no") {
    return reject('side must be "yes" or "no".');
  }

  if (!isVariant(variant)) {
    return reject('variant must be "back" or "fade".');
  }

  if (typeof isYes !== "boolean") {
    return reject("isYes must be a boolean: the side this order buys.");
  }

  const expected = resolveIsYes(side, variant);
  if (isYes !== expected) {
    return reject(
      `A ${variant} of a ${side.toUpperCase()} row buys ${expected ? "YES" : "NO"}, so isYes must be ${expected}, not ${isYes}: side and isYes disagree.`,
    );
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

  return { ok: true, value: { marketId: marketId.trim(), side, variant, isYes, amountUsd, account } };
}
