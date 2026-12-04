import MirrorButton from "@/components/MirrorButton";
import { ShareButton } from "@/components/ShareButton";
import { relativeTime } from "@/lib/buffer";
import { formatCents, formatUsd, shortWallet, type TradeRow } from "@/lib/tape";

export interface TapeRowProps {
  row: TradeRow;
  /**
   * `trade` is a back from the feed: it has a wallet, a size and a time.
   * `market` is a market from Trending: it has a price and nothing else, so the size,
   * wallet and time are not rendered rather than rendered as zeros.
   */
  kind?: "trade" | "market";
  /** Absolute origin, so Share copies an absolute link from the first paint. */
  origin?: string;
}

/**
 * The only row markup on the site. All three tabs render this component: event title above
 * market title, then the money, then the three controls (Back, Fade, Share).
 */
export default function TapeRow({ row, kind = "trade", origin }: TapeRowProps) {
  const isTrade = kind === "trade";
  const yes = row.side === "yes";
  const sideLabel = yes ? "YES" : "NO";

  return (
    <article className="flex min-w-0 flex-col gap-3 py-4">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="break-words text-[11px] font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          {row.eventTitle || "Prediction market"}
        </p>
        <h3 className="break-words text-base font-semibold leading-snug text-zinc-900 dark:text-zinc-50">
          {row.marketTitle || "Untitled market"}
        </h3>
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-zinc-700 dark:text-zinc-300">
        <span
          className={
            yes
              ? "rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
              : "rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-rose-900 dark:bg-rose-950 dark:text-rose-200"
          }
        >
          {sideLabel}
        </span>
        <span className="font-mono tabular-nums">{formatCents(row.priceUsd)}</span>
        {isTrade && row.amountUsd > 0 && (
          <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">{formatUsd(row.amountUsd)}</span>
        )}
        {isTrade && row.ownerPubkey && (
          <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">{shortWallet(row.ownerPubkey)}</span>
        )}
        {isTrade && (
          <time dateTime={row.timestamp} suppressHydrationWarning className="text-xs text-zinc-500 dark:text-zinc-400">
            {relativeTime(row.timestamp)}
          </time>
        )}
      </div>

      <div className="flex min-w-0 flex-wrap items-start gap-2">
        <MirrorButton row={row} />
        {/* TODO(BK-18): fade control — lands as MirrorButton variant="fade" once that branch compiles here. */}
        <div className="min-w-0 flex-1">
          <ShareButton row={row} origin={origin} />
        </div>
      </div>
    </article>
  );
}
