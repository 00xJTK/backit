/**
 * BK-13 — the Trending tab: events by volume, markets inline.
 *
 * `/events?includeMarkets=true` is the only read that hands back markets in one call, and it
 * does not sort for us in a way we can trust, so the sort happens here on the event volume
 * field. Caps keep the tab to one screen: 10 events, 40 markets in total.
 *
 * BK-24: upstream `status` is stale — the "76ers vs. Hawks" markets still said `open` twenty
 * hours after their close — so a market is dropped when its close time has passed, whatever
 * the status says. `status` is only kept as an additional drop (a market that says it is not
 * open is not offered either). A market with no close time anywhere is still shown: unknown is
 * not closed.
 *
 * A market is not a trade: it has a price and no wallet, size or time. `toMarketTradeRow`
 * builds the one row shape `TapeRow` renders, with the trade-only fields empty so the row
 * shows only what is true.
 *
 * BK-30: this file is the only Trending in the codebase. `/api/trending`, the page and the tab
 * all read `getTrendingTab`; `feed.ts:getTrendingMarkets` is gone. Two rules come from the
 * measurement of 2026-12-05, when the tab showed 20 rows from one 58-market nominee board:
 * at most four markets per event, and no market priced outside 2c..98c. A 100c YES is a settled
 * fact with a price on it, and a 0.1c YES cannot pay enough to be worth a tap; neither is an
 * offer. Every market carries YES and NO and its close time, and an empty list carries the
 * reason it is empty instead of a bare [].
 */

import { createCachedRead } from "./feed-cache.ts";
import { JupiterError, jupGet } from "./jupiter.ts";
import { asCloseTime, isClosed, resolveMarketMeta } from "./markets.ts";
import type { TradeRow } from "./tape.ts";

export interface TrendingMarket {
  marketId: string;
  title: string;
  /** buy-YES price in micro-USD: 211000 is 21c. */
  priceMicro: number;
  /** buy-NO price in micro-USD. A binary market prices NO at one dollar minus YES. */
  noPriceMicro: number;
  /** This market's own traded volume in micro-USD, not its event's. */
  volumeMicro: number;
  /** Unix seconds, or null when nobody knows it. Null is not a close that has passed. */
  closeTime: number | null;
}

export interface TrendingEvent {
  eventId: string;
  title: string;
  imageUrl: string | null;
  /** micro-USD, lifetime. Shown as context, never used for the sort. */
  volumeMicro: number;
  /** micro-USD traded in the last 24 hours. This is what "trending" means here. */
  todayMicro: number;
  markets: TrendingMarket[];
}

/**
 * One flat row, the shape the Trending tab renders and the shape `/api/trending` returns.
 * `yesPriceUsd` and `volumeUsd` keep the names the tab already reads; the unit is micro-USD,
 * as it is everywhere else in this lib. Named for the API, not for the unit.
 */
export interface TrendingRow {
  marketId: string;
  eventId: string;
  eventTitle: string;
  marketTitle: string;
  imageUrl: string | null;
  yesPriceUsd: number;
  noPriceUsd: number;
  volumeUsd: number;
  closeTime: number | null;
}

/**
 * Why Trending is empty. Three causes look identical as `[]` and need three sentences: the
 * gateway refused us, upstream had nothing, or upstream had things we will not show.
 */
export type TrendingEmptyReason = "upstream_rate_limited" | "upstream_unavailable" | "upstream_empty" | "all_filtered";

/** User-facing copy. Plain English, no jargon, no em dashes. */
export const TRENDING_EMPTY_COPY: Record<TrendingEmptyReason, string> = {
  upstream_rate_limited: "Jupiter is limiting our requests right now. Trending will be back in a minute.",
  upstream_unavailable: "Jupiter did not answer. Trending will be back in a minute.",
  upstream_empty: "Jupiter has no open events right now.",
  all_filtered: "Every market on the board is priced outside 2c to 98c right now, so there is nothing to back.",
};

export interface TrendingTab {
  events: TrendingEvent[];
  rows: TrendingRow[];
  reason: TrendingEmptyReason | null;
}

export interface TrendingRawMarket {
  marketId?: unknown;
  title?: unknown;
  status?: unknown;
  /** Unix seconds. Inline on every market the `/events` read returns. */
  closeTime?: unknown;
  pricing?: { buyYesPriceUsd?: unknown; buyNoPriceUsd?: unknown; volume?: unknown } | null;
}

export interface TrendingRawEvent {
  eventId?: unknown;
  metadata?: { title?: unknown; imageUrl?: unknown } | null;
  volumeUsd?: unknown;
  /** BK-36: the volume traded today. The endpoint's own sort is ignored, so this is what we sort on. */
  volume24hr?: unknown;
  markets?: TrendingRawMarket[] | null;
}

export const TRENDING_EVENTS_CAP = 10;
export const TRENDING_MARKETS_CAP = 40;

/**
 * Markets shown per event. The cap is 40 markets across 10 events, and one event (a 58-market
 * nominee board) would otherwise eat the whole budget and hide the other nine. Four each shows
 * the breadth of Trending; the full market list lives on the market page.
 */
