"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletReadyState } from "@solana/wallet-adapter-base";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { InkCharacter } from "@/components/InkCharacter";
import { SignDrawer } from "@/components/SignDrawer";
import { useViewerTimeZone } from "@/components/useViewerTimeZone";
import type { BetIntent } from "@/components/ZineTapeRow";
import { clockTime } from "@/lib/buffer";
import { FALLBACK_ZONE, closeLabel, strikeDetail, strikeHeadline, windowLabel } from "@/lib/labels";
import { formatCents, formatUsd, shortWallet, type TradeRow } from "@/lib/tape";
import { MAX_USD, MIN_USD } from "@/lib/units";

export interface PredictTradeProps {
  marketId: string;
  title: string;
  eventTitle?: string | null;
  yesCents: number;
  noCents: number;
  volumeLabel: string | null;
  /** BK-24's contract: unix seconds, or null when Jupiter publishes none. */
  closeTime: number | null;
  /** BK-28: a closed market keeps its fills here as history and offers no trade buttons. */
  closed?: boolean;
  /** BK-29: upstream rules text, printed in full and never truncated. */
  rulesPrimary?: string | null;
  rulesSecondary?: string | null;
  /** BK-29: link to the source market. */
  sourceUrl?: string | null;
  /** BK-28: fills for this market, closed or not. */
  history?: TradeRow[];
  /** BK-32: the last good body is being served; this line says how old it is. */
  notice?: string | null;
  /** Server-provided epoch milliseconds; no render reads the wall clock. */
  now: number;
}

type TradeSide = "yes" | "no";

const PRESET_AMOUNTS = [5, 25] as const;

