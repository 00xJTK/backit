import { Suspense } from "react";
import { connection } from "next/server";

import MirrorButton from "@/components/MirrorButton";
import { formatCents, formatUsd, getRecentTrades, shortWallet } from "@/lib/tape";

/** Dev harness: three real rows, so Mirror can be verified before the tape page exists. */
async function LiveRows() {
  // cacheComponents prerenders by default; the feed is live and reads the clock, so render it per request.
  await connection();
  const rows = await getRecentTrades(3);
  if (rows.length === 0) {
    return <p className="text-sm text-zinc-600 dark:text-zinc-400">The live feed returned no trades. Refresh to try again.</p>;
  }

  return (
    <ul className="divide-y divide-black/10 rounded-2xl border border-black/10 dark:divide-white/10 dark:border-white/15">
      {rows.map((row) => (
        <li key={row.id} data-testid="tape-row" className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{row.eventTitle}</p>
            <p className="truncate text-sm text-zinc-600 dark:text-zinc-400">{row.marketTitle}</p>
            <p className="mt-1 font-mono text-xs text-zinc-500 dark:text-zinc-400">
              {row.side.toUpperCase()} · {formatCents(row.priceUsd)} · {formatUsd(row.amountUsd)} · {shortWallet(row.ownerPubkey)}
            </p>
          </div>
          <MirrorButton row={row} />
        </li>
      ))}
    </ul>
  );
}

export default function DevMirrorPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 py-10">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Mirror — dev harness</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          The three most recent trades from the live feed. Each row opens the $5 / $25 sheet for that row&apos;s market and side.
        </p>
      </header>
      <Suspense fallback={<p className="text-sm text-zinc-600 dark:text-zinc-400">Reading the live tape…</p>}>
        <LiveRows />
      </Suspense>
    </main>
  );
}
