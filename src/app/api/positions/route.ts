import { NextRequest, NextResponse } from "next/server";
import type { OpenPosition } from "@/lib/feed";
import { JupiterError, positions } from "@/lib/jupiter";
import { formatUsd } from "@/lib/tape";
import { isSolanaAddress } from "@/lib/units";

type RawRecord = Record<string, unknown>;

function str(val: unknown): string {
  return typeof val === "string" ? val.trim() : "";
}

function normalizePosition(raw: unknown, idx: number): OpenPosition | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as RawRecord;
  const evMeta = (r.eventMetadata && typeof r.eventMetadata === "object" ? r.eventMetadata : {}) as RawRecord;
  const mktMeta = (r.marketMetadata && typeof r.marketMetadata === "object" ? r.marketMetadata : {}) as RawRecord;

  const marketId = str(r.marketId) || str(r.market) || str(r.marketIdHash);
  const id = str(r.pubkey) || marketId || `pos-${idx}`;
  const eventTitle = str(evMeta.title) || str(r.eventTitle) || str(mktMeta.title) || str(r.marketTitle) || "Open Position";
  const marketTitle = str(mktMeta.title) || str(r.marketTitle) || str(r.market) || "";

  let side: "yes" | "no" = "yes";
  if (r.isYes === false || str(r.side).toLowerCase() === "no") {
    side = "no";
  }

  const rawContracts = Number(r.contracts ?? r.shares ?? r.size ?? NaN);
  const sharesText = Number.isFinite(rawContracts) && rawContracts > 0
    ? `${rawContracts.toFixed(2)} shares`
    : "Open";

  const rawUsd = Number(r.sizeUsd ?? r.valueUsd ?? r.costBasisUsd ?? NaN);
  const valueText = Number.isFinite(rawUsd) && rawUsd > 0 ? formatUsd(rawUsd) : null;

  return {
    id,
    marketId,
    eventTitle,
    marketTitle,
    side,
    sharesText,
    valueText,
  };
}

export async function GET(req: NextRequest) {
  const ownerPubkey = req.nextUrl.searchParams.get("ownerPubkey")?.trim() ?? "";
  if (!isSolanaAddress(ownerPubkey)) {
    return NextResponse.json({ error: "Invalid Solana address." }, { status: 400 });
  }
  try {
    const res = await positions(ownerPubkey);
    const items = (res.data ?? [])
      .map((item, idx) => normalizePosition(item, idx))
      .filter((item): item is OpenPosition => item !== null);
    return NextResponse.json({ data: items });
  } catch (err) {
    const status = err instanceof JupiterError ? err.status : 502;
    const message = err instanceof Error ? err.message : "Failed to load positions.";
    return NextResponse.json({ error: message }, { status });
  }
}
