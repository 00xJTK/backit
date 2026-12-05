"use client";

import { InkCharacter } from "@/components/InkCharacter";
import { ShareIcon } from "@/components/ZineIcons";
import { useViewerTimeZone } from "@/components/useViewerTimeZone";
import { FALLBACK_ZONE, betAge, closeLabel, strikeLabel, windowLabel, type MarketTiming } from "@/lib/labels";
import {
  formatCents,
  formatUsd,
  microToCents,
  shortWallet,
  type TradeRow,
  type TradeSide,
} from "@/lib/tape";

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
  trade: TradeRow & MarketTiming;
  stakeUsd: number;
  /** Server-provided epoch milliseconds. Renders never read the wall clock themselves. */
  now: number;
  reaction?: RowReaction;
  isNew?: boolean;
  onSelectBet: (intent: BetIntent) => void;
  onShare: (intent: ShareIntent) => void;
}

/**
 * One back on the tape. Two facts are always printed: when the bet was taken ("32s ago")
 * and when it matters ("closes in 4m" / "closed 20h ago"). A row without a close time
 * prints the bet's own time and says nothing about a close it does not know.
 */
export function TapeRow({
  trade,
  stakeUsd,
  now,
  reaction = null,
  isNew = false,
  onSelectBet,
  onShare,
}: TapeRowProps) {
  const timeZone = useViewerTimeZone() ?? FALLBACK_ZONE;
  const isYes = trade.side === "yes";
  const fadeSide: TradeSide = isYes ? "no" : "yes";
  const fadePriceUsd = Math.max(10_000, 1_000_000 - trade.priceUsd);

  const closeTime = typeof trade.closeTime === "number" && Number.isFinite(trade.closeTime) ? trade.closeTime : null;
  // The feed's flag decides when it is present; a close time already in the past is closed
  // even if the flag has not caught up, because the clock is the truth and a status is not.
  const closed = trade.closed === true || (closeTime !== null && closeTime * 1000 <= now);
  const close = closeLabel(closeTime, now, timeZone) ?? (closed ? "closed" : null);

  const cents = microToCents(trade.priceUsd);
  // No close segment here: the row prints the close on its own labelled line just below,
  // and one fact said twice reads as noise. The target and its price are what the strike
  // adds, so a bare "↑ 100" never sits next to a Back button unlabelled.
  const strike = strikeLabel(trade.marketTitle, cents, null, now, timeZone);
  const eventTitle = windowLabel(trade.eventTitle, now, timeZone);
  const marketTitle = windowLabel(trade.marketTitle, now, timeZone);
  const title = eventTitle || strike || marketTitle || "Prediction Market";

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
          <div className="relative flex flex-wrap items-center gap-1.5 min-w-0">
            {isNew && (
              <span className="px-1.5 py-0.5 text-[10px] font-mono font-extrabold bg-cobalt text-white border border-ink rounded">
                NEW
              </span>
            )}
            {closed && (
              <span className="px-1.5 py-0.5 text-[10px] font-mono font-extrabold bg-coral-wash text-ink border border-ink rounded">
                CLOSED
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
        </div>

        <h3 className="mt-2 font-bold text-[15px] leading-snug text-ink line-clamp-2">{title}</h3>
        {trade.marketTitle && trade.eventTitle && trade.marketTitle !== trade.eventTitle && (
          <p className="mt-0.5 text-xs text-ink-muted truncate">{strike ?? marketTitle}</p>
        )}

        {/* The two facts, both labelled: when it was taken, and when it stops mattering. */}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] tabular-nums">
          <span className="text-ink-muted">bet {betAge(trade.timestamp, now)}</span>
          {close !== null && (
            <>
              <span aria-hidden="true" className="text-ink/25">
                ·
              </span>
              <span className={closed ? "text-coral font-bold" : "text-ink-muted"}>{close}</span>
            </>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {closed ? (
              <span className="font-mono text-[11px] font-bold text-ink-muted">
                History only — this market is closed
              </span>
            ) : (
              <>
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
              </>
            )}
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
                className="w-20 h-20 shrink-0"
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