export const TRENDING_MARKETS_PER_EVENT = Math.floor(TRENDING_MARKETS_CAP / TRENDING_EVENTS_CAP);

/**
 * BK-30, the range a market must be inside to be offered. Upstream prices are micro-USD, so
 * these are 2c and 98c. Both ends are inclusive: 2c and 98c are still offers, 1c and 99c are
 * the settled-fact prices the ticket was filed about.
 */
export const TRENDING_MIN_PRICE_MICRO = 20_000;
export const TRENDING_MAX_PRICE_MICRO = 980_000;

/** One dollar in micro-USD. A binary market's two sides sum to it. */
const MICRO_DOLLAR = 1_000_000;

function marketVolume(raw: TrendingRawMarket): number {
  const value = Number(raw.pricing?.volume);
  return Number.isFinite(value) ? value : 0;
}

function marketIdOf(raw: TrendingRawMarket): string {
  return typeof raw.marketId === "string" ? raw.marketId.trim() : "";
}

function priceMicroOf(raw: TrendingRawMarket): number {
  return Number(raw.pricing?.buyYesPriceUsd);
}

/** True only for a price inside 2c..98c. NaN, 0, 1c and 100c are all outside it. */
function isOfferPriceMicro(priceMicro: number): boolean {
  return (
    Number.isFinite(priceMicro) &&
    priceMicro >= TRENDING_MIN_PRICE_MICRO &&
    priceMicro <= TRENDING_MAX_PRICE_MICRO
  );
}

/**
 * The NO side. Upstream sends `buyNoPriceUsd` on every live market; when a payload omits it,
 * the binary complement of YES is used rather than a blank, because a row is required to show
 * both sides. Never invents a price outside the pair.
 */
function noPriceMicroOf(raw: TrendingRawMarket, yesPriceMicro: number): number {
  const noPriceMicro = Number(raw.pricing?.buyNoPriceUsd);
  if (Number.isFinite(noPriceMicro) && noPriceMicro > 0 && noPriceMicro < MICRO_DOLLAR) return noPriceMicro;
  return MICRO_DOLLAR - yesPriceMicro;
}

/**
 * The close time for a market: the inline field first, then a value resolved separately. Null
 * means nobody knows it, and null is not a close that has passed.
 */
function closeTimeOf(raw: TrendingRawMarket, resolved: ReadonlyMap<string, number | null>): number | null {
  return asCloseTime(raw.closeTime) ?? resolved.get(marketIdOf(raw)) ?? null;
}

function toMarket(
  raw: TrendingRawMarket,
  resolved: ReadonlyMap<string, number | null>,
  nowMs: number,
): TrendingMarket | null {
  const marketId = marketIdOf(raw);
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const priceMicro = priceMicroOf(raw);
  // Only markets that can actually be backed: open, named, priced as an offer, and not finished.
  if (!marketId || !title) return null;
  if (raw.status !== undefined && raw.status !== "open") return null;
  if (!isOfferPriceMicro(priceMicro)) return null;
  const closeTime = closeTimeOf(raw, resolved);
  if (isClosed(closeTime, nowMs)) return null;
  return {
    marketId,
    title,
    priceMicro,
    noPriceMicro: noPriceMicroOf(raw, priceMicro),
    volumeMicro: marketVolume(raw),
    closeTime,
  };
}

/** Ids of markets that could become rows but whose close time the payload did not carry. */
export function unresolvedCloseTimeIds(rawEvents: readonly TrendingRawEvent[]): string[] {
  const ids = new Set<string>();
  for (const event of rawEvents) {
    for (const market of event.markets ?? []) {
      const marketId = marketIdOf(market);
      if (!marketId || asCloseTime(market.closeTime) !== null) continue;
      if (!isOfferPriceMicro(priceMicroOf(market))) continue;
      ids.add(marketId);
    }
  }
  return [...ids];
}

/**
 * Pure: raw `/events` payload to the capped, sorted Trending shape. `nowMs` is a parameter so a
 * fixture can be proved against a fixed clock, and so one build reads the clock once.
 */
