import { ImageResponse } from "next/og";
import type { ReactElement, ReactNode } from "react";
import { getMarket } from "@/lib/jupiter";
import { closeLabel, strikeDetail, strikeHeadline } from "@/lib/labels";
import { priceCents } from "@/lib/units";

const WIDTH = 1200;
const HEIGHT = 630;
const BG = "#FAF9F6";
const CARD = "#FFFFFF";
const FG = "#18181B";
const MUTED = "#52525B";
const COBALT = "#2563EB";
const SKY_WASH = "#DBEAFE";
const MINT = "#10B981";
const MINT_WASH = "#D1FAE5";
const CORAL = "#F43F5E";
const CORAL_WASH = "#FFE4E6";
const LINE = "#18181B";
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
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COBALT,
        color: "#FFFFFF",
        fontSize: 24,
        fontWeight: 700,
        padding: "8px 18px",
        borderRadius: 12,
        border: `2px solid ${LINE}`,
        boxShadow: `3px 3px 0 ${LINE}`,
      }}
    >
      Back or Fade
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
        padding: "46px 60px",
        fontFamily: "sans-serif",
        border: `8px solid ${LINE}`,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          height: 44,
        }}
      >
        <Wordmark />
        <div
          style={{
            display: "flex",
            fontSize: 20,
            fontWeight: 700,
            color: COBALT,
            backgroundColor: SKY_WASH,
            border: `2px solid ${LINE}`,
            borderRadius: 999,
            padding: "6px 16px",
            letterSpacing: 1,
          }}
        >
          SOLANA BLINK
        </div>
      </div>
      {children}
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "flex-end",
          borderTop: `2px dashed ${LINE}`,
          paddingTop: 18,
        }}
      >
        <div style={{ display: "flex", fontSize: 23, color: MUTED }}>
          Watch live Solana prediction bets. Back them or fade them in one tap.
        </div>
        {note ? (
          <div
            style={{
              display: "flex",
              fontSize: 22,
              fontWeight: 700,
              color: FG,
              backgroundColor: CARD,
              border: `2px solid ${LINE}`,
              borderRadius: 10,
              padding: "4px 12px",
            }}
          >
            {note}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function FallbackCard({ closed = false }: { closed?: boolean }) {
  return (
    <Shell>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 72 }}>
        <div style={{ display: "flex", fontSize: 24, color: CORAL, fontWeight: 700, letterSpacing: 2, marginBottom: 14 }}>
          {closed ? "BACK OR FADE · MARKET CLOSED" : "BACK OR FADE · MARKET UNAVAILABLE"}
        </div>
        <div style={{ display: "flex", fontSize: 76, fontWeight: 700, color: FG }}>{FALLBACK_TEXT}</div>
        <div style={{ display: "flex", fontSize: 26, color: MUTED, marginTop: 20 }}>
          {closed
            ? "This market is closed. Visit backorfade for live bets."
            : "This market could not be read right now, which does not mean it closed. Visit backorfade for live bets."}
        </div>
      </div>
    </Shell>
  );
}

function PriceBox(props: { label: string; value: string; bg: string; accent: string }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        backgroundColor: props.bg,
        border: `2.5px solid ${LINE}`,
        boxShadow: `4px 4px 0 ${LINE}`,
        borderRadius: 16,
        padding: "12px 26px",
        marginRight: 22,
        width: 240,
      }}
    >
      <div style={{ display: "flex", fontSize: 20, fontWeight: 700, color: FG, letterSpacing: 2 }}>{props.label}</div>
      <div style={{ display: "flex", fontSize: 68, fontWeight: 700, lineHeight: "78px", color: props.accent }}>
        {props.value}
      </div>
    </div>
  );
}

function PredictCard(props: { title: string; yes: number; no: number; volume: number | null; detail: string | null }) {
  const { lines, fontSize, lineHeight } = fittedTitle(props.title);
  return (
    <Shell note={props.volume === null ? undefined : `${compactUsd(props.volume)} vol`}>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 8 }}>
        <div style={{ display: "flex", fontSize: 20, fontWeight: 700, color: COBALT, letterSpacing: 2, marginBottom: 10 }}>
          PREDICTION MARKET
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {lines.map((line, index) => (
            <div key={index} style={{ display: "flex", fontSize, fontWeight: 700, lineHeight, color: FG, whiteSpace: "nowrap" }}>
              {line}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "row", marginTop: 20 }}>
          <PriceBox label="YES" value={`${props.yes}c`} bg={MINT_WASH} accent={MINT} />
          <PriceBox label="NO" value={`${props.no}c`} bg={CORAL_WASH} accent={CORAL} />
        </div>
        {props.detail ? (
          <div style={{ display: "flex", fontSize: 24, fontWeight: 700, color: MUTED, marginTop: 14 }}>
            {props.detail}
          </div>
        ) : null}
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
        <div style={{ display: "flex", fontSize: 36, color: positive ? MINT : CORAL }}>{changeText}</div>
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

function fallbackResponse(closed = false): Response {
  try {
    return toImage(<FallbackCard closed={closed} />);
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
        if (!market || typeof market.title !== "string") return fallbackResponse();
        // BK-32: "closed" is printed only when an upstream body says so, never when the read failed.
        if (market.status !== "open") return fallbackResponse(true);
        const yes = priceCents(market.pricing.buyYesPriceUsd);
        const no = priceCents(market.pricing.buyNoPriceUsd);
        if (!Number.isFinite(yes) || !Number.isFinite(no)) return fallbackResponse();
        const volume = Number.isFinite(market.pricing.volume) ? market.pricing.volume : null;

        // The card is rendered at request time, so it may read the clock once and label the
        // close exactly as the page does. A card has no reader zone, so it says UTC — never
        // a bare date. A bare strike becomes "target $100", never a floating price.
        const now = Date.now();
        const closeTime =
          typeof market.closeTime === "number" && Number.isFinite(market.closeTime) ? market.closeTime : null;
        const headline = strikeHeadline(market.title);
        const detail =
          headline === null
            ? closeLabel(closeTime, now, "UTC")
            : strikeDetail(market.title, yes, closeTime, now, "UTC");

        return toImage(
          <PredictCard title={headline ?? market.title} yes={yes} no={no} volume={volume} detail={detail} />,
        );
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
