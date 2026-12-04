import { ImageResponse } from "next/og";
import type { ReactElement, ReactNode } from "react";
import { getMarket } from "@/lib/jupiter";
import { priceCents } from "@/lib/units";

const WIDTH = 1200;
const HEIGHT = 630;
const BG = "#0b0e14";
const FG = "#e6edf3";
const MUTED = "#8b949e";
const ACCENT = "#4ec9a5";
const LINE = "#1c232d";
const CACHE = "public, max-age=30, s-maxage=30, immutable";

const PERP_MINTS: Record<string, string> = {
  SOL: "So11111111111111111111111111111111111111112",
  BTC: "3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh",
  ETH: "7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs",
};

/** Last resort: a 1x1 transparent PNG, so even a Satori crash answers with an image, never a 500. */
const PIXEL_PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

const FALLBACK_TEXT = "market unavailable";

/** Split a title into lines that fit maxChars, breaking a word only when it is longer than a whole line. */
function flow(text: string, maxChars: number): string[] {
  const words: string[] = [];
  for (const word of text.split(" ")) {
    if (word.length <= maxChars) {
      words.push(word);
      continue;
    }
    for (let i = 0; i < word.length; i += maxChars) words.push(word.slice(i, i + maxChars));
  }

  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current === "" ? word : `${current} ${word}`;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current !== "") lines.push(current);
      current = word;
    }
  }
  if (current !== "") lines.push(current);
  return lines.length > 0 ? lines : ["Untitled market"];
}

/** At most three lines: shrink the type first, then cut the tail with an ellipsis. */
function fittedTitle(raw: string): { lines: string[]; fontSize: number; lineHeight: string } {
  const text = raw.replace(/\s+/g, " ").trim();
  // Satori reads a unitless lineHeight as a multiplier, so these are px strings on purpose.
  const sizes = [
    { fontSize: 56, lineHeight: "64px", maxChars: 29 },
    { fontSize: 48, lineHeight: "56px", maxChars: 35 },
    { fontSize: 40, lineHeight: "48px", maxChars: 42 },
  ];

  for (const size of sizes) {
    const lines = flow(text === "" ? "Untitled market" : text, size.maxChars);
    if (lines.length <= 3) return { lines, fontSize: size.fontSize, lineHeight: size.lineHeight };
  }

  const last = sizes[sizes.length - 1];
  const lines = flow(text, last.maxChars).slice(0, 3);
  const tail = lines[2] ?? "";
  lines[2] = `${tail.slice(0, last.maxChars - 1).trimEnd()}…`;
  return { lines, fontSize: last.fontSize, lineHeight: last.lineHeight };
}

function compactUsd(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `$${Math.round(value / 1_000)}k`;
  return `$${Math.round(value)}`;
}

function priceUsd(value: number): string {
  return new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

function Wordmark() {
  return (
    <div style={{ display: "flex", flexDirection: "row", alignItems: "center", fontSize: 28, color: MUTED }}>
      <span style={{ color: ACCENT }}>back</span>
      <span>.it</span>
    </div>
  );
}

/** One flat column, padding on the root, a single child per card: the shapes Satori handles most safely. */
function Shell({ children, note }: { children: ReactNode; note?: string }) {
  return (
    <div
      style={{
        width: WIDTH,
        height: HEIGHT,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: BG,
        color: FG,
        padding: "52px 64px",
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          height: 34,
        }}
      >
        <Wordmark />
        <div style={{ display: "flex", fontSize: 22, color: MUTED, letterSpacing: 2 }}>SOLANA</div>
      </div>
      {children}
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "flex-end",
          borderTop: `1px solid ${LINE}`,
          paddingTop: 18,
        }}
      >
        <div style={{ display: "flex", fontSize: 28, color: MUTED }}>Live odds. Settle in USDC on Solana.</div>
        {note ? <div style={{ display: "flex", fontSize: 24, color: MUTED }}>{note}</div> : null}
      </div>
    </div>
  );
}

function FallbackCard() {
  return (
    <Shell>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 96 }}>
        <div style={{ display: "flex", fontSize: 26, color: MUTED, letterSpacing: 3, marginBottom: 18 }}>BACK.IT</div>
        <div style={{ display: "flex", fontSize: 84, color: FG }}>{FALLBACK_TEXT}</div>
        <div style={{ display: "flex", fontSize: 28, color: MUTED, marginTop: 24 }}>
          This card could not load its market.
        </div>
      </div>
    </Shell>
  );
}

function PriceBox(props: { label: string; value: string; color: string }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        border: `2px solid ${LINE}`,
        borderRadius: 16,
        padding: "10px 26px",
        marginRight: 22,
        width: 240,
      }}
    >
      <div style={{ display: "flex", fontSize: 20, color: MUTED, letterSpacing: 3 }}>{props.label}</div>
      <div style={{ display: "flex", fontSize: 72, lineHeight: "82px", color: props.color }}>{props.value}</div>
    </div>
  );
}