export function buildTrendingEvents(
  rawEvents: readonly TrendingRawEvent[],
  resolvedCloseTimes: ReadonlyMap<string, number | null> = new Map(),
  nowMs: number = Date.now(),
): TrendingEvent[] {
  const events: { event: TrendingEvent; rawMarkets: TrendingRawMarket[] }[] = [];
  for (const raw of rawEvents) {
    const eventId = typeof raw.eventId === "string" ? raw.eventId.trim() : "";
    const title = typeof raw.metadata?.title === "string" ? raw.metadata.title.trim() : "";
    const volumeMicro = Number(raw.volumeUsd);
    const todayMicro = Number(raw.volume24hr);
    if (!eventId || !title) continue;
    if (!Number.isFinite(volumeMicro) || volumeMicro <= 0) continue;
    events.push({
      event: {
        eventId,
        title,
        imageUrl: typeof raw.metadata?.imageUrl === "string" && raw.metadata.imageUrl.trim() ? raw.metadata.imageUrl : null,
        volumeMicro,
        todayMicro: Number.isFinite(todayMicro) && todayMicro > 0 ? todayMicro : 0,
        markets: [],
      },
      rawMarkets: raw.markets ?? [],
    });
  }

  /**
   * BK-36: busiest today, not biggest ever. Measured 2026-12-08: the endpoint ignores `sortBy`
   * (volume and volume24hr return byte-identical lists), so asking it to sort was never going to
   * work; `volume24hr` is in the payload, so the sort happens here instead. Lifetime volume is the
   * tie-break, which only matters for an event that has traded nothing today.
   */
  events.sort(
    (left, right) =>
      right.event.todayMicro - left.event.todayMicro || right.event.volumeMicro - left.event.volumeMicro,
  );

  const capped: TrendingEvent[] = [];
  let budget = TRENDING_MARKETS_CAP;
  for (const { event, rawMarkets } of events) {
    if (capped.length >= TRENDING_EVENTS_CAP || budget <= 0) break;
    const markets = [...rawMarkets]
      .sort((left, right) => marketVolume(right) - marketVolume(left))
      .map((market) => toMarket(market, resolvedCloseTimes, nowMs))
      .filter((market): market is TrendingMarket => market !== null)
      .slice(0, Math.min(TRENDING_MARKETS_PER_EVENT, budget));
    if (markets.length === 0) continue;
    budget -= markets.length;
    capped.push({ ...event, markets });
  }
  return capped;
}

/** The tab's flat shape, derived from the selected events so both views are one selection. */
export function toTrendingRows(events: readonly TrendingEvent[]): TrendingRow[] {
  return events.flatMap((event) =>
    event.markets.map((market) => ({
      marketId: market.marketId,
      eventId: event.eventId,
      eventTitle: event.title,
      marketTitle: market.title,
      imageUrl: event.imageUrl,
      yesPriceUsd: market.priceMicro,
      noPriceUsd: market.noPriceMicro,
      volumeUsd: market.volumeMicro,
      closeTime: market.closeTime,
    })),
  );
}

/**
 * Pure: raw payload to everything the tab needs, including the sentence for an empty list.
 * `upstream_empty` is upstream having nothing; `all_filtered` is upstream having markets and
 * every one of them failing a rule above, which is a different thing to say to a reader.
 */
export function buildTrendingTab(
  rawEvents: readonly TrendingRawEvent[],
  resolvedCloseTimes: ReadonlyMap<string, number | null> = new Map(),
  nowMs: number = Date.now(),
): TrendingTab {
  const events = buildTrendingEvents(rawEvents, resolvedCloseTimes, nowMs);
  const rows = toTrendingRows(events);
  if (rows.length > 0) return { events, rows, reason: null };
  const rawMarkets = rawEvents.reduce((total, event) => total + (event.markets?.length ?? 0), 0);
  return { events, rows, reason: rawMarkets === 0 ? "upstream_empty" : "all_filtered" };
}

/**
 * A failed read, as a reason. The HTTP wrapper maps every upstream refusal to 502 except 404,
 * so a 429 is only visible in the message it carries; both spellings are checked rather than
 * calling every failure a rate limit.
 */
export function trendingFailureReason(error: unknown): TrendingEmptyReason {
  if (error instanceof JupiterError && (error.status === 429 || /429|rate.?limit/i.test(error.message))) {
    return "upstream_rate_limited";
  }
  return "upstream_unavailable";
}

const readTrending = createCachedRead<TrendingTab>(async () => {
  const body = await jupGet<{ data?: TrendingRawEvent[] }>(
    // BK-36: fifty events as candidates, then this file sorts them by today's volume. `sortBy` is
    // ignored upstream (measured: `volume` and `volume24hr` return the same list), and a ten-event
    // window was too small to find today's busiest: the ten biggest books by lifetime volume are
    // not the ten busiest today. The payload is cached for fifteen minutes, so the larger page
    // costs one heavier request every quarter hour, not one per visitor.
    "/prediction/v1/events?includeMarkets=true&filter=trending&sortBy=volume24hr&sortDirection=desc&limit=50",
  );
  const rawEvents = body.data ?? [];
  const nowMs = Date.now();

  // The payload carries closeTime inline, so this is a miss path, not a second read per market.
  const unresolved = unresolvedCloseTimeIds(rawEvents);
  let resolvedCloseTimes = new Map<string, number | null>();
  if (unresolved.length > 0) {
    const meta = await resolveMarketMeta(unresolved, nowMs);
    resolvedCloseTimes = new Map([...meta].map(([marketId, entry]) => [marketId, entry.closeTime]));
  }

  return buildTrendingTab(rawEvents, resolvedCloseTimes, nowMs);
});

/**
 * The one Trending read. A dead upstream is an empty list with a reason, not a thrown error,
 * because the tab has a sentence to show for it; the page must still render.
 */
export async function getTrendingTab(): Promise<TrendingTab> {
  try {
    return await readTrending();
  } catch (error) {
    return { events: [], rows: [], reason: trendingFailureReason(error) };
  }
}

/** The grouped view alone, for a caller that only wants the events. Throws on upstream failure. */
export async function getTrendingEvents(): Promise<TrendingEvent[]> {
  return (await readTrending()).events;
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
