import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { InkCharacter } from "@/components/InkCharacter";
import { eventTitle, getMarket, readMarket } from "@/lib/jupiter";
import { attachMarketMeta, isClosed, resolveMarketMeta } from "@/lib/markets";
import { getRecentTrades, type TradeRow } from "@/lib/tape";
import { requestNow } from "@/lib/clock";
import { priceCents } from "@/lib/units";
import { PredictTradeClient } from "@/components/PredictTradeClient";
import { RetryMarketButton } from "@/components/RetryMarketButton";
import {
  staleNotice,
  unavailableBadge,
  unavailableMessage,
  unavailableTitle,
  type UnavailableKind,
} from "@/lib/market-view";

/** The market page's own view of a market: `getMarket` already returns these fields. */
interface MarketWithRules {
  sportsLine?: unknown;
  sportsMarketType?: unknown;
  rulesPrimary?: unknown;
  rulesSecondary?: unknown;
  openTime?: unknown;
  outcomes?: unknown;
}

function textOf(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function compactUsd(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `$${Math.round(value / 1_000)}k`;
  return `$${Math.round(value)}`;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const ogImage = `/api/og/predict/${encodeURIComponent(id)}`;

  try {
    const market = await getMarket(id);
    const yes = priceCents(market.pricing.buyYesPriceUsd);
    const no = priceCents(market.pricing.buyNoPriceUsd);
    const title = `${market.title} · Back or Fade`;
    const description = `YES ${yes}c · NO ${no}c. Watch live Solana prediction bets. Back them or fade them in one tap.`;
    return {
      title,
      description,
      openGraph: {
        title,
        description,
        images: [{ url: ogImage, width: 1200, height: 630 }],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [ogImage],
      },
    };
  } catch {
    return {
      title: "Prediction Market · Back or Fade",
      description: "Watch live Solana prediction bets. Back them or fade them in one tap.",
      openGraph: { images: [{ url: ogImage, width: 1200, height: 630 }] },
      twitter: { card: "summary_large_image", images: [ogImage] },
    };
  }
}

/** A fill as this page shows it: the tape row plus the facts that make it history. */
type HistoryFill = TradeRow & { closeTime?: number | null; closed?: boolean };

/**
 * BK-28: the trade feed is a global 20-row window, so a market's fills roll out of it within
 * minutes. On this page they are the history, so once this process has seen a fill for a
 * market it keeps it (bounded), and a closed market does not lose its own fills to newer
 * trades elsewhere. This is process memory only: a restart starts empty, and the page says
 * so honestly when it has nothing.
 */
const HISTORY_PER_MARKET = 10;
const fillHistory = new Map<string, HistoryFill[]>();

function rememberFills(marketId: string, fills: readonly HistoryFill[]): HistoryFill[] {
  const byId = new Map<string, HistoryFill>();
  for (const fill of fillHistory.get(marketId) ?? []) byId.set(fill.id, fill);
  for (const fill of fills) byId.set(fill.id, fill);
  const kept = [...byId.values()]
    .sort((left, right) => Date.parse(right.timestamp) - Date.parse(left.timestamp))
    .slice(0, HISTORY_PER_MARKET);
  if (kept.length > 0) fillHistory.set(marketId, kept);
  return kept;
}

type LoadedMarket =
  | {
      ok: true;
      marketId: string;
      title: string;
      eventTitle: string | null;
      yesCents: number;
      noCents: number;
      volumeLabel: string | null;
      closeTime: number | null;
      /** True when the clock says closed, or upstream says it is not open. */
      closed: boolean;
      status: string;
      rulesPrimary: string | null;
      rulesSecondary: string | null;
      /** Fills for this market from the feed, closed or not: on this page they are history. */
      history: HistoryFill[];
      /** BK-32: the last good body, served because the refresh was refused. */
      stale: boolean;
      /** Epoch ms the body was read from upstream, so the page can say how old it is. */
      readAt: number;
    }
  | { ok: false; kind: UnavailableKind; title: string; message: string };

async function loadMarket(id: string): Promise<LoadedMarket> {
  const read = await readMarket(id);
  if (read.kind !== "ok") {
    // BK-32: "busy" is not "closed" and not "missing". The badge and words are chosen here,
    // never by the upstream's raw text.
    return {
      ok: false,
      kind: read.kind,
      title: unavailableTitle(read.kind),
      message: unavailableMessage(read.kind, read.kind === "busy" ? null : read.message),
    };
  }

  const market = read.market;
  const extra = market as typeof market & MarketWithRules;

  // BK-32: cached for 60s; a refused refresh leaves the title null rather than breaking the page.
  const title = await eventTitle(market.eventId);

  // BK-28: the fills are read unfiltered here. This page is where a closed market's trades
  // remain visible, with their real times, while the live tape drops them.
  let history: HistoryFill[] = [];
  try {
    const feed = await getRecentTrades(20);
    const mine = feed.filter((row) => row.marketId === market.marketId);
    const meta = await resolveMarketMeta(mine.map((row) => row.marketId));
    history = rememberFills(market.marketId, attachMarketMeta(mine, meta));
  } catch {
    history = [];
  }

  const closeTime = typeof market.closeTime === "number" && Number.isFinite(market.closeTime) ? market.closeTime : null;

  return {
    ok: true,
    marketId: market.marketId,
    title: market.title,
    eventTitle: title,
    yesCents: priceCents(market.pricing.buyYesPriceUsd),
    noCents: priceCents(market.pricing.buyNoPriceUsd),
    volumeLabel: Number.isFinite(market.pricing.volume) ? compactUsd(market.pricing.volume) : null,
    // BK-24's contract: unix seconds, or null when Jupiter does not publish one. Never guessed.
    closeTime,
    // The clock is the truth; upstream `status` can lag, so "not open" is also closed.
    closed: market.status !== "open" || isClosed(closeTime),
    status: market.status,
    rulesPrimary: textOf(extra.rulesPrimary),
    rulesSecondary: textOf(extra.rulesSecondary),
    history,
    stale: read.stale,
    readAt: read.readAt,
  };
}

async function PredictMarketContent({ id, now }: { id: string; now: number }) {
  const result = await loadMarket(id);
  if (!result.ok) {
    // BK-40: Jupiter answered 404, so this route answers 404 too instead of serving a 200 that a
    // crawler, a link preview or a judge's tooling will index as a real market. `notFound()` keeps
    // the market's own copy by rendering this segment's not-found boundary. Busy is not missing:
    // a throttled or broken upstream still renders this page with a 200 and a retry.
    if (result.kind === "missing") notFound();
    return result.kind === "busy" ? (
      <MarketBusy title={result.title} message={result.message} />
    ) : (
      <MarketUnavailable title={result.title} message={result.message} />
    );
  }

  return (
    <PredictTradeClient
      marketId={result.marketId}
      title={result.title}
      eventTitle={result.eventTitle}
      yesCents={result.yesCents}
      noCents={result.noCents}
      volumeLabel={result.volumeLabel}
      closeTime={result.closeTime}
      closed={result.closed}
      rulesPrimary={result.rulesPrimary}
      rulesSecondary={result.rulesSecondary}
      sourceUrl={`https://jup.ag/prediction/${encodeURIComponent(result.marketId)}`}
      history={result.history}
      notice={result.stale ? staleNotice(result.readAt, now) : null}
      now={now}
    />
  );
}

/**
 * BK-32: the upstream is throttled or down. The market's state is unknown, so the page says
 * that and offers a retry — it never claims the market closed. The URL keeps working.
 */
function MarketBusy({ title, message }: { title: string; message: string }) {
  return (
    <div className="min-h-screen px-3 sm:px-4 py-10">
      <div className="paper-sheet mx-auto max-w-xl rounded-2xl border-2 border-ink shadow-[4px_4px_0_#18181B] p-6 sm:p-8 space-y-4 text-center">
        <InkCharacter variant="scribble" className="w-20 h-16 mx-auto" />
        <span className="inline-block px-2.5 py-0.5 text-xs font-mono font-bold bg-sky-wash text-cobalt border border-ink rounded">
          {unavailableBadge("busy")}
        </span>
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-ink">{title}</h1>
        <p className="text-sm text-ink-muted max-w-md mx-auto">{message}</p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <RetryMarketButton />
          <Link
            href="/"
            className="zine-btn inline-flex items-center justify-center bg-white text-ink text-xs font-extrabold px-4 py-2.5 rounded-xl border-2 border-ink"
          >
            ← Back to Live Tape
          </Link>
        </div>
      </div>
    </div>
  );
}

/**
 * A market that truly could not be read but is not missing: a refusal we cannot classify.
 * No badge here says "closed", because no upstream body said so. (A 404 from Jupiter is a
 * missing market and leaves this page for `notFound()`; see BK-40.)
 */
function MarketUnavailable({ title, message }: { title: string; message: string }) {
  return (
    <div className="min-h-screen px-3 sm:px-4 py-10">
      <div className="paper-sheet mx-auto max-w-xl rounded-2xl border-2 border-ink shadow-[4px_4px_0_#18181B] p-6 sm:p-8 space-y-4 text-center">
        <InkCharacter variant="expired" className="w-20 h-16 mx-auto" />
        <span className="inline-block px-2.5 py-0.5 text-xs font-mono font-bold bg-coral-wash text-ink border border-ink rounded">
          {unavailableBadge("missing")}
        </span>
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-ink">{title}</h1>
        <p className="text-sm text-ink-muted max-w-md mx-auto">{message}</p>
        <div className="pt-2">
          <Link
            href="/"
            className="zine-btn inline-flex items-center justify-center bg-cobalt text-white text-xs font-extrabold px-4 py-2.5 rounded-xl"
          >
            ← Back to Live Tape
          </Link>
        </div>
      </div>
    </div>
  );
}


function MarketSkeleton() {
  return (
    <div className="min-h-screen px-3 sm:px-4 py-10">
      <div className="paper-sheet mx-auto max-w-xl rounded-2xl border-2 border-ink shadow-[4px_4px_0_#18181B] p-7 space-y-4 animate-pulse">
        <div className="h-4 w-32 rounded bg-ink/15" />
        <div className="h-8 w-3/4 rounded bg-ink/15" />
        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="h-20 rounded-xl bg-white border border-ink/20" />
          <div className="h-20 rounded-xl bg-white border border-ink/20" />
        </div>
      </div>
    </div>
  );
}

async function PredictMarketRoute({ params }: { params: Promise<{ id: string }> }) {
  // `cacheComponents: true` forbids touching params outside a Suspense boundary; awaiting
  // the request first is what tells Next this route is dynamic on purpose — and it is what
  // makes `now` a request time rather than a build time.
  await connection();
  const now = requestNow();
  const { id } = await params;
  return <PredictMarketContent id={id} now={now} />;
}

export default function PredictFallbackPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<MarketSkeleton />}>
      <PredictMarketRoute params={params} />
    </Suspense>
  );
}