function shortAddress(address: string): string {
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

const noopSubscribe = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;
const getClientHref = () => window.location.href;
const getServerHref = () => "";

export function PredictTradeClient({
  marketId,
  title,
  eventTitle,
  yesCents,
  noCents,
  volumeLabel,
  closeTime,
  closed = false,
  rulesPrimary = null,
  rulesSecondary = null,
  sourceUrl = null,
  history = [],
  notice = null,
  now,
}: PredictTradeProps) {
  const { publicKey, connected, wallets, disconnect } = useWallet();

  const mounted = useSyncExternalStore(noopSubscribe, getClientMounted, getServerMounted);
  const currentUrl = useSyncExternalStore(noopSubscribe, getClientHref, getServerHref);
  const timeZone = useViewerTimeZone() ?? FALLBACK_ZONE;
  const [customAmount, setCustomAmount] = useState("10");
  const [activeBet, setActiveBet] = useState<{ intent: BetIntent; stake: number } | null>(null);
  const [boundsError, setBoundsError] = useState<string | null>(null);

  // One set of words for this market, on the row, here and on the card: a strike is a target,
  // and every time is either relative or carries a zone.
  const headline = strikeHeadline(title);
  const target = strikeDetail(title, yesCents, closeTime, now, timeZone);
  const close = closeLabel(closeTime, now, timeZone);
  const shownTitle = headline ?? windowLabel(title, now, timeZone);
  const shownEventTitle = eventTitle ? windowLabel(eventTitle, now, timeZone) : null;
  const detail = target ?? (close === null ? null : `Market ${close}`);

  const availableWallets = wallets.filter(
    (w) => w.readyState === WalletReadyState.Installed || w.readyState === WalletReadyState.Loadable,
  );
  const noWalletDetected = mounted && availableWallets.length === 0;

  function openBetDrawer(side: TradeSide, amount: number) {
    if (!Number.isFinite(amount) || amount < MIN_USD || amount > MAX_USD) {
      setBoundsError(`Amount must be between $${MIN_USD} and $${MAX_USD} USDC.`);
      return;
    }
    setBoundsError(null);
    const priceUsd = (side === "yes" ? yesCents : noCents) * 10_000;
    setActiveBet({
      stake: Math.round(amount),
      intent: {
        marketId,
        eventTitle: eventTitle ?? title,
        marketTitle: title,
        stance: side === "yes" ? "back" : "fade",
        side,
        priceUsd,
      },
    });
  }

  function handleCustomBuy(side: TradeSide) {
    openBetDrawer(side, Number(customAmount));
  }

  const encodedUrl = currentUrl ? encodeURIComponent(currentUrl) : "";
  const solflareBrowseUrl = encodedUrl ? `https://solflare.com/ul/v1/browse/${encodedUrl}?ref=${encodedUrl}` : "https://solflare.com/download";
  const phantomBrowseUrl = encodedUrl ? `https://phantom.app/ul/browse/${encodedUrl}?ref=${encodedUrl}` : "https://phantom.app/download";

  return (
    <div className="min-h-screen px-3 sm:px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-xl">
        <header className="mb-4 flex items-center justify-between px-1">
          <Link href="/" className="inline-flex items-center gap-2 group">
            <span className="w-8 h-8 rounded-lg bg-cobalt border-[1.5px] border-ink shadow-[2px_2px_0_#18181B] flex items-center justify-center">
              <InkCharacter variant="mascot" className="w-5 h-5" />
            </span>
            <span className="font-[family-name:var(--font-display)] text-lg font-bold tracking-tight text-ink group-hover:text-cobalt">
              Back or Fade
            </span>
          </Link>
          <span className="px-2.5 py-0.5 text-[11px] font-mono font-bold bg-sky-wash text-cobalt border border-ink rounded-full">
            SOLANA · USDC
          </span>
        </header>

        <main className="paper-sheet rounded-2xl border-2 border-ink shadow-[4px_4px_0_#18181B] p-5 sm:p-7">
          {notice !== null ? (
            <p
              role="status"
              className="mb-4 rounded-lg border border-ink bg-sky-wash px-3 py-2 text-[11px] font-mono font-bold text-cobalt"
            >
              {notice}
            </p>
          ) : null}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="px-2 py-0.5 bg-sky-wash text-cobalt font-bold border border-ink rounded">
              PREDICTION MARKET
            </span>
            {volumeLabel ? (
              <span className="font-bold text-ink bg-white px-2 py-0.5 rounded border border-ink">
                {volumeLabel} vol
              </span>
            ) : null}
          </div>

          {shownEventTitle ? (
            <p className="mb-1 text-sm font-mono font-bold uppercase tracking-wide text-ink-muted">{shownEventTitle}</p>
          ) : null}
          <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold leading-snug text-ink">
            {shownTitle}
          </h1>

          <div className="mt-2 min-h-[22px] flex flex-wrap items-center gap-2 text-[11px] font-mono">
            {detail !== null ? (
              <span className="px-2 py-0.5 font-bold bg-mint-wash border border-ink rounded-md tabular-nums">
                {detail}
              </span>
            ) : null}
          </div>

          {/* BK-29: the upstream rules in full, plus the source market link. */}
          <section className="mt-5 rounded-xl border-[1.5px] border-ink bg-white p-4 space-y-2">
            <h2 className="text-xs font-mono font-extrabold uppercase tracking-widest text-ink">
              Market rules
            </h2>
            {rulesPrimary !== null ? (
              <p className="text-sm text-ink leading-relaxed whitespace-pre-line break-words">{rulesPrimary}</p>
            ) : (
              <p className="text-sm text-ink-muted">No rules text published for this market.</p>
            )}
            {rulesSecondary !== null && (
              <p className="text-sm text-ink leading-relaxed whitespace-pre-line break-words">{rulesSecondary}</p>
            )}
            {sourceUrl !== null && (
              <a
                href={sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-mono font-bold text-cobalt hover:underline"
              >
                Source market on Jupiter
                <span aria-hidden="true">↗</span>
              </a>
            )}
          </section>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="zine-card rounded-xl bg-mint-wash px-4 py-3">
              <div className="text-xs font-mono font-bold tracking-widest text-ink">YES</div>
              <div className="mt-1 text-3xl sm:text-4xl font-mono font-extrabold text-ink tabular-nums">
                {yesCents > 0 ? `${yesCents}c` : "\u2014"}
              </div>
              {yesCents <= 0 ? (
                <div className="mt-1 text-[10px] font-mono font-bold uppercase tracking-wide text-ink-muted">
                  no YES quote right now
                </div>
              ) : null}
            </div>
            <div className="zine-card rounded-xl bg-coral-wash px-4 py-3">
              <div className="text-xs font-mono font-bold tracking-widest text-ink">NO</div>
              <div className="mt-1 text-3xl sm:text-4xl font-mono font-extrabold text-coral tabular-nums">
                {noCents > 0 ? `${noCents}c` : "\u2014"}
              </div>
              {noCents <= 0 ? (
                <div className="mt-1 text-[10px] font-mono font-bold uppercase tracking-wide text-ink-muted">
                  no NO quote right now
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-6 border-t-2 border-dashed border-ink/25 pt-5">
            {closed ? (
              <div className="zine-card rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2 py-0.5 text-[11px] font-mono font-extrabold bg-coral-wash border border-ink rounded">
                    MARKET CLOSED
                  </span>
                  <span className="text-xs font-mono text-ink-muted">history, no live trading</span>
                </div>
                <p className="text-sm text-ink-muted">
                  This market has closed. The fills below are history and cannot be traded.
                </p>
                <h3 className="text-xs font-mono font-extrabold uppercase tracking-widest text-ink">
                  Fill history
                </h3>
                {history.length === 0 ? (
                  <p className="text-xs font-mono text-ink-muted">
                    No fills for this market in the current feed.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {history.map((fill) => (
                      <li
                        key={fill.id}
                        className="flex flex-wrap items-center gap-x-2 gap-y-1 border border-ink/25 rounded-lg bg-paper px-3 py-2 text-xs font-mono tabular-nums"
                      >
                        <span className="font-bold">{shortWallet(fill.ownerPubkey)}</span>
                        <span className={fill.side === "yes" ? "text-ink" : "text-coral"}>
                          {fill.side.toUpperCase()} {formatCents(fill.priceUsd)}
                        </span>
                        <span className="font-extrabold">{formatUsd(fill.amountUsd)}</span>
                        <span className="text-ink-muted">{clockTime(fill.timestamp)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : !mounted ? (
              <div className="zine-card rounded-xl p-4 text-sm font-mono text-ink-muted">
                Checking wallet availability…
              </div>
            ) : noWalletDetected ? (
              <div className="zine-card rounded-xl p-5 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-ink">No Solana wallet detected</h2>
                  <p className="mt-1 text-sm text-ink-muted leading-relaxed">
                    This browser does not have Solflare or Phantom available. On mobile, open this link inside your
                    wallet&apos;s in-app browser; on desktop, install Solflare or Phantom to sign.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <a
                    href={solflareBrowseUrl}
                    className="zine-btn inline-flex flex-1 items-center justify-center rounded-xl bg-mint px-4 py-2.5 text-sm font-extrabold text-ink"
                  >
                    Open in Solflare
                  </a>
                  <a
                    href={phantomBrowseUrl}
                    className="zine-btn inline-flex flex-1 items-center justify-center rounded-xl bg-cobalt px-4 py-2.5 text-sm font-extrabold text-white"
                  >
                    Open in Phantom
                  </a>
                </div>
                <div className="pt-1">
                  <Link href="/" className="text-xs font-mono font-bold text-cobalt hover:underline">
                    ← Back to Live Tape
                  </Link>
                </div>
              </div>
            ) : !connected || !publicKey ? (
              <div className="space-y-3">
                <p className="text-sm text-ink-muted">
                  Connect Solflare or Phantom to back YES or NO in one tap.
                </p>
                <WalletMultiButton />
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-ink/30 bg-white px-3.5 py-2.5 text-xs">
                  <span className="font-mono text-ink-muted">
                    Connected: <span className="font-bold text-ink">{shortAddress(publicKey.toBase58())}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void disconnect()}
                    className="font-mono font-bold text-coral hover:underline cursor-pointer"
                  >
                    Disconnect
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {PRESET_AMOUNTS.map((amt) => (
                    <button
                      key={`yes-${amt}`}
                      type="button"
                      onClick={() => openBetDrawer("yes", amt)}
                      className="zine-btn rounded-xl bg-mint px-4 py-3 text-sm font-mono font-extrabold text-ink"
                    >
                      Back YES (${amt})
                    </button>
                  ))}
                  {PRESET_AMOUNTS.map((amt) => (
                    <button
                      key={`no-${amt}`}
                      type="button"
                      onClick={() => openBetDrawer("no", amt)}
                      className="zine-btn rounded-xl bg-coral px-4 py-3 text-sm font-mono font-extrabold text-white"
                    >
                      Fade NO (${amt})
                    </button>
                  ))}
                </div>

                <div className="zine-card rounded-xl p-3.5 space-y-2.5">
                  <label htmlFor="custom-usd" className="block text-xs font-mono font-bold text-ink-muted">
                    CUSTOM AMOUNT (${MIN_USD}–${MAX_USD} USDC)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id="custom-usd"
                      type="number"
                      min={MIN_USD}
                      max={MAX_USD}
                      step="1"
                      value={customAmount}
                      onChange={(e) => setCustomAmount(e.target.value)}
                      className="w-full sm:w-32 rounded-lg border-[1.5px] border-ink bg-paper px-3 py-2 text-sm font-mono font-bold text-ink focus:outline-none tabular-nums"
                    />
                    <div className="flex flex-1 gap-2">
                      <button
                        type="button"
                        onClick={() => handleCustomBuy("yes")}
                        className="zine-btn flex-1 rounded-lg bg-mint-wash px-3 py-2 text-sm font-extrabold text-ink"
                      >
                        Back YES
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCustomBuy("no")}
                        className="zine-btn flex-1 rounded-lg bg-coral-wash px-3 py-2 text-sm font-extrabold text-coral"
                      >
                        Fade NO
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {boundsError && (
              <div className="mt-4 rounded-xl border-[1.5px] border-ink bg-coral-wash p-3.5 text-xs font-mono font-bold text-coral">
                {boundsError}
              </div>
            )}
          </div>
        </main>

        <footer className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-ink-muted px-1">
          <span>Watch live Solana prediction bets. Back them or fade them in one tap.</span>
          <div className="flex items-center gap-3">
            <Link href="/privacy" className="hover:text-cobalt hover:underline">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-cobalt hover:underline">
              Terms
            </Link>
            <Link href="/" className="font-bold text-cobalt hover:underline">
              backorfade
            </Link>
          </div>
        </footer>
      </div>

      {activeBet && (
        <SignDrawer
          bet={activeBet.intent}
          initialStake={activeBet.stake}
          usdcBalance={null}
          onClose={() => setActiveBet(null)}
        />
      )}
    </div>
  );
}
