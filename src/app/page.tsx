import { Suspense } from "react";
import { BackOrFadeApp } from "@/components/BackOrFadeApp";
import { InkCharacter } from "@/components/InkCharacter";
import { getInitialFeedData } from "@/lib/feed";

async function HomeFeedLoader() {
  const { trades, trending, traders } = await getInitialFeedData();
  return (
    <BackOrFadeApp
      initialTrades={trades}
      initialTrending={trending}
      initialTraders={traders}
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
