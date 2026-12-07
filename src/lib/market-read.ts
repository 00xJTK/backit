/**
 * BK-32 — a busy upstream is its own state.
 *
 * Measured 2026-12-06: three live `/b/predict/<id>` links rendered "MARKET CLOSED" because the
 * gateway answered 429 and every failure was collapsed into one error page. A market's state
 * comes from the upstream body, never from a failed request, so this module separates four
 * answers: a body (fresh or slightly old), "busy" (throttled / 5xx / timeout), "missing" (404,
 * the market truly is not there) and "failed" (anything else).
 *
 * Reads are cached per market id for 45s with one in-flight call shared by concurrent viewers,
 * and a refused refresh serves the last good body for up to ten minutes, marked stale. After a
 * refusal the reader cools down with jitter instead of asking again on the next poll tick.
 */

import { createKeyedRead } from "./feed-cache.ts";
import { JupiterError, isBusyStatus } from "./jupiter-error.ts";
import type { Market } from "./jupiter.ts";

/** Ten viewers and a 10s poll inside one minute must cost one upstream call. */
export const MARKET_READ_TTL_MS = 45_000;
/** A ten-minute-old price is old enough to stop showing; past this the page says "busy". */
export const MARKET_READ_MAX_STALE_MS = 10 * 60_000;
export const MARKET_COOLDOWN_BASE_MS = 1_000;
export const MARKET_COOLDOWN_MAX_MS = 8_000;

export { isBusyStatus } from "./jupiter-error.ts";

/**
 * Equal jitter: half the ceiling fixed, half random. `refusals` is the number of consecutive
 * refusals before this one, so repeated throttling widens the window instead of hammering.
 */
export function backoffDelayMs(refusals: number, random: () => number = Math.random): number {
  const step = Math.max(0, Math.min(Math.floor(refusals), 3));
  const ceiling = Math.min(MARKET_COOLDOWN_MAX_MS, MARKET_COOLDOWN_BASE_MS * 2 ** step);
  const half = ceiling / 2;
  return Math.round(half + random() * half);
}

export type MarketRead =
  | {
      kind: "ok";
      market: Market;
      /** Epoch ms at which the body was read from upstream. */
      readAt: number;
      ageMs: number;
      /** True when this is the last good body and the refresh was refused. */
      stale: boolean;
    }
  | { kind: "busy"; message: string; retryAfterMs: number }
  | { kind: "missing"; message: string }
  | { kind: "failed"; message: string };

export interface MarketReader {
  read(marketId: string): Promise<MarketRead>;
  /** Epoch ms left on the post-refusal cool-down; 0 when a read may go upstream. */
  cooldownRemainingMs(): number;
}

export interface MarketReaderOptions {
  /** The network call. Injected so tests count calls without a socket. */
  load: (marketId: string) => Promise<Market>;
  ttlMs?: number;
  maxStaleMs?: number;
  now?: () => number;
  random?: () => number;
}

export function createMarketReader(options: MarketReaderOptions): MarketReader {
  const now = options.now ?? Date.now;
  const random = options.random ?? Math.random;
  let cooldownUntil = 0;
  let refusals = 0;

  const readBody = createKeyedRead<string, Market>(
    async (marketId) => {
      // A refusal already happened seconds ago: do not spend another call to learn it again.
      if (now() < cooldownUntil) {
        throw new JupiterError("Jupiter is busy right now; cooling down before the next try.", 429);
      }
      try {
        const market = await options.load(marketId);
        refusals = 0;
        return market;
      } catch (error) {
        if (error instanceof JupiterError && isBusyStatus(error.status)) {
          cooldownUntil = now() + backoffDelayMs(refusals, random);
          refusals += 1;
        }
        throw error;
      }
    },
    { ttlMs: options.ttlMs ?? MARKET_READ_TTL_MS, maxStaleMs: options.maxStaleMs ?? MARKET_READ_MAX_STALE_MS, now },
  );

  function cooldownRemainingMs(): number {
    return Math.max(0, cooldownUntil - now());
  }

  return {
    cooldownRemainingMs,
    async read(marketId: string): Promise<MarketRead> {
      try {
        const hit = await readBody(marketId);
        return { kind: "ok", market: hit.value, readAt: hit.readAt, ageMs: hit.ageMs, stale: hit.stale };
      } catch (error) {
        if (error instanceof JupiterError) {
          if (error.status === 404) return { kind: "missing", message: error.message };
          if (isBusyStatus(error.status)) {
            return { kind: "busy", message: error.message, retryAfterMs: cooldownRemainingMs() };
          }
          return { kind: "failed", message: error.message };
        }
        return { kind: "failed", message: "Could not load this prediction market right now." };
      }
    },
  };
}
