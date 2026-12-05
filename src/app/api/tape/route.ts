import { NextResponse } from "next/server";
import { getRecentTrades } from "@/lib/tape";

export async function GET() {
  try {
    const rows = await getRecentTrades(20);
    return NextResponse.json({ rows });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load trades.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
