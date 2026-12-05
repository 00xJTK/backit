import { Suspense } from "react";
import { connection } from "next/server";
import { BackOrFadeApp } from "@/components/BackOrFadeApp";
import { InkCharacter } from "@/components/InkCharacter";
import { requestNow } from "@/lib/clock";
import { getInitialFeedData } from "@/lib/feed";
import { TRENDING_EMPTY_COPY } from "@/lib/trending";

async function HomeFeedLoader() {
  // `cacheComponents` forbids reading the clock during a prerender; marking the request as
  // dynamic first is what makes `now` a real server time instead of a build-time constant.
  await connection();
  const now = requestNow();
  const { trades, trending, trendingReason, traders } = await getInitialFeedData();
  return (
    <BackOrFadeApp
      initialTrades={trades}
      initialTrending={trending}
      trendingNote={trendingReason ? TRENDING_EMPTY_COPY[trendingReason] : null}
      initialTraders={traders}
      initialNow={now}
    />
  );
}

function HomeLoadingFallback() {
  return (
    <div className="min-h-screen py-6 px-4">
      <div className="paper-sheet max-w-[720px] mx-auto rounded-2xl border-2 border-ink shadow-[4px_4px_0_#18181B] p-8 text-center space-y-3">
        <InkCharacter variant="mug" className="w-20 h-20 mx-auto" />
        <h1 className="font-[family-name:var(--font-display)] font-bold text-xl">
          Back or Fade
        </h1>
        <p className="text-xs font-mono text-ink-muted">Loading live Solana prediction tape…</p>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<HomeLoadingFallback />}>
      <HomeFeedLoader />
    </Suspense>
  );
}
