/**
 * The one place the tape's money units are converted.
 *
 * Jupiter returns both `priceUsd` and `amountUsd` in micro-USD: 860000 is 86c and $0.86;
 * 1207782000 is $1,207.78. Cents are micro / 10_000, dollars are micro / 1_000_000.
 * Never divide a value twice, and never format one straight into JSX.
 */

export type TradeSide = "yes" | "no";

export interface TradeRow {
  id: string;
  ownerPubkey: string;
  marketId: string;
  eventTitle: string;
  marketTitle: string;
  eventImageUrl: string | null;
  side: TradeSide;
  action: "buy" | "sell";
  /** micro-USD */
  amountUsd: number;
  /** micro-USD */
  priceUsd: number;
  timestamp: string;
}

const MICRO = 1_000_000;

export function microToCents(micro: number): number {
  return Math.round(micro / 10_000);
}

export function microToUsd(micro: number): number {
  return micro / MICRO;
}

export function formatCents(micro: number): string {
  return `${microToCents(micro)}c`;
}

export function formatUsd(micro: number): string {
  const usd = microToUsd(micro);
  return usd >= 1000 ? `$${Math.round(usd).toLocaleString("en-US")}` : `$${usd.toFixed(2)}`;
}

export function shortWallet(pubkey: string): string {
  return `${pubkey.slice(0, 4)}…${pubkey.slice(-4)}`;
}

export interface RawTrade {
  id: string;
  ownerPubkey: string;
  marketId: string;
  eventTitle?: string;
  marketTitle?: string;
  eventImageUrl?: string | null;
  side?: string;
  action?: string;
  amountUsd?: string | number;
  priceUsd?: string | number;
  timestamp?: string;
}

/** Map one API row to the shape the UI renders. Throws on an unusable row rather than rendering a lie. */
export function toTradeRow(raw: RawTrade): TradeRow {
  const side = String(raw.side ?? "").toLowerCase();
  if (side !== "yes" && side !== "no") throw new Error(`unusable side: ${raw.side}`);
  const amount = Number(raw.amountUsd ?? NaN);
  const price = Number(raw.priceUsd ?? NaN);
  if (!Number.isFinite(amount) || !Number.isFinite(price)) throw new Error("unusable amounts");
  return {
    id: String(raw.id),
    ownerPubkey: String(raw.ownerPubkey),
    marketId: String(raw.marketId),
    eventTitle: String(raw.eventTitle ?? ""),
    marketTitle: String(raw.marketTitle ?? ""),
    eventImageUrl: raw.eventImageUrl ?? null,
    side,
    action: String(raw.action ?? "buy").toLowerCase() === "sell" ? "sell" : "buy",
    amountUsd: amount,
    priceUsd: price,
    timestamp: String(raw.timestamp ?? new Date().toISOString()),
  };
}

const API = "https://api.jup.ag/prediction/v1";
const TTL_MS = 10_000;
let cache: { at: number; rows: TradeRow[] } | null = null;

/**
 * The global feed. Cached in-process for 10s so N visitors cost one upstream call, not N:
 * the API key is a 10 rps tier and the page must not be able to exhaust it.
 */
export async function getRecentTrades(limit = 20): Promise<TradeRow[]> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.rows.slice(0, limit);
  const key = process.env.JUPITER_API_KEY;
  const res = await fetch(`${API}/trades`, {
    headers: key ? { "x-api-key": key } : {},
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`trades feed returned ${res.status}`);
  const body = (await res.json()) as { data?: RawTrade[] };
  const rows: TradeRow[] = [];
  for (const raw of body.data ?? []) {
    try {
      rows.push(toTradeRow(raw));
    } catch {
      // skip an unusable row; the tape shows money that is real or nothing
    }
  }
  cache = { at: Date.now(), rows };
  return rows.slice(0, limit);
}
