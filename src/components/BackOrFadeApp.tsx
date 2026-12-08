"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { InkCharacter } from "@/components/InkCharacter";
import { SellPositionDrawer } from "@/components/SellPositionDrawer";
import { sellButtonLabel } from "@/components/sellPosition";
import { ShareSheet } from "@/components/ShareSheet";
import { SignDrawer } from "@/components/SignDrawer";
import {
  TapeRow,
  type BetIntent,
  type RowReaction,
  type ShareIntent,
} from "@/components/ZineTapeRow";
import { WalletPopover } from "@/components/WalletPopover";
import { ExternalLinkIcon, ShareIcon, SortIcon, WalletIcon } from "@/components/ZineIcons";
import { mergeTrades, nextPollDelayMs, rowsNeedDetail, TAPE_POLL_MS } from "@/lib/buffer";
import { positionsNote, positionsProblemFor, type PositionsProblem } from "@/lib/positions-state";
import type { OpenPosition, TraderRow, TrendingMarket, UserBetRecord } from "@/lib/feed";
import { closeLabel, fillTitleBlank, strikeLabel } from "@/lib/labels";
import { formatCents, formatUsd, microToCents, shortWallet, type TradeRow } from "@/lib/tape";
import { MAX_USD, MIN_USD, USDC_MINT } from "@/lib/units";

type TabId = "live" | "trending" | "traders" | "bets";
type SortMode = "newest" | "largest";
type SizeFilter = "all" | "25plus";

interface BackOrFadeAppProps {
  initialTrades: TradeRow[];
  initialTrending: TrendingMarket[];
  /** BK-30: why Trending is empty, named by the server (429, empty, all filtered). */
  trendingNote: string | null;
  initialTraders: TraderRow[];
  /** Server epoch milliseconds: the first render of every time label is computed from this. */
  initialNow: number;
}

const HISTORY_PREFIX = "backorfade_receipts_v1:";
const DISPLAY_NAME_KEY = "backorfade_display_name_v1";

const subscribeNoop = () => () => {};

function readStoredHistory(walletAddress: string): UserBetRecord[] {
  if (typeof window === "undefined" || !walletAddress) return [];
  try {
    const raw = window.localStorage.getItem(`${HISTORY_PREFIX}${walletAddress}`);
    return raw ? (JSON.parse(raw) as UserBetRecord[]) : [];
  } catch {
    return [];
  }
}

