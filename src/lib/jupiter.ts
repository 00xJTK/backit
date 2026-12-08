import { createKeyedRead } from "./feed-cache.ts";
import { JupiterError, isBusyStatus } from "./jupiter-error.ts";
import { createMarketReader, type MarketRead } from "./market-read.ts";

const BASE = "https://api.jup.ag";
const TIMEOUT_MS = 12_000;

/** BK-32: re-exported where every existing caller already imports it from. */
export { JupiterError, isBusyStatus };

function headers(): Record<string, string> {
  const key = process.env.JUPITER_API_KEY;
  return key ? { "x-api-key": key, "Content-Type": "application/json" } : { "Content-Type": "application/json" };
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...init,
      headers: { ...headers(), ...(init?.headers as Record<string, string> | undefined) },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    throw new JupiterError("Jupiter did not answer in time. Try again in a moment.", 504);
  }
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  if (!res.ok) {
    const message = (body as { message?: string } | null)?.message ?? `Jupiter returned ${res.status}.`;
    // BK-32: keep the upstream status. Collapsing 429 to 502 is what let a throttled gateway
    // render as a closed market; the status is the only thing that tells the two apart.
    throw new JupiterError(message, res.status);
  }
  return body as T;
}


export interface Pricing {
  buyYesPriceUsd: number;
  buyNoPriceUsd: number;
  sellYesPriceUsd: number;
  sellNoPriceUsd: number;
  volume: number;
}

export interface Market {
  provider: string;
  marketId: string;
  status: string;
  title: string;
  closeTime: number;
  pricing: Pricing;
  outcomes: string[];
  /** Present on every live market; the /b/ page uses it to fetch the event title. */
  eventId?: string;
  marketOptions?: unknown;
}

export interface PredictionEvent {
  eventId: string;
  isActive: boolean;
  category: string;
  subcategory?: string;
  tags?: string[];
  metadata?: { title?: string; imageUrl?: string };
  volumeUsd?: number;
  volume24hr?: number;
  closeCondition?: string;
  markets?: Market[];
}

export async function tradingStatus(): Promise<{ trading_active: boolean }> {
  return call<{ trading_active: boolean }>("/prediction/v1/trading-status");
}

export async function listEvents(params: { category?: string; search?: string; limit?: number } = {}) {
  const q = new URLSearchParams();
  if (params.category) q.set("category", params.category);
  if (params.search) q.set("search", params.search);
  const body = await call<{ data: PredictionEvent[] }>(`/prediction/v1/events?${q.toString()}`);
  const events = body.data ?? [];
  const limit = params.limit ?? 24;
  return events.slice(0, limit);
}

/**
 * BK-32: one cached read per market id, 45s TTL, one in-flight call shared by concurrent
 * viewers, and the last good body served for up to ten minutes when a refresh is refused.
 * `readMarket` keeps the distinction the page needs; `getMarket` is the throwing form the rest
 * of the app already uses.
 */
const marketReader = createMarketReader({
  load: (marketId) => call<Market>(`/prediction/v1/markets/${encodeURIComponent(marketId)}`),
});

export function readMarket(marketId: string): Promise<MarketRead> {
  return marketReader.read(marketId);
}

/** Event metadata (the title) read once per 60s: it changes far slower than a price. */
const EVENT_TTL_MS = 60_000;

const readEvent = createKeyedRead<string, PredictionEvent>(
  (eventId) => call<PredictionEvent>(`/prediction/v1/events/${encodeURIComponent(eventId)}`),
  { ttlMs: EVENT_TTL_MS },
);

/** The event title, or null. A missing title must never break the page or spend the budget. */
export async function eventTitle(eventId: string | undefined): Promise<string | null> {
  if (!eventId) return null;
  try {
    const read = await readEvent(eventId);
    const title = read.value.metadata?.title;
    return typeof title === "string" && title.trim() ? title : null;
  } catch {
    return null;
  }
}

/**
 * The network read with no cache and no stale fallback: order building and market actions use
 * this, because a 45s-old `status: "open"` is not good enough to trade on.
 */
export async function fetchMarket(marketId: string): Promise<Market> {
  return call<Market>(`/prediction/v1/markets/${encodeURIComponent(marketId)}`);
}

export async function getMarket(marketId: string): Promise<Market> {
  const read = await readMarket(marketId);
  if (read.kind === "ok") return read.market;
  const status = read.kind === "busy" ? 429 : read.kind === "missing" ? 404 : 502;
  throw new JupiterError(read.message, status);
}


export interface OrderRequest {
  ownerPubkey: string;
  marketId: string;
  isYes: boolean;
  isBuy: boolean;
  /**
   * BK-45: Jupiter reads `depositAmount`, not `depositMicro`. Sent under the wrong key, the order
   * comes back 400 "Please enter an amount" and no wallet prompt ever opens — which is exactly what
   * the tape's Back button did until this was measured against the order endpoint at 22:25.
   */
  depositAmount: string;
  depositMint: string;
}

export interface OrderResponse {
  transaction: string | null;
  order?: { contracts?: string; contractsMicro?: string; avgPriceUsd?: number };
  message?: string;
}

export async function buildPredictionOrder(body: OrderRequest): Promise<OrderResponse> {
  return call<OrderResponse>("/prediction/v1/orders", { method: "POST", body: JSON.stringify(body) });
}

export async function positions(ownerPubkey: string) {
  return call<{ data: unknown[] }>(
    `/prediction/v1/positions?ownerPubkey=${encodeURIComponent(ownerPubkey)}&status=open`,
  );
}

/**
 * BK-13: the tape reads through the same key, timeout and error mapping as every other Jupiter
 * call, instead of growing a fourth HTTP wrapper with its own conventions.
 */
export function jupGet<T>(path: string): Promise<T> {
  return call<T>(path);
}
