"use client";

import { InkCharacter } from "@/components/InkCharacter";
import { ShareIcon } from "@/components/ZineIcons";
import { formatCents, formatUsd, shortWallet, type TradeRow, type TradeSide } from "@/lib/tape";

export type RowReaction = "back" | "fade" | null;

export interface BetIntent {
  marketId: string;
  eventTitle: string;
  marketTitle: string;
  stance: "back" | "fade";
  side: TradeSide;
  priceUsd: number;
  originalWallet?: string;
  originalAmountUsd?: number;
}

export interface ShareIntent {
  marketId: string;
  title: string;
  side: TradeSide;
  priceUsd: number;
}

interface TapeRowProps {
  trade: TradeRow;
  stakeUsd: number;
  reaction?: RowReaction;
  isNew?: boolean;
  onSelectBet: (intent: BetIntent) => void;
  onShare: (intent: ShareIntent) => void;
}

function relativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}

export function TapeRow({
  trade,
  stakeUsd,
  reaction = null,
  isNew = false,
  onSelectBet,
  onShare,
}: TapeRowProps) {
  const isYes = trade.side === "yes";
  const fadeSide: TradeSide = isYes ? "no" : "yes";
  const fadePriceUsd = Math.max(10_000, 1_000_000 - trade.priceUsd);
  const title = trade.eventTitle || trade.marketTitle || "Prediction Market";

  return (
    <article
      className={`zine-card zine-card-interactive rounded-xl p-3.5 relative overflow-hidden ${
        reaction ? "animate-recoil" : ""
      } ${isNew ? "ticket-drop" : ""}`}
    >
      {reaction === "back" && <div className="sweep-mint absolute inset-0 pointer-events-none" />}
      {reaction === "fade" && <div className="sweep-coral absolute inset-0 pointer-events-none" />}

      <div className="relative z-10">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="relative flex flex-wrap items-center gap-1.5">
            {isNew && (
              <span className="px-1.5 py-0.5 text-[10px] font-mono font-extrabold bg-cobalt text-white border border-ink rounded">
                NEW
              </span>
            )}
            <span className="font-mono font-bold bg-paper px-1.5 py-0.5 rounded border border-ink/30">
              {shortWallet(trade.ownerPubkey)}
            </span>
            <span className="text-ink-muted">{trade.action === "sell" ? "sold" : "backed"}</span>
            <span
              className={`px-2 py-0.5 font-mono font-bold rounded-md border border-ink ${
                isYes ? "bg-mint-wash text-ink" : "bg-coral-wash text-ink"
              }`}
            >
              {trade.side.toUpperCase()} {formatCents(trade.priceUsd)}
            </span>
            <span className="font-mono font-extrabold text-sm tabular-nums">
              {formatUsd(trade.amountUsd)}
            </span>

            {reaction === "fade" && (
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                viewBox="0 0 220 20"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  className="strike-draw"
                  d="M2 11 Q110 6 218 11"
                  stroke="#F43F5E"
                  strokeWidth="2.8"
                  fill="none"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </div>

          <span className="font-mono text-[11px] text-ink-muted tabular-nums">
            {relativeTime(trade.timestamp)}
          </span>
        </div>

        <h3 className="mt-2 font-bold text-[15px] leading-snug text-ink line-clamp-2">{title}</h3>
        {trade.marketTitle && trade.eventTitle && trade.marketTitle !== trade.eventTitle && (
          <p className="mt-0.5 text-xs text-ink-muted truncate">{trade.marketTitle}</p>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onSelectBet({
                  marketId: trade.marketId,
                  eventTitle: trade.eventTitle,
                  marketTitle: trade.marketTitle,
                  stance: "back",
                  side: trade.side,
                  priceUsd: trade.priceUsd,
                  originalWallet: trade.ownerPubkey,
                  originalAmountUsd: trade.amountUsd,
                })
              }
              className="zine-btn min-h-[40px] bg-mint text-ink text-xs font-extrabold px-3.5 py-1.5 rounded-lg font-mono tabular-nums"
            >
              Back ${stakeUsd}
            </button>
            <button
              type="button"
              onClick={() =>
                onSelectBet({
                  marketId: trade.marketId,
                  eventTitle: trade.eventTitle,
                  marketTitle: trade.marketTitle,
                  stance: "fade",
                  side: fadeSide,
                  priceUsd: fadePriceUsd,
                  originalWallet: trade.ownerPubkey,
                  originalAmountUsd: trade.amountUsd,
                })
              }
              className="zine-btn min-h-[40px] bg-coral text-white text-xs font-extrabold px-3.5 py-1.5 rounded-lg font-mono tabular-nums"
            >
              Fade ${stakeUsd}
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              onShare({
                marketId: trade.marketId,
                title,
                side: trade.side,
                priceUsd: trade.priceUsd,
              })
            }
            className="zine-btn min-h-[40px] inline-flex items-center gap-1.5 bg-paper text-cobalt text-xs font-bold px-3 py-1.5 rounded-lg"
          >
            <ShareIcon className="w-3.5 h-3.5" />
            Share
          </button>
        </div>

        {reaction && (
          <div className="mt-2.5 pt-2.5 border-t border-dashed border-ink/30 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <InkCharacter
                variant={reaction === "back" ? "cheer" : "fade"}
                className="w-12 h-10 shrink-0"
              />
              <span
                className={`animate-stamp-slam inline-block px-2.5 py-0.5 text-xs font-mono font-extrabold border-2 border-ink rounded shadow-[2px_2px_0_#18181B] ${
                  reaction === "back" ? "bg-mint text-ink" : "bg-coral text-white"
                }`}
              >
                {reaction === "back" ? `BACKED $${stakeUsd}!` : `FADED $${stakeUsd}!`}
              </span>
            </div>
            <span className="text-[11px] font-mono text-ink-muted">
              {reaction === "back" ? `Taking ${trade.side.toUpperCase()}` : `Fading to ${fadeSide.toUpperCase()}`}
            </span>
          </div>
        )}
      </div>
    </article>
  );
}
