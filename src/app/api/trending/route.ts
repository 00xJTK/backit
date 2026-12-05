import { NextResponse } from "next/server";
import { getTrendingTab, TRENDING_EMPTY_COPY } from "@/lib/trending";

/**
 * BK-30: one Trending, one selection. `events` is the grouped view (at most 10 events, at most
 * 4 markets each, every market priced 2c..98c); `rows` is the same markets flattened for the
 * tab, so the API and the page cannot drift into two different Trendings.
 *
 * An empty list is a normal answer, not an error: `reason` names the cause and `message` is the
 * sentence the tab shows. A 502 here would give the tab a stack-shaped failure it cannot read.
 */
export async function GET() {
  const { events, rows, reason } = await getTrendingTab();
  return NextResponse.json({
    events,
    rows,
    reason,
    message: reason ? TRENDING_EMPTY_COPY[reason] : null,
  });
}
