import { Suspense } from "react";
import { connection } from "next/server";

import { getTrendingTab, TRENDING_EMPTY_COPY } from "@/lib/trending";

/**
 * BK-30 dev harness: the Trending selection as text, so the caps and the price band can be
 * checked without a browser. Not styled, not linked, not part of the product.
 */
async function TrendingDump() {
  await connection();
  const { events, rows, reason } = await getTrendingTab();
  const maxPerEvent = events.reduce((max, event) => Math.max(max, event.markets.length), 0);
  const prices = events.flatMap((event) => event.markets.map((market) => market.priceMicro));

  return (
    <div className="space-y-3 font-mono text-xs">
      <p data-testid="reason">{`reason: ${reason ?? "none"}`}</p>
      {reason && <p data-testid="reason-copy">{TRENDING_EMPTY_COPY[reason]}</p>}
      <p data-testid="counts">{`events: ${events.length} rows: ${rows.length} max per event: ${maxPerEvent}`}</p>
      <p data-testid="prices">
        {`price min: ${prices.length ? Math.min(...prices) : "n/a"} max: ${prices.length ? Math.max(...prices) : "n/a"}`}
      </p>
      <pre className="whitespace-pre-wrap break-words">{JSON.stringify({ events, rows }, null, 2)}</pre>
    </div>
  );
}

export default function DevTrendingPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Trending — dev dump</h1>
      <Suspense fallback={<p className="mt-4 text-sm text-ink-muted">Reading the board…</p>}>
        <TrendingDump />
      </Suspense>
    </main>
  );
}
