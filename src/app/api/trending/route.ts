import { NextResponse } from "next/server";
import { getTrendingMarkets } from "@/lib/feed";

export async function GET() {
  try {
    const rows = await getTrendingMarkets(20);
    return NextResponse.json({ rows });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load trending markets.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
