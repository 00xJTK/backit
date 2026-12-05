import { NextResponse } from "next/server";

import { attachMarketMeta, resolveMarketMeta } from "@/lib/markets";
import { getRecentTrades } from "@/lib/tape";

/**
 * BK-24: every row carries its market's `closeTime` (unix seconds, or null when the market
 * could not be resolved) and `closed`, which is true only when that close time has passed.
 * Upstream `status` is not consulted: the 76ers vs. Hawks markets still said "open" a day
 * after closing. Nothing else in the row shape changes.
 */
export async function GET() {
  try {
    const rows = await getRecentTrades(20);
    const meta = await resolveMarketMeta(rows.map((row) => row.marketId));
    return NextResponse.json({ rows: attachMarketMeta(rows, meta), fetchedAt: new Date().toISOString() });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load trades.";
    return NextResponse.json({ rows: [], message, fetchedAt: null }, { status: 502 });
  }
}
