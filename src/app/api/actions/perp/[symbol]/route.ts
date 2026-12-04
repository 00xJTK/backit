import { actionError, json, optionsResponse } from "@/lib/cors";
import { isSolanaAddress, MAX_USD, MIN_USD, parseUsd } from "@/lib/units";

const PRICE_TIMEOUT_MS = 10_000;

/** Mint addresses Jupiter prices under, keyed by the symbol a wallet sees. */
const MARKETS: Record<string, string> = {
  SOL: "So11111111111111111111111111111111111111112",
  BTC: "3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh",
  ETH: "7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs",
};

type Symbol_ = keyof typeof MARKETS;

function resolveSymbol(raw: string): Symbol_ | null {
  const upper = raw.trim().toUpperCase();
  return Object.prototype.hasOwnProperty.call(MARKETS, upper) ? (upper as Symbol_) : null;
}

function baseUrl(req: Request): string {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const proto = req.headers.get("x-forwarded-proto") ?? "https";
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  return `${proto}://${host}`;
}

/** Thousands separators without depending on the server's ICU data. */
function groupThousands(whole: string): string {
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** DOGE-sized numbers read better at 4dp; BTC reads better without cents. */
function formatPrice(usd: number): string {
  if (usd >= 1_000) return groupThousands(String(Math.round(usd)));
  if (usd >= 1) return usd.toFixed(2);
  return usd.toFixed(4);
}

function formatChange(pct: number): string {
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`;
}

interface PriceQuote {
  usdPrice: number;
  priceChange24h: number;
}

interface PriceV3Entry {
  usdPrice?: number;
  priceChange24h?: number;
}

async function fetchQuote(mint: string): Promise<PriceQuote | null> {
  const key = process.env.JUPITER_API_KEY;
  const res = await fetch(`https://api.jup.ag/price/v3?ids=${encodeURIComponent(mint)}`, {
    headers: key ? { "x-api-key": key } : {},
    signal: AbortSignal.timeout(PRICE_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) return null;

  const body: unknown = await res.json();
  if (typeof body !== "object" || body === null) return null;

  const entry = (body as Record<string, PriceV3Entry | undefined>)[mint];
  if (!entry || typeof entry.usdPrice !== "number" || !Number.isFinite(entry.usdPrice) || entry.usdPrice <= 0) {
    return null;
  }
  const change = typeof entry.priceChange24h === "number" && Number.isFinite(entry.priceChange24h)
    ? entry.priceChange24h
    : 0;
  return { usdPrice: entry.usdPrice, priceChange24h: change };
}

function unknownMarket(): Response {
  return actionError("Unknown market. Try SOL, BTC or ETH.", 400);
}

export async function OPTIONS(): Promise<Response> {
  return optionsResponse();
}

export async function GET(req: Request, ctx: { params: Promise<{ symbol: string }> }) {
  const { symbol: raw } = await ctx.params;
  const symbol = resolveSymbol(raw);
  if (!symbol) return unknownMarket();

  let quote: PriceQuote | null = null;
  try {
    quote = await fetchQuote(MARKETS[symbol]!);
  } catch {
    quote = null;
  }
  // R-QUAL-1: an upstream outage is still a JSON 400 toast, never a 500 or an HTML page.
  if (!quote) return actionError("Live prices are unavailable right now. Try again shortly.", 400);

  const price = formatPrice(quote.usdPrice);
  const base = baseUrl(req);

  return json({
    type: "action",
    icon: `${base}/api/og/perp/${symbol}`,
    title: `${symbol}-PERP · $${price}`,
    description: `${formatChange(quote.priceChange24h)} in the last 24h. Mark $${price}. Up to 5x. Settlement on Solana.`,
    label: "Back It",
    links: {
      actions: [
        { label: "Long 5x ($10)", href: `/api/actions/perp/${symbol}?dir=long&lev=5&amount=10` },
        { label: "Short 5x ($10)", href: `/api/actions/perp/${symbol}?dir=short&lev=5&amount=10` },
        { label: "Long 2x ($25)", href: `/api/actions/perp/${symbol}?dir=long&lev=2&amount=25` },
        { label: "Short 2x ($25)", href: `/api/actions/perp/${symbol}?dir=short&lev=2&amount=25` },
        { type: "external-link", label: "Trade on Jupiter", href: "https://jup.ag/perps" },
      ],
    },
  });
}

export async function POST(req: Request, ctx: { params: Promise<{ symbol: string }> }) {
  const { symbol: raw } = await ctx.params;
  const symbol = resolveSymbol(raw);
  if (!symbol) return unknownMarket();

  const url = new URL(req.url);
  const dir = (url.searchParams.get("dir") ?? "").toLowerCase();
  const lev = url.searchParams.get("lev");
  const amount = parseUsd(url.searchParams.get("amount"));

  if (dir !== "long" && dir !== "short") return actionError('Direction must be "long" or "short".');
  if (lev !== "2" && lev !== "5") return actionError("Leverage must be 2x or 5x.");
  if (amount === null) return actionError(`Amount must be between $${MIN_USD} and $${MAX_USD} USDC.`);

  let account: string | undefined;
  try {
    const body = (await req.json()) as { account?: string };
    account = body.account;
  } catch {
    return actionError("Wallet did not send an account.");
  }
  if (!account || !isSolanaAddress(account)) return actionError("That wallet address is not a valid Solana address.");

  // Decision 2026-12-04: Jupiter Perps has no REST order API — it is an on-chain Anchor
  // program, and their own docs mark the Perps section work-in-progress. Execution is out of
  // scope, so point at Jupiter rather than returning a transaction nobody can settle.
  return actionError("Perps trades execute on Jupiter. Tap Trade on Jupiter to open this position at the same price.", 400);
}
