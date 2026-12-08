import { NextResponse } from "next/server";

import { attachMarketMeta, resolveMarketMeta } from "@/lib/markets";
import { getRecentTrades } from "@/lib/tape";

/**
 * The tape's own feed, for the browser's 10s poll.
 *
 * It exists so the browser never needs the Jupiter key, and so the shape it gets is the
 * already-converted `TradeRow` (ISO timestamps, micro-USD left as numbers) rather than
 * Jupiter's raw row. The read behind it is cached for 10s server-side, so every open tab
 * polling this route still costs at most one upstream call per 10s.
 */
export async function GET() {
  try {
    const rows = await getRecentTrades(50);
    const meta = await resolveMarketMeta(rows.map((row) => row.marketId));
    return NextResponse.json(
      { rows: attachMarketMeta(rows, meta), fetchedAt: new Date().toISOString() },
      { headers: { "cache-control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { rows: [], fetchedAt: null, message: "The tape feed did not answer. Retrying every 10s." },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
