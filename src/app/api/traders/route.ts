import { NextResponse } from "next/server";
import { getTopTraders } from "@/lib/feed";

export async function GET() {
  try {
    const rows = await getTopTraders(20);
    return NextResponse.json({ rows });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load top traders.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
