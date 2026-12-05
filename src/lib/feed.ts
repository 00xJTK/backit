import { attachMarketMeta, resolveMarketMeta } from "@/lib/markets";
import { getRecentTrades, type TradeRow } from "@/lib/tape";
import { JupiterError } from "@/lib/jupiter";
import { getTrendingTab, type TrendingEmptyReason, type TrendingRow } from "@/lib/trending";

const API = "https://api.jup.ag/prediction/v1";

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

function apiHeaders(): Record<string, string> {
  const key = process.env.JUPITER_API_KEY;
  return key ? { "x-api-key": key } : {};
}

interface RawLeaderboardEntry {
  ownerPubkey?: string;
  winRatePct?: number | string;
  totalVolumeUsd?: number | string;
  predictionsCount?: number | string;
  correctPredictions?: number | string;
  wrongPredictions?: number | string;
}

let tradersCache: { at: number; rows: TraderRow[] } | null = null;
const TRADERS_TTL_MS = 60_000;

export async function getTopTraders(limit = 20): Promise<TraderRow[]> {
  if (tradersCache && Date.now() - tradersCache.at < TRADERS_TTL_MS) {
    return tradersCache.rows.slice(0, limit);
  }
  const res = await fetch(`${API}/leaderboards`, {
    headers: apiHeaders(),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new JupiterError(`Leaderboards returned ${res.status}`, 502);
  const body = (await res.json()) as { data?: RawLeaderboardEntry[] };

  const rows: TraderRow[] = [];
  for (const r of body.data ?? []) {
    if (!r.ownerPubkey) continue;
    rows.push({
      ownerPubkey: String(r.ownerPubkey),
      winRatePct: Number(r.winRatePct ?? 0),
      totalVolumeUsd: Number(r.totalVolumeUsd ?? 0),
      predictionsCount: Number(r.predictionsCount ?? 0),
      correctPredictions: Number(r.correctPredictions ?? 0),
      wrongPredictions: Number(r.wrongPredictions ?? 0),
    });
  }

  tradersCache = { at: Date.now(), rows };
  return rows.slice(0, limit);
}

export async function getInitialFeedData(): Promise<{
  trades: TradeRow[];
  trending: TrendingMarket[];
  trendingReason: TrendingEmptyReason | null;
  traders: TraderRow[];
}> {
  const [tradesRes, trendingRes, tradersRes] = await Promise.allSettled([
    getRecentTrades(20),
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
