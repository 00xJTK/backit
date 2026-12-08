import { NextResponse } from "next/server";


import { attachMarketMeta, resolveMarketMeta } from "@/lib/markets";
import { getRecentTrades } from "@/lib/tape";

/**
 * BK-24: every row carries its market's `closeTime` (unix seconds, or null when the market
 * could not be resolved) and `closed`, which is true only when that close time has passed.
 * Upstream `status` is not consulted: the 76ers vs. Hawks markets still said "open" a day
 * after closing. BK-29 adds the market's verbatim detail (sports line, rules, volume).
 *
 * BK-28: closed markets are history, not live bets. They are filtered here as well as in the
 * browser buffer, so no consumer of /api/tape can display a fill from a market that has closed.
 */
export async function GET() {
  try {
    const rows = await getRecentTrades(50);
    const meta = await resolveMarketMeta(rows.map((row) => row.marketId));
    return NextResponse.json({
      // BK-46: closed rows are kept and marked, not dropped. Dropping them is what let a quiet
      // window serve zero rows after a restart reset the memory-only window.
      rows: attachMarketMeta(rows, meta),
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load trades.";
    return NextResponse.json({ rows: [], message, fetchedAt: null }, { status: 502 });
  }
}
