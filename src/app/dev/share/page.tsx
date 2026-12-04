import { Suspense } from "react";
import { headers } from "next/headers";
import { ShareButton } from "@/components/ShareButton";
import { formatCents, formatUsd, getRecentTrades, shortWallet } from "@/lib/tape";

/**
 * BK-15 dev harness. Three real rows from the live feed, each with the Share control.
 * No `export const dynamic` here: next.config.ts sets `cacheComponents: true`, and a
 * route-segment dynamic export is a build error in this repo. The request origin comes
 * from headers() instead, and the uncached feed read sits inside Suspense.
 */

const HOST = /^[a-z0-9.-]+(:\d{1,5})?$/i;

/** The origin the browser used, taken from the request and rejected if it is not a plain host. */
function originFrom(requestHeaders: Headers): string {
  const host = (requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "").split(",")[0]!.trim();
  const proto = (requestHeaders.get("x-forwarded-proto") ?? "").split(",")[0]!.trim();
  if (!HOST.test(host)) return "http://localhost:3000";
  const scheme = proto === "https" || proto === "http" ? proto : host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https";
  return `${scheme}://${host}`;
}

async function TradeRows() {
  const origin = originFrom(await headers());

  let rows;
  try {
    rows = await getRecentTrades(3);
  } catch (error) {
    return (
      <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
        The trade feed did not answer: {error instanceof Error ? error.message : "unknown error"}
      </p>
    );
  }

  if (rows.length === 0) {
    return <p className="text-sm text-zinc-600 dark:text-zinc-400">The feed returned no usable trades just now.</p>;
  }

  return (
    <ul className="flex w-full min-w-0 flex-col gap-4">
      {rows.map((row) => (
        <li
          key={row.id}
          className="flex w-full min-w-0 flex-col gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
        >
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-[11px] uppercase tracking-wide text-zinc-500 dark:text-zinc-400">{row.eventTitle}</p>
            <p className="break-words text-sm font-semibold">{row.marketTitle}</p>
            <p className="break-words font-mono text-xs text-zinc-600 dark:text-zinc-400">
              {shortWallet(row.ownerPubkey)} · {row.side === "yes" ? "Yes" : "No"} · {formatCents(row.priceUsd)} ·{" "}
              {formatUsd(row.amountUsd)} · {row.action} · {row.marketId}
            </p>
          </div>
          <ShareButton row={row} origin={origin} />
        </li>
      ))}
    </ul>
  );
}

export default function DevSharePage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl min-w-0 flex-col gap-6 px-4 py-10">
      <header className="flex flex-col gap-1">
        <h1 className="text-lg font-semibold">Share harness</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          The last three trades with the Share control. Copies a /b/ link and previews the 1200x630 card.
        </p>
      </header>
      <Suspense fallback={<p className="text-sm text-zinc-600 dark:text-zinc-400">Loading the last three trades…</p>}>
        <TradeRows />
      </Suspense>
    </main>
  );
}
