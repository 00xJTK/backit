import { attachMarketMeta, resolveMarketMeta } from "@/lib/markets";
import { getRecentTrades, type TradeRow } from "@/lib/tape";
import { JupiterError } from "@/lib/jupiter";

const API = "https://api.jup.ag/prediction/v1";

export interface TrendingMarket {
  marketId: string;
  eventTitle: string;
  marketTitle: string;
  imageUrl: string | null;
  yesPriceUsd: number;
  noPriceUsd: number;
  volumeUsd: number;
}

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

interface RawTrendingEvent {
  eventId?: string;
  isActive?: boolean;
  volumeUsd?: number;
  metadata?: { title?: string; imageUrl?: string };
  markets?: Array<{
    marketId?: string;
    status?: string;
    closeTime?: number;
    title?: string;
    pricing?: {
      buyYesPriceUsd?: number;
      buyNoPriceUsd?: number;
      volume?: number;
    };
  }>;
}

let trendingCache: { at: number; rows: TrendingMarket[] } | null = null;
const TRENDING_TTL_MS = 30_000;

export async function getTrendingMarkets(limit = 20): Promise<TrendingMarket[]> {
  if (trendingCache && Date.now() - trendingCache.at < TRENDING_TTL_MS) {
    return trendingCache.rows.slice(0, limit);
  }
  const res = await fetch(`${API}/events?filter=trending&sortBy=volume&sortDirection=desc`, {
    headers: apiHeaders(),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new JupiterError(`Trending feed returned ${res.status}`, 502);
  const body = (await res.json()) as { data?: RawTrendingEvent[] };

  const markets: TrendingMarket[] = [];
  for (const ev of body.data ?? []) {
    const eventTitle = String(ev.metadata?.title ?? "").trim();
    const imageUrl = ev.metadata?.imageUrl ?? null;
    for (const m of ev.markets ?? []) {
      const closeTime = Number(m.closeTime ?? NaN);
      const pastClose = Number.isFinite(closeTime) && closeTime * 1000 <= Date.now();
      if (!m.marketId || m.status === "closed" || m.status === "resolved" || pastClose) continue;
      const yes = Number(m.pricing?.buyYesPriceUsd ?? NaN);
      const no = Number(m.pricing?.buyNoPriceUsd ?? NaN);
      if (!Number.isFinite(yes) || !Number.isFinite(no)) continue;
      if (!(yes > 0) && !(no > 0)) continue;
      markets.push({
        marketId: String(m.marketId),
        eventTitle: eventTitle || String(m.title ?? "Prediction Market"),
        marketTitle: String(m.title ?? ""),
        imageUrl,
        yesPriceUsd: yes,
        noPriceUsd: no,
        volumeUsd: Number(m.pricing?.volume ?? ev.volumeUsd ?? 0),
      });
    }
  }

  markets.sort((a, b) => b.volumeUsd - a.volumeUsd);
  trendingCache = { at: Date.now(), rows: markets };
  return markets.slice(0, limit);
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
  traders: TraderRow[];
}> {
  const [tradesRes, trendingRes, tradersRes] = await Promise.allSettled([
    getRecentTrades(20),
    getTrendingMarkets(20),
    getTopTraders(20),
  ]);
  const rawTrades = tradesRes.status === "fulfilled" ? tradesRes.value : [];
  const meta = rawTrades.length ? await resolveMarketMeta(rawTrades.map((row) => row.marketId)) : new Map();
  return {
    trades: attachMarketMeta(rawTrades, meta),
    trending: trendingRes.status === "fulfilled" ? trendingRes.value : [],
    traders: tradersRes.status === "fulfilled" ? tradersRes.value : [],
  };
}