function PredictCard(props: { title: string; yes: number; no: number; volume: number | null }) {
  const { lines, fontSize, lineHeight } = fittedTitle(props.title);
  return (
    <Shell note={props.volume === null ? undefined : `${compactUsd(props.volume)} vol`}>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 12 }}>
        <div style={{ display: "flex", fontSize: 22, color: MUTED, letterSpacing: 3, marginBottom: 12 }}>
          PREDICTION MARKET
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {lines.map((line, index) => (
            <div key={index} style={{ display: "flex", fontSize, lineHeight, color: FG, whiteSpace: "nowrap" }}>
              {line}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "row", marginTop: 22 }}>
          <PriceBox label="YES" value={`${props.yes}c`} color={ACCENT} />
          <PriceBox label="NO" value={`${props.no}c`} color={FG} />
        </div>
      </div>
    </Shell>
  );
}

function PerpCard(props: { symbol: string; price: number; change: number | null }) {
  const positive = props.change !== null && props.change >= 0;
  const changeText = props.change === null ? "" : `${positive ? "+" : ""}${props.change.toFixed(2)}% 24h`;
  return (
    <Shell note="Perps on Jupiter">
      <div style={{ display: "flex", flexDirection: "column", marginTop: 44 }}>
        <div style={{ display: "flex", fontSize: 26, color: MUTED, letterSpacing: 3 }}>{`PERP · ${props.symbol}`}</div>
        <div style={{ display: "flex", fontSize: 120, lineHeight: "132px", color: FG }}>{`$${priceUsd(props.price)}`}</div>
        <div style={{ display: "flex", fontSize: 36, color: positive ? ACCENT : MUTED }}>{changeText}</div>
      </div>
    </Shell>
  );
}

function toImage(card: ReactElement): ImageResponse {
  return new ImageResponse(card, {
    width: WIDTH,
    height: HEIGHT,
    headers: { "Cache-Control": CACHE },
  });
}

function pixelResponse(): Response {
  return new Response(Uint8Array.from(Buffer.from(PIXEL_PNG, "base64")), {
    status: 200,
    headers: { "Content-Type": "image/png", "Cache-Control": CACHE },
  });
}

function fallbackResponse(): Response {
  try {
    return toImage(<FallbackCard />);
  } catch {
    try {
      return toImage(
        <div
          style={{
            width: WIDTH,
            height: HEIGHT,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: BG,
            color: FG,
            fontSize: 64,
            fontFamily: "sans-serif",
          }}
        >
          {`back.it - ${FALLBACK_TEXT}`}
        </div>,
      );
    } catch {
      return pixelResponse();
    }
  }
}

async function fetchPerpPrice(mint: string): Promise<{ price: number; change: number | null } | null> {
  const key = process.env.JUPITER_API_KEY;
  const res = await fetch(`https://api.jup.ag/price/v3?ids=${encodeURIComponent(mint)}`, {
    headers: key ? { "x-api-key": key } : {},
    signal: AbortSignal.timeout(4_000),
    cache: "no-store",
  });
  if (!res.ok) return null;

  const body: unknown = await res.json();
  if (typeof body !== "object" || body === null) return null;
  const entry = (body as Record<string, unknown>)[mint];
  if (typeof entry !== "object" || entry === null) return null;

  const record = entry as Record<string, unknown>;
  const price = typeof record.usdPrice === "number" ? record.usdPrice : Number(record.usdPrice);
  if (!Number.isFinite(price) || price <= 0) return null;
  const change = typeof record.priceChange24h === "number" ? record.priceChange24h : null;
  return { price, change };
}

export async function GET(_req: Request, ctx: { params: Promise<{ type: string; id: string }> }) {
  try {
    const { type, id } = await ctx.params;
    const kind = (type ?? "").toLowerCase();
    const raw = id ?? "";

    if (kind === "predict") {
      try {
        const market = await getMarket(raw);
        if (!market || market.status !== "open" || typeof market.title !== "string") return fallbackResponse();
        const yes = priceCents(market.pricing.buyYesPriceUsd);
        const no = priceCents(market.pricing.buyNoPriceUsd);
        if (!Number.isFinite(yes) || !Number.isFinite(no)) return fallbackResponse();
        const volume = Number.isFinite(market.pricing.volume) ? market.pricing.volume : null;
        return toImage(<PredictCard title={market.title} yes={yes} no={no} volume={volume} />);
      } catch {
        return fallbackResponse();
      }
    }

    if (kind === "perp") {
      const symbol = raw.trim().toUpperCase();
      const mint = PERP_MINTS[symbol];
      if (!mint) return fallbackResponse();
      try {
        const quote = await fetchPerpPrice(mint);
        if (!quote) return fallbackResponse();
        return toImage(<PerpCard symbol={symbol} price={quote.price} change={quote.change} />);
      } catch {
        return fallbackResponse();
      }
    }

    return fallbackResponse();
  } catch {
    return fallbackResponse();
  }
}
