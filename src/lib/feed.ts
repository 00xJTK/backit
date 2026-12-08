import { attachMarketMeta, resolveMarketMeta } from "@/lib/markets";
import { getRecentTrades, type TradeRow } from "@/lib/tape";
import { getTopTraders as readRankedTraders } from "@/lib/leaderboard";
import { getTrendingTab, type TrendingEmptyReason, type TrendingRow } from "@/lib/trending";

/**
 * BK-30: the Trending row shape now lives in `lib/trending.ts`, next to the only selection that
 * produces it. This alias stays while `BackOrFadeApp.tsx` still imports `TrendingMarket` from
 * here; it is one type with one definition, not a second copy.
 */
export type TrendingMarket = TrendingRow;

export interface TraderRow {
  ownerPubkey: string;
  winRatePct: number;
  totalVolumeUsd: number;
  predictionsCount: number;
  correctPredictions: number;
  wrongPredictions: number;
}

export interface UserBetRecord {
  id: string;
  marketId: string;
  eventTitle: string;
  marketTitle: string;
  stance: "back" | "fade";
  side: "yes" | "no";
  amountUsd: number;
  sharesEst: number;
  signature: string;
  timestamp: string;
}

export interface OpenPosition {
  id: string;
  marketId: string;
  eventTitle: string;
  marketTitle: string;
  side: "yes" | "no";
  sharesText: string;
  valueText: string | null;
}

/**
 * BK-36: this used to return upstream's order untouched, which is volume, so rank one was a
 * wallet with one settled bet. The ranking now lives in one place — `leaderboard.ts`, which also
 * carries the measured reason profit is not used — so there is no second copy left to drift.
 */
export async function getTopTraders(limit = 20): Promise<TraderRow[]> {
  const ranked = await readRankedTraders(limit);
  return ranked.map((trader) => ({
    ownerPubkey: trader.ownerPubkey,
    winRatePct: trader.winRatePct,
    totalVolumeUsd: trader.volumeMicro,
    predictionsCount: trader.predictions,
    correctPredictions: trader.correct,
    wrongPredictions: Math.max(0, trader.predictions - trader.correct),
  }));
}

export async function getInitialFeedData(): Promise<{
  trades: TradeRow[];
  trending: TrendingMarket[];
  trendingReason: TrendingEmptyReason | null;
  traders: TraderRow[];
}> {
  const [tradesRes, trendingRes, tradersRes] = await Promise.allSettled([
    getRecentTrades(50),
    getTrendingTab(),
    getTopTraders(20),
  ]);
  const rawTrades = tradesRes.status === "fulfilled" ? tradesRes.value : [];
  const meta = rawTrades.length ? await resolveMarketMeta(rawTrades.map((row) => row.marketId)) : new Map();
  const trendingTab: { rows: TrendingMarket[]; reason: TrendingEmptyReason | null } =
    trendingRes.status === "fulfilled" ? trendingRes.value : { rows: [], reason: "upstream_unavailable" };
  return {
    trades: attachMarketMeta(rawTrades, meta),
    trending: trendingTab.rows,
    trendingReason: trendingTab.reason,
    traders: tradersRes.status === "fulfilled" ? tradersRes.value : [],
  };
}
