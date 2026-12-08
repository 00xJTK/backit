/**
 * BK-35 — fill the cache before the first visitor, not after.
 *
 * The disk store covers a restart that happens within the freshness window. This covers the other
 * case: a first boot, a lost store, or a store whose entries have aged out. It reads the trade feed
 * and resolves its markets through the normal path, so the very first poll a visitor makes is a
 * cache hit instead of a cold sweep that can only buy half the rows.
 *
 * It runs once, in the background, from `instrumentation.ts`. It never throws and never blocks the
 * server: a warm pass that fails costs one cold poll, which is exactly the state before this file.
 */

import { resolveMarketMeta } from "./markets.ts";
import { getRecentTrades } from "./tape.ts";

/** How many feed rows to warm. The tape shows twenty; a few more covers the next poll's arrivals. */
export const WARM_TRADES = 20;

export async function warmTapeCache(): Promise<void> {
  const startedAt = Date.now();
  try {
    const trades = await getRecentTrades(WARM_TRADES);
    const ids = trades.map((trade) => trade.marketId).filter(Boolean);
    if (ids.length === 0) {
      console.log("[warm] tape: the feed returned no trades, nothing to warm");
      return;
    }
    const resolved = await resolveMarketMeta(ids);
    const known = [...resolved.values()].filter((meta) => meta.closeTime !== null).length;
    console.log(
      `[warm] tape: ${known}/${new Set(ids).size} markets resolved in ${Date.now() - startedAt}ms before the first visitor`,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[warm] tape: skipped (${message})`);
  }
}