function readStoredDisplayName(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(DISPLAY_NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

export function BackOrFadeApp({
  initialTrades,
  initialTrending,
  trendingNote,
  initialTraders,
  initialNow,
}: BackOrFadeAppProps) {
  const { connection } = useConnection();
  const { publicKey, connected, disconnect } = useWallet();
  const { setVisible } = useWalletModal();
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);

  const [nowMs, setNowMs] = useState(initialNow);

  const [activeTab, setActiveTab] = useState<TabId>("live");
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [sizeFilter, setSizeFilter] = useState<SizeFilter>("all");
  const [stakeInput, setStakeInput] = useState<string>("5");

  const [trades, setTrades] = useState<TradeRow[]>(() => initialTrades.slice(0, 50));
  const [newIds, setNewIds] = useState<Set<string>>(() => new Set());
  const [trending] = useState<TrendingMarket[]>(initialTrending);
  const [traders] = useState<TraderRow[]>(initialTraders);

  const [reactions, setReactions] = useState<Record<string, RowReaction>>({});
  const [positionsData, setPositionsData] = useState<OpenPosition[] | null>(null);
  const [positionsLoading, setPositionsLoading] = useState(false);
  /** BK-20: a failed read is not an empty wallet. */
  const [positionsProblem, setPositionsProblem] = useState<PositionsProblem>(null);
  /** BK-38: the row whose sell sheet is open, and a counter that forces a fresh positions read. */
  const [sellTarget, setSellTarget] = useState<OpenPosition | null>(null);
  const [positionsReloadKey, setPositionsReloadKey] = useState(0);

  const [solBalance, setSolBalance] = useState<number | null>(null);
  const [usdcBalance, setUsdcBalance] = useState<number | null>(null);
  const [walletOpen, setWalletOpen] = useState(false);
  const [historyByWallet, setHistoryByWallet] = useState<Record<string, UserBetRecord[]>>({});
  const [localDisplayName, setLocalDisplayName] = useState<string | null>(null);

  const [activeBet, setActiveBet] = useState<BetIntent | null>(null);
  const [activeShare, setActiveShare] = useState<ShareIntent | null>(null);
  const [scrollOffset, setScrollOffset] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      setScrollOffset(Math.min(64, window.scrollY * 0.1));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const stakeUsd = useMemo(() => {
    const n = Number(stakeInput);
    if (!Number.isFinite(n)) return MIN_USD;
    return Math.min(MAX_USD, Math.max(MIN_USD, Math.round(n)));
  }, [stakeInput]);

  // Labels age on their own clock: the server seeds `now`, this keeps it honest while the
  // page sits open, without any render reading Date.now().
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  // BK-34: the tape poll. A steady 10s beat, except right after a poll that came back with rows
  // whose market did not resolve: those rows print a bare title, and waiting a whole beat to fill
  // them is the difference between a thin first screen and a full one. The delay decision lives in
  // `nextPollDelayMs` (pure, tested); this effect only owns the timer and one fetch at a time.
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let retries = 0;

    function schedule(delayMs: number) {
      if (!active) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void poll();
      }, delayMs);
    }

    async function poll() {
      let short = false;
      try {
        const res = await fetch("/api/tape");
        if (!res.ok || !active) {
          schedule(TAPE_POLL_MS);
          return;
        }
        const body = (await res.json()) as { rows?: TradeRow[] };
        const incoming = body.rows ?? [];
        setNowMs(Date.now());
        short = rowsNeedDetail(incoming);
        if (incoming.length > 0) {
          setTrades((prev) => {
            const seen = new Set(prev.map((r) => r.id));
            const fresh = incoming.filter((r) => !seen.has(r.id));
            if (fresh.length === 0) return prev;
            setNewIds(new Set(fresh.map((r) => r.id)));
            // BK-28: the merge drops closed markets, so a market that closes while the tab is
            // open leaves the Live tab on the next poll instead of ageing beside its own close.
            return mergeTrades(prev, incoming, 50, Date.now(), true);
          });
        }
      } catch {
        // Keep current buffer on transient network hiccup
      }
      if (!active) return;
      retries = short ? retries + 1 : 0;
      schedule(nextPollDelayMs(short, retries));
    }

    schedule(TAPE_POLL_MS);

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, []);

  // Fetch live SOL + USDC balances when connected
  useEffect(() => {
    if (!connected || !publicKey) return;
    let active = true;
    const mintKey = new PublicKey(USDC_MINT);

    Promise.all([
      connection.getBalance(publicKey),
      connection.getParsedTokenAccountsByOwner(publicKey, { mint: mintKey }),
    ])
      .then(([lamports, tokenAccounts]) => {
        if (!active) return;
        setSolBalance(Number(lamports) / LAMPORTS_PER_SOL);
        const totalUsdc = tokenAccounts.value.reduce((sum, acct) => {
          const info = acct.account.data.parsed as {
            info?: { tokenAmount?: { uiAmount?: number | null } };
          };
          return sum + (info?.info?.tokenAmount?.uiAmount ?? 0);
        }, 0);
        setUsdcBalance(totalUsdc);
      })
      .catch(() => {
        // Leave balances as null on RPC hiccup
      });

    return () => {
      active = false;
    };
  }, [connected, publicKey, connection]);

  // Fetch connected wallet positions when My Positions is active
  useEffect(() => {
    if (!connected || !publicKey || activeTab !== "bets") return;
    let active = true;
    const addr = publicKey.toBase58();
    fetch(`/api/positions?ownerPubkey=${encodeURIComponent(addr)}`)
      .then((r) => (r.ok ? r.json() : { data: [], status: r.status }))
      .then((body: { data?: OpenPosition[]; status?: number }) => {
        if (!active) return;
        // BK-20: an empty list only means "no bets" when the read succeeded.
        setPositionsProblem(positionsProblemFor(body.status ?? 200));
        setPositionsData(body.data ?? []);
        setPositionsLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setPositionsProblem(positionsProblemFor(null));
        setPositionsData([]);
        setPositionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [connected, publicKey, activeTab, positionsReloadKey]);

  const visibleTrades = useMemo(() => {
    const filtered =
      sizeFilter === "25plus"
        ? trades.filter((t) => t.amountUsd >= 25 * 1_000_000)
        : trades;
    if (sortMode === "largest") {
      return [...filtered].sort((a, b) => b.amountUsd - a.amountUsd);
    }
    return filtered;
  }, [trades, sizeFilter, sortMode]);

  const latestByWallet = useMemo(() => {
    const map = new Map<string, TradeRow>();
    for (const t of trades) {
      if (!map.has(t.ownerPubkey)) map.set(t.ownerPubkey, t);
    }
    return map;
  }, [trades]);

  const walletAddress = mounted && connected && publicKey ? publicKey.toBase58() : "";
  const storedHistory = walletAddress
    ? (historyByWallet[walletAddress] ?? readStoredHistory(walletAddress))
    : [];
  const displayName = localDisplayName ?? (mounted ? readStoredDisplayName() : "");

  function handleSaveDisplayName(name: string) {
    setLocalDisplayName(name);
    try {
      window.localStorage.setItem(DISPLAY_NAME_KEY, name);
    } catch {
      // Ignore storage error
    }
  }

  function handleConfirmedBet(record: UserBetRecord) {
    if (!walletAddress) return;
    const next = [record, ...storedHistory].slice(0, 30);
    setHistoryByWallet((prev) => ({ ...prev, [walletAddress]: next }));
    try {
      window.localStorage.setItem(`${HISTORY_PREFIX}${walletAddress}`, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  }

  function handleSelectBet(intent: BetIntent, rowKey?: string) {
    if (rowKey) {
      setReactions((prev) => ({ ...prev, [rowKey]: intent.stance }));
    }
    setActiveBet(intent);
  }

  function handleOpenTab(tab: TabId) {
    if (tab === "bets" && connected && publicKey) {
      setPositionsLoading(true);
    }
    setActiveTab(tab);
  }

  /**
   * BK-38: the sale confirmed on Solana. Drop the row at once — it is gone now, and waiting for the
   * read would leave a position on screen that the wallet no longer holds — then re-read so the
   * list is the chain's answer, not ours.
   */
  function handleSold(positionId: string) {
    setSellTarget(null);
    setPositionsData((prev) => (prev ? prev.filter((pos) => pos.id !== positionId) : prev));
    setPositionsReloadKey((key) => key + 1);
  }

  const walletLabel =
    mounted && connected && publicKey
      ? displayName.trim() || shortWallet(publicKey.toBase58())
      : "Connect Wallet";

  return (
    <div className="min-h-screen py-3 sm:py-6 px-2.5 sm:px-4 relative overflow-x-hidden">
      {/* Ambient + scroll-reactive editorial characters in desktop margins */}
      <div
        className="pointer-events-none hidden xl:block fixed left-3 bottom-4 opacity-95 transition-transform duration-150 ease-out"
        style={{
          transform: `translateY(${-scrollOffset}px) rotate(${(-2 + scrollOffset * 0.08).toFixed(2)}deg)`,
        }}
      >
        <div className="ambient-float">
          <InkCharacter variant="bg-doodle" className="w-64 h-64" />
        </div>
      </div>
      <div
        className="pointer-events-none hidden xl:block fixed right-3 top-14 opacity-95 transition-transform duration-150 ease-out"
        style={{
          transform: `translateY(${scrollOffset}px) rotate(${(2 - scrollOffset * 0.08).toFixed(2)}deg)`,
        }}
      >
        <div className="ambient-float">
          <InkCharacter variant="cheer" className="w-64 h-64" />
        </div>
      </div>

      <div className="paper-sheet max-w-[720px] mx-auto rounded-2xl border-2 border-ink shadow-[4px_4px_0_#18181B] overflow-hidden relative z-10">
        {/* Sticky Zine Header */}
        <header className="bg-paper/95 border-b-2 border-ink px-4 py-3.5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-cobalt border-[1.5px] border-ink shadow-[2px_2px_0_#18181B] flex items-center justify-center shrink-0">
                <InkCharacter variant="mascot" className="w-7 h-7" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-[family-name:var(--font-display)] font-bold tracking-tight text-xl sm:text-2xl leading-none text-ink">
                    Back or Fade
                  </h1>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-mono font-bold bg-mint-wash border border-ink rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-mint animate-pulse" />
                    LIVE 10s
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-ink-muted mt-1 leading-snug">
                  Watch live Solana prediction bets. Back them or fade them in one tap.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (mounted && connected && publicKey) {
                  setWalletOpen((o) => !o);
                } else {
                  setVisible(true);
                }
              }}
              className={`zine-btn min-h-[40px] inline-flex items-center gap-1.5 text-xs font-mono font-bold px-3 py-1.5 rounded-lg shrink-0 ${
                mounted && connected ? "bg-sky-wash text-ink" : "bg-cobalt text-white"
              }`}
            >
              <WalletIcon className="w-3.5 h-3.5" />
              {walletLabel}
            </button>
          </div>

          {/* Stake Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-mono font-bold text-ink-muted mr-1">
                TAP STAKE:
              </span>
              {[5, 25].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setStakeInput(String(preset))}
                  className={`px-2.5 py-1 text-xs font-mono font-bold rounded-md border border-ink cursor-pointer transition-colors ${
                    stakeUsd === preset
                      ? "bg-cobalt text-white"
                      : "bg-white text-ink hover:bg-sky-wash"
                  }`}
                >
                  ${preset}
                </button>
              ))}
              <label className="inline-flex items-center gap-1 bg-white border border-ink rounded-md px-2 py-0.5 text-xs font-mono">
                <span className="text-ink-muted">$</span>
                <input
                  type="number"
                  min={MIN_USD}
                  max={MAX_USD}
                  value={stakeInput}
                  onChange={(e) => setStakeInput(e.target.value)}
                  aria-label="Custom stake amount in USD"
                  className="w-12 bg-transparent font-bold text-ink focus:outline-none tabular-nums"
                />
              </label>
            </div>
            <span className="text-[11px] font-mono text-ink-muted">
              ${MIN_USD}–${MAX_USD} USDC
            </span>
          </div>
        </header>

        {/* 4-Tab Bar */}
        <nav
          aria-label="Feed tabs"
          className="px-4 py-2.5 border-b border-ink/20 bg-paper/90 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                ["live", "Live Tape"],
                // BK-36: the tab ranks on the last 24 hours of volume, because the endpoint ignores
                // its own sort parameter and ranking on lifetime volume showed the biggest books ever.
                ["trending", "Trending 24h"],
                // BK-36: ranked by win rate over at least twenty settled bets, not by volume.
                ["traders", "Top Traders"],
                ["bets", "My Positions"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => handleOpenTab(id)}
                className={`zine-btn min-h-[38px] whitespace-nowrap text-xs font-bold px-3 py-1.5 rounded-lg ${
                  activeTab === id ? "bg-cobalt text-white" : "bg-white text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {activeTab === "live" && (
            <div className="flex items-center gap-1.5 text-xs font-mono">
              <button
                type="button"
                onClick={() => setSortMode((s) => (s === "newest" ? "largest" : "newest"))}
                className="inline-flex items-center gap-1 px-2.5 py-1 font-bold rounded-md border border-ink bg-white text-ink hover:bg-sky-wash cursor-pointer"
              >
                <SortIcon className="w-3.5 h-3.5" />
                {sortMode === "newest" ? "Newest" : "Largest $"}
              </button>
              <button
                type="button"
                onClick={() => setSizeFilter((f) => (f === "all" ? "25plus" : "all"))}
                className={`px-2.5 py-1 font-bold rounded-md border border-ink cursor-pointer ${
                  sizeFilter === "25plus" ? "bg-ink text-white" : "bg-white text-ink"
                }`}
              >
                {sizeFilter === "25plus" ? "$25+" : "All"}
              </button>
            </div>
          )}
        </nav>

        {/* Tab Content */}
        <main className="p-3.5 sm:p-4 space-y-3 min-h-[420px]">
          {activeTab === "live" && (
            <>
              <div className="flex items-center justify-between gap-2 text-xs font-mono text-ink-muted px-0.5">
                <div className="flex items-center gap-2.5">
                  <InkCharacter variant="coin-hug" className="w-16 h-16 shrink-0" />
                  <span>
                    Last <strong className="text-ink">{visibleTrades.length}</strong> backs seen since
                    you opened this
                  </span>
                </div>
                {activeBet && (
                  <span className="text-cobalt font-bold">
                    Selected: {activeBet.stance.toUpperCase()} ${stakeUsd}
                  </span>
                )}
              </div>

              {visibleTrades.length === 0 ? (
                <div className="zine-card rounded-xl p-6 text-center space-y-2">
                  <InkCharacter variant="mug" className="w-16 h-14 mx-auto" />
                  <p className="font-bold text-sm">Waiting for matching bets on the tape…</p>
                  <p className="text-xs font-mono text-ink-muted">
                    Polls live Jupiter predictions every 10 seconds.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleTrades.map((trade) => (
                    <TapeRow
                      key={trade.id}
                      trade={trade}
                      stakeUsd={stakeUsd}
                      now={nowMs}
                      reaction={reactions[trade.id] ?? null}
                      isNew={newIds.has(trade.id)}
                      onSelectBet={(intent) => handleSelectBet(intent, trade.id)}
                      onShare={(intent) => setActiveShare(intent)}
                    />
                  ))}
                </div>
              )}
            </>
          )}

          {activeTab === "trending" && (
            <div className="space-y-3">
              {trending.length === 0 ? (
                <div className="zine-card rounded-xl p-6 text-center space-y-2">
                  <InkCharacter variant="mug" className="w-16 h-14 mx-auto" />
                  <p className="font-bold text-sm">Nothing to show on Trending right now.</p>
                  <p className="text-xs font-mono text-ink-muted">
                    {trendingNote ?? "The board came back empty. Try again in a minute."}
                  </p>
                </div>
              ) : (
                trending.map((m) => {
                  const key = `trend-${m.marketId}`;
                  const reaction = reactions[key] ?? null;
                  return (
                    <article
                      key={m.marketId}
                      className={`zine-card zine-card-interactive rounded-xl p-3.5 relative overflow-hidden ${
                        reaction ? "animate-recoil" : ""
                      }`}
                    >
                      {reaction === "back" && (
                        <div className="sweep-mint absolute inset-0 pointer-events-none" />
                      )}
                      {reaction === "fade" && (
                        <div className="sweep-coral absolute inset-0 pointer-events-none" />
                      )}
                      <div className="relative z-10">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="px-2 py-0.5 font-mono font-bold bg-sky-wash text-cobalt border border-ink rounded">
                            TRENDING · {formatUsd(m.volumeUsd)} VOL
                          </span>
                          <span className="font-mono text-ink-muted">
                            YES {formatCents(m.yesPriceUsd)} · NO {formatCents(m.noPriceUsd)}
                            {closeLabel(m.closeTime, nowMs) ? ` · ${closeLabel(m.closeTime, nowMs)}` : ""}
                          </span>
                        </div>
                        <h3 className="mt-2 font-bold text-[15px] leading-snug text-ink">
                          {fillTitleBlank(m.eventTitle, m.marketTitle)}
                        </h3>
                        {m.marketTitle && m.marketTitle !== m.eventTitle && (
                          <p className="mt-0.5 text-xs text-ink-muted">
                            {strikeLabel(m.marketTitle, microToCents(m.yesPriceUsd), m.closeTime, nowMs) ?? m.marketTitle}
                          </p>
                        )}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleSelectBet(
                                  {
                                    marketId: m.marketId,
                                    eventTitle: m.eventTitle,
                                    marketTitle: m.marketTitle,
                                    stance: "back",
                                    side: "yes",
                                    priceUsd: m.yesPriceUsd,
                                  },
                                  key,
                                )
                              }
                              disabled={"closed" in m && m.closed === true}
                              className="zine-btn min-h-[40px] bg-mint text-ink text-xs font-extrabold px-3.5 py-1.5 rounded-lg font-mono tabular-nums disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              YES ${stakeUsd}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleSelectBet(
                                  {
                                    marketId: m.marketId,
                                    eventTitle: m.eventTitle,
                                    marketTitle: m.marketTitle,
                                    stance: "fade",
                                    side: "no",
                                    priceUsd: m.noPriceUsd,
                                  },
                                  key,
                                )
                              }
                              disabled={"closed" in m && m.closed === true}
                              className="zine-btn min-h-[40px] bg-coral text-white text-xs font-extrabold px-3.5 py-1.5 rounded-lg font-mono tabular-nums disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              NO ${stakeUsd}
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveShare({
                                marketId: m.marketId,
                                title: m.eventTitle,
                                side: "yes",
                                priceUsd: m.yesPriceUsd,
                              })
                            }
                            className="zine-btn min-h-[40px] inline-flex items-center gap-1.5 bg-paper text-cobalt text-xs font-bold px-3 py-1.5 rounded-lg"
                          >
                            <ShareIcon className="w-3.5 h-3.5" />
                            Share
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          )}

          {activeTab === "traders" && (
            <div className="space-y-3">
              {traders.length === 0 ? (
                <div className="zine-card rounded-xl p-6 text-center space-y-2">
                  <InkCharacter variant="mug" className="w-16 h-14 mx-auto" />
                  <p className="font-bold text-sm">Leaderboard unavailable right now.</p>
                </div>
              ) : (
                traders.map((tr, idx) => {
                  const recent = latestByWallet.get(tr.ownerPubkey) ?? null;
                  return (
                    <div key={tr.ownerPubkey} className="space-y-2">
                      <div className="zine-card rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-1.5 py-0.5 text-xs font-mono font-extrabold bg-cobalt text-white rounded border border-ink">
                            #{idx + 1}
                          </span>
                          <span className="font-mono font-bold text-sm">
                            {shortWallet(tr.ownerPubkey)}
                          </span>
                          <span className="px-2 py-0.5 text-xs font-mono font-bold bg-mint-wash border border-ink rounded">
                            {Math.round(tr.winRatePct)}% WIN
                          </span>
                        </div>
                        <div className="text-xs font-mono text-ink-muted tabular-nums">
                          {tr.predictionsCount} bets ·{" "}
                          <strong className="text-ink">
                            {tr.correctPredictions}W {tr.wrongPredictions}L
                          </strong>
                        </div>
                      </div>

                      {recent ? (
                        <TapeRow
                          trade={recent}
                          stakeUsd={stakeUsd}
                          now={nowMs}
                          reaction={reactions[`trader-${recent.id}`] ?? null}
                          onSelectBet={(intent) => handleSelectBet(intent, `trader-${recent.id}`)}
                          onShare={(intent) => setActiveShare(intent)}
                        />
                      ) : (
                        <div className="rounded-xl p-3 bg-paper/90 border border-dashed border-ink/35 flex items-center gap-3">
                          <InkCharacter variant="mug" className="w-12 h-10 shrink-0" />
                          <p className="text-xs font-mono text-ink-muted">
                            no recent back on the tape
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {activeTab === "bets" && (
            <div className="space-y-3">
              {!mounted || !connected || !publicKey ? (
                <div className="zine-card rounded-xl p-6 text-center space-y-3">
                  <InkCharacter variant="mug" className="w-20 h-20 mx-auto" />
                  <h2 className="font-bold text-base">Connect a wallet to see your bets</h2>
                  <button
                    type="button"
                    onClick={() => setVisible(true)}
                    className="zine-btn bg-cobalt text-white text-xs font-extrabold px-4 py-2 rounded-lg"
                  >
                    Connect Wallet
                  </button>
                </div>
              ) : !positionsLoading &&
                positionsProblem === null &&
                (!positionsData || positionsData.length === 0) &&
                storedHistory.length === 0 ? (
                <div className="zine-card rounded-xl p-6 text-center space-y-3">
                  <InkCharacter variant="mug" className="w-20 h-20 mx-auto" />
                  <p className="font-mono text-sm font-bold text-ink">no bets yet</p>
                  <button
                    type="button"
                    onClick={() => handleOpenTab("live")}
                    className="zine-btn bg-cobalt text-white text-xs font-extrabold px-4 py-2 rounded-lg"
                  >
                    ← Back to Live Tape
                  </button>
                </div>
              ) : (
                <>
                  <div className="zine-card rounded-xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h2 className="font-bold text-sm">Open Positions</h2>
                      <a
                        href="https://jup.ag/prediction"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-mono font-bold text-cobalt hover:underline"
                      >
                        Manage on Jupiter
                        <ExternalLinkIcon className="w-3 h-3" />
                      </a>
                    </div>
                    {positionsLoading ? (
                      <p className="text-xs font-mono text-ink-muted">Loading open positions…</p>
                    ) : positionsNote(positionsProblem) ? (
                      <p className="text-xs font-mono text-ink-muted">{positionsNote(positionsProblem)}</p>
                    ) : !positionsData || positionsData.length === 0 ? (
                      <p className="text-xs font-mono text-ink-muted">
                        indexing may lag a few seconds
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {positionsData.map((pos) => (
                          <div
                            key={pos.id}
                            className="bg-paper px-3 py-2.5 rounded-xl border border-ink/30 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`px-1.5 py-0.5 font-mono font-bold rounded border border-ink ${
                                    pos.side === "yes" ? "bg-mint-wash" : "bg-coral-wash"
                                  }`}
                                >
                                  {pos.side.toUpperCase()}
                                </span>
                                <span className="font-mono font-bold">{pos.sharesText}</span>
                                {pos.valueText && (
                                  <span className="font-mono text-ink-muted">· {pos.valueText}</span>
                                )}
                              </div>
                              <p className="font-bold text-sm text-ink truncate max-w-[400px]">
                                {fillTitleBlank(pos.eventTitle, pos.marketTitle)}
                              </p>
                              {pos.marketTitle && pos.marketTitle !== pos.eventTitle && (
                                <p className="text-ink-muted truncate max-w-[400px]">
                                  {pos.marketTitle}
                                </p>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {mounted && connected && publicKey && (
                                <button
                                  type="button"
                                  onClick={() => setSellTarget(pos)}
                                  aria-label={sellButtonLabel(pos)}
                                  aria-haspopup="dialog"
                                  className="zine-btn inline-flex items-center gap-1 bg-coral text-white font-mono font-bold px-2.5 py-1.5 rounded-lg"
                                >
                                  Sell
                                </button>
                              )}
                              <a
                                href="https://jup.ag/prediction"
                                target="_blank"
                                rel="noreferrer"
                                className="zine-btn inline-flex items-center gap-1 bg-white text-cobalt font-mono font-bold px-2.5 py-1.5 rounded-lg"
                              >
                                Manage on Jupiter
                                <ExternalLinkIcon className="w-3 h-3" />
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {storedHistory.length > 0 && (
                    <div className="zine-card rounded-xl p-3.5 space-y-2.5">
                      <h2 className="font-bold text-sm">Receipts</h2>
                      <div className="space-y-2">
                        {storedHistory.map((item) => (
                          <div
                            key={item.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-xs bg-paper px-3 py-2 rounded-xl border border-ink/30"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`px-1.5 py-0.5 font-mono font-bold uppercase rounded border border-ink ${
                                    item.side === "yes" ? "bg-mint-wash" : "bg-coral-wash"
                                  }`}
                                >
                                  {item.stance} {item.side}
                                </span>
                                <span className="font-mono font-extrabold">${item.amountUsd}</span>
                                <span className="font-mono text-[11px] text-ink-muted">
                                  · {new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                </span>
                              </div>
                              <p className="text-ink font-medium truncate max-w-[380px] mt-0.5">
                                {item.eventTitle || item.marketTitle}
                              </p>
                            </div>
                            <a
                              href={`https://solscan.io/tx/${item.signature}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-mono font-bold text-cobalt hover:underline shrink-0"
                            >
                              Solscan
                              <ExternalLinkIcon className="w-3 h-3" />
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </main>

        <footer className="px-4 py-3 border-t border-ink/20 bg-paper/95 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-ink-muted">
          <span>Back or Fade · USDC on Solana</span>
          <div className="flex items-center gap-3">
            <a href="/privacy" className="hover:text-cobalt hover:underline">
              Privacy
            </a>
            <a href="/terms" className="hover:text-cobalt hover:underline">
              Terms
            </a>
          </div>
        </footer>
      </div>

      {activeBet && (
        <SignDrawer
          bet={activeBet}
          initialStake={stakeUsd}
          usdcBalance={usdcBalance}
          onClose={() => setActiveBet(null)}
          onConfirmed={handleConfirmedBet}
          onOpenShare={(intent) => {
            setActiveBet(null);
            setActiveShare(intent);
          }}
        />
      )}

      {activeShare && (
        <ShareSheet share={activeShare} onClose={() => setActiveShare(null)} />
      )}

      {/* BK-38: only a row from the live positions read can open this, never a stored receipt. */}
      {sellTarget && mounted && connected && publicKey && (
        <SellPositionDrawer
          position={sellTarget}
          onClose={() => setSellTarget(null)}
          onSold={() => handleSold(sellTarget.id)}
        />
      )}

      {walletOpen && mounted && connected && publicKey && (
        <WalletPopover
          address={publicKey.toBase58()}
          displayName={displayName}
          solBalance={solBalance}
          usdcBalance={usdcBalance}
          onSaveDisplayName={handleSaveDisplayName}
          onGoMyBets={() => handleOpenTab("bets")}
          onDisconnect={() => {
            void disconnect();
          }}
          onClose={() => setWalletOpen(false)}
        />
      )}
    </div>
  );
}
