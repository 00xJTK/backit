/**
 * BK-13 — the Trending tab: events by volume, markets inline.
 *
 * `/events?includeMarkets=true` is the only read that hands back markets in one call, and it
 * does not sort for us in a way we can trust, so the sort happens here on the event volume
 * field. Caps keep the tab to one screen: 10 events, 40 markets in total.
 *
 * A market is not a trade: it has a price and no wallet, size or time. `toMarketTradeRow`
 * builds the one row shape `TapeRow` renders, with the trade-only fields empty so the row
 * shows only what is true.
 */

import { createCachedRead } from "./feed-cache.ts";
import { jupGet } from "./jupiter.ts";
import type { TradeRow } from "./tape.ts";

export interface TrendingMarket {
  marketId: string;
  title: string;
  /** buy-YES price in micro-USD: 211000 is 21c. */
  priceMicro: number;
}

export interface TrendingEvent {
  eventId: string;
  title: string;
  imageUrl: string | null;
  /** micro-USD */
  volumeMicro: number;
  markets: TrendingMarket[];
}

interface RawMarket {
  marketId?: unknown;
  title?: unknown;
  status?: unknown;
  pricing?: { buyYesPriceUsd?: unknown; volume?: unknown } | null;
}

interface RawEvent {
  eventId?: unknown;
  metadata?: { title?: unknown; imageUrl?: unknown } | null;
  volumeUsd?: unknown;
  markets?: RawMarket[] | null;
}

export const TRENDING_EVENTS_CAP = 10;
export const TRENDING_MARKETS_CAP = 40;

/**
 * Markets shown per event. The cap is 40 markets across 10 events, and one event (a 58-market
 * nominee board) would otherwise eat the whole budget and hide the other nine. Four each shows
 * the breadth of Trending; the full market list lives on the market page.
 */
export const TRENDING_MARKETS_PER_EVENT = Math.floor(TRENDING_MARKETS_CAP / TRENDING_EVENTS_CAP);

function marketVolume(raw: RawMarket): number {
  const value = Number(raw.pricing?.volume);
  return Number.isFinite(value) ? value : 0;
}

function toMarket(raw: RawMarket): TrendingMarket | null {
  const marketId = typeof raw.marketId === "string" ? raw.marketId.trim() : "";
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const priceMicro = Number(raw.pricing?.buyYesPriceUsd);
  // Only markets that can actually be backed: open, priced, named.
  if (!marketId || !title) return null;
  if (raw.status !== undefined && raw.status !== "open") return null;
  if (!Number.isFinite(priceMicro) || priceMicro <= 0) return null;
  return { marketId, title, priceMicro };
}

const readTrending = createCachedRead(async () => {
  const body = await jupGet<{ data?: RawEvent[] }>(
    "/prediction/v1/events?includeMarkets=true&filter=trending&sortBy=volume&sortDirection=desc&limit=10",
  );

  const events: { event: TrendingEvent; rawMarkets: RawMarket[] }[] = [];
  for (const raw of body.data ?? []) {
    const eventId = typeof raw.eventId === "string" ? raw.eventId.trim() : "";
    const title = typeof raw.metadata?.title === "string" ? raw.metadata.title.trim() : "";
    const volumeMicro = Number(raw.volumeUsd);
    if (!eventId || !title) continue;
    if (!Number.isFinite(volumeMicro) || volumeMicro <= 0) continue;
    events.push({
      event: {
        eventId,
        title,
        imageUrl: typeof raw.metadata?.imageUrl === "string" && raw.metadata.imageUrl.trim() ? raw.metadata.imageUrl : null,
        volumeMicro,
        markets: [],
      },
      rawMarkets: raw.markets ?? [],
    });
  }

  events.sort((left, right) => right.event.volumeMicro - left.event.volumeMicro);

  const capped: TrendingEvent[] = [];
  let budget = TRENDING_MARKETS_CAP;
  for (const { event, rawMarkets } of events) {
    if (capped.length >= TRENDING_EVENTS_CAP || budget <= 0) break;
    const markets = rawMarkets
      .sort((left, right) => marketVolume(right) - marketVolume(left))
      .map(toMarket)
      .filter((market): market is TrendingMarket => market !== null)
      .slice(0, Math.min(TRENDING_MARKETS_PER_EVENT, budget));
    if (markets.length === 0) continue;
    budget -= markets.length;
    capped.push({ ...event, markets });
  }
  return capped;
});

export async function getTrendingEvents(): Promise<TrendingEvent[]> {
  return readTrending();
}

/**
 * A market rendered by the same `TapeRow` as a back. `side` is YES because that is the price
 * shown and the market `Back $5` buys; `amountUsd` is 0, the wallet empty and the timestamp
 * blank, which is how `TapeRow` knows to hide the size, wallet and time of a trade it does
 * not have. No clock is read here: a market has no back time, and reading one during render
 * would make the row unstable.
 */
export function toMarketTradeRow(event: TrendingEvent, market: TrendingMarket): TradeRow {
  return {
    id: market.marketId,
    ownerPubkey: "",
    marketId: market.marketId,
    eventTitle: event.title,
    marketTitle: market.title,
    eventImageUrl: event.imageUrl,
    side: "yes",
    action: "buy",
    amountUsd: 0,
    priceUsd: market.priceMicro,
    timestamp: "",
  };
}
