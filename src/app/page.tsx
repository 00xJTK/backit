import { headers } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";

import TapeTabs from "@/components/TapeTabs";
import { getTopTraders, type TraderRow } from "@/lib/leaderboard";
import { getRecentTrades, type TradeRow } from "@/lib/tape";
import { getTrendingEvents, type TrendingEvent } from "@/lib/trending";

interface FeedState {
  rows: TradeRow[];
  fetchedAt: string | null;
  error: string | null;
}

interface TradersState {
  rows: TraderRow[];
  error: string | null;
}

interface TrendingState {
  events: TrendingEvent[];
  error: string | null;
}

/**
 * The absolute origin for Share links. Read from the request so the copied link and the card
 * are absolute in the first paint, instead of only after `window.location` exists.
 */
async function requestOrigin(): Promise<string> {
  const incoming = await headers();
  const host = incoming.get("x-forwarded-host") ?? incoming.get("host");
  if (!host) return "";
  const local = host.startsWith("localhost") || host.startsWith("127.") || host.startsWith("[::1]");
  const proto = incoming.get("x-forwarded-proto") ?? (local ? "http" : "https");
  return `${proto}://${host}`;
}

async function loadFeed(): Promise<FeedState> {
  try {
    return { rows: await getRecentTrades(20), fetchedAt: new Date().toISOString(), error: null };
  } catch {
    return { rows: [], fetchedAt: null, error: "The tape feed did not answer. Retrying every 10s." };
  }
}

async function loadTraders(): Promise<TradersState> {
  try {
    return { rows: await getTopTraders(10), error: null };
  } catch {
    return { rows: [], error: "The leaderboard did not answer on this request." };
  }
}

async function loadTrending(): Promise<TrendingState> {
  try {
    return { events: await getTrendingEvents(), error: null };
  } catch {
    return { events: [], error: "Trending markets did not answer on this request." };
  }
}

/** The dynamic half of the page: everything that reads the feed, behind one Suspense edge. */
async function TapeBoard() {
  // `cacheComponents: true` forbids `export const dynamic`; waiting on the request here is
  // what makes these reads per-request instead of a build-time prerender.
  await connection();
  const origin = await requestOrigin();
  const [feed, traders, trending] = await Promise.all([loadFeed(), loadTraders(), loadTrending()]);
  return <TapeTabs feed={feed} traders={traders} trending={trending} origin={origin} />;
}

function TapeSkeleton() {
  return (
    <div className="flex min-w-0 flex-col gap-4" aria-hidden="true">
      <div className="grid grid-cols-3 gap-1 rounded-full border border-zinc-200 p-1 dark:border-zinc-800">
        {[0, 1, 2].map((index) => (
          <div key={index} className="h-10 animate-pulse rounded-full bg-zinc-100 dark:bg-zinc-900" />
        ))}
      </div>
      <div className="h-3 w-64 max-w-full animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
      {[0, 1, 2, 3].map((index) => (
        <div key={index} className="flex flex-col gap-3 border-b border-zinc-100 py-4 dark:border-zinc-900">
          <div className="h-3 w-40 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
          <div className="h-5 w-64 max-w-full animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
          <div className="h-10 w-64 max-w-full animate-pulse rounded-full bg-zinc-100 dark:bg-zinc-900" />
        </div>
      ))}
    </div>
  );
}

export default function Home() {
  return (
    <main className="mx-auto flex w-full min-w-0 max-w-3xl flex-col px-4 pb-16 pt-8 sm:px-6">
      <header className="flex min-w-0 flex-col gap-2 pb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-50">Back or Fade</h1>
        <p className="max-w-prose break-words text-sm text-zinc-600 dark:text-zinc-400">
          Watch live Solana prediction bets. Back them or fade them in one tap.
        </p>
      </header>

      <Suspense fallback={<TapeSkeleton />}>
        <TapeBoard />
      </Suspense>
    </main>
  );
}
