"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { VersionedTransaction } from "@solana/web3.js";
import { InkCharacter } from "@/components/InkCharacter";
import type { BetIntent, ShareIntent } from "@/components/ZineTapeRow";
import { CloseIcon, ExternalLinkIcon, ShareIcon } from "@/components/ZineIcons";
import type { UserBetRecord } from "@/lib/feed";
import { formatCents, formatUsd, shortWallet } from "@/lib/tape";
import { MAX_USD, MIN_USD } from "@/lib/units";

interface SignDrawerProps {
  bet: BetIntent;
  initialStake: number;
  usdcBalance: number | null;
  onClose: () => void;
  onConfirmed?: (record: UserBetRecord) => void;
  onOpenShare?: (intent: ShareIntent) => void;
}

function friendlyError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  const lower = raw.toLowerCase();
  if (lower.includes("reject") || lower.includes("cancel") || lower.includes("declined")) {
    return "Signature rejected in wallet — nothing was sent.";
  }
  if (lower.includes("insufficient") || lower.includes("not enough") || lower.includes("0x1")) {
    return "Insufficient USDC or SOL balance for this transaction.";
  }
  if (lower.includes("not connected") || lower.includes("wallet")) {
    return "Connect Solflare or Phantom first.";
  }
  return raw || "Order could not be signed. Try again.";
}

export function SignDrawer({
  bet,
  initialStake,
  usdcBalance,
  onClose,
  onConfirmed,
  onOpenShare,
}: SignDrawerProps) {
  const { connection } = useConnection();
  const { publicKey, connected, signTransaction } = useWallet();
  const { setVisible } = useWalletModal();

  const panelRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  const [stakeInput, setStakeInput] = useState(String(initialStake));
  const [signing, setSigning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    signature: string;
    amountUsd: number;
    sharesEst: number;
  } | null>(null);

  // Capture opener focus, focus drawer on mount, trap Tab, handle Escape, and restore focus on close
  useEffect(() => {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    const firstFocusable = panel?.querySelector<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
    );
    firstFocusable?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "Tab" && panel) {
        const focusables = Array.from(
          panel.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      openerRef.current?.focus();
    };
  }, [onClose]);

  const parsedStake = Number(stakeInput);
  const stakeValid = Number.isFinite(parsedStake) && parsedStake >= MIN_USD && parsedStake <= MAX_USD;
  const stakeUsd = useMemo(() => {
    if (!Number.isFinite(parsedStake)) return MIN_USD;
    return Math.min(MAX_USD, Math.max(MIN_USD, Math.round(parsedStake)));
  }, [parsedStake]);

  const unitPrice = Math.max(0.01, bet.priceUsd / 1_000_000);
  const sharesEst = stakeUsd / unitPrice;
  const maxPayout = sharesEst;

  async function handleConfirm() {
    if (!connected || !publicKey) {
      setVisible(true);
      return;
    }
    if (!signTransaction) {
      setError("Connected wallet cannot sign transactions.");
      return;
    }
    if (!stakeValid) {
      setError(`Stake must be between $${MIN_USD} and $${MAX_USD} USDC.`);
      return;
    }

    setSigning(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/actions/predict/${encodeURIComponent(bet.marketId)}?side=${bet.side}&amount=${stakeUsd}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ account: publicKey.toBase58() }),
        },
      );
      const data = (await res.json()) as { transaction?: string; message?: string };
      if (!res.ok || !data.transaction) {
        throw new Error(data.message ?? "Jupiter refused to build this order.");
      }

      const raw = Uint8Array.from(atob(data.transaction), (c) => c.charCodeAt(0));
      const tx = VersionedTransaction.deserialize(raw);
      const signed = await signTransaction(tx);
      const sig = await connection.sendRawTransaction(signed.serialize(), {
        skipPreflight: false,
      });
      await connection.confirmTransaction(sig, "confirmed");

      const record: UserBetRecord = {
        id: `${sig}-${Date.now()}`,
        marketId: bet.marketId,
        eventTitle: bet.eventTitle,
        marketTitle: bet.marketTitle,
        stance: bet.stance,
        side: bet.side,
        amountUsd: stakeUsd,
        sharesEst,
        signature: sig,
        timestamp: new Date().toISOString(),
      };
      setReceipt({ signature: sig, amountUsd: stakeUsd, sharesEst });
      onConfirmed?.(record);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setSigning(false);
    }
  }

  const title = bet.eventTitle || bet.marketTitle || "Prediction Market";
  const stanceLabel =
    bet.stance === "back"
      ? `Backing ${bet.side.toUpperCase()}`
      : `Fading to ${bet.side.toUpperCase()}`;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end items-end sm:items-stretch bg-ink/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Sign prediction bet"
      onClick={(e) => {
        if (e.target === e.currentTarget && !signing) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="w-full sm:w-[400px] bg-paper border-t-2 sm:border-t-0 sm:border-l-2 border-ink shadow-[0_-4px_0_#18181B] sm:shadow-[-4px_0_0_#18181B] rounded-t-2xl sm:rounded-none p-4 sm:p-5 flex flex-col justify-between max-h-[90vh] sm:max-h-none overflow-y-auto animate-sheet-bottom sm:animate-drawer-right"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-ink/20 pb-3">
            <div>
              <span
                className={`px-2.5 py-0.5 text-xs font-mono font-extrabold border border-ink rounded ${
                  receipt
                    ? "bg-mint text-ink"
                    : bet.stance === "back"
                      ? "bg-mint-wash text-ink"
                      : "bg-coral-wash text-ink"
                }`}
              >
                {receipt ? "RECEIPT CONFIRMED" : stanceLabel.toUpperCase()}
              </span>
              <p className="text-[11px] font-mono text-ink-muted mt-1">
                1 tap + wallet signature
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={signing}
              aria-label="Close sign drawer"
              className="p-1.5 rounded-lg border border-ink/30 bg-white hover:bg-sky-wash cursor-pointer"
            >
              <CloseIcon className="w-4 h-4" />
            </button>
          </div>

          {!receipt ? (
            <>
              <div className="zine-card rounded-xl p-3.5 space-y-2">
                {bet.originalWallet && bet.originalAmountUsd !== undefined && (
                  <p className="text-xs font-mono text-ink-muted">
                    Original bet:{" "}
                    <strong className="text-ink">{shortWallet(bet.originalWallet)}</strong> for{" "}
                    <strong className="text-ink">{formatUsd(bet.originalAmountUsd)}</strong>
                  </p>
                )}
                <h2 className="font-bold text-base leading-snug text-ink">{title}</h2>
                <div className="flex items-center justify-between text-xs font-mono pt-1">
                  <span>
                    Side: <strong>{bet.side.toUpperCase()}</strong> @{" "}
                    <strong>{formatCents(bet.priceUsd)}</strong>
                  </span>
                  {usdcBalance !== null && (
                    <span className="text-ink-muted">
                      USDC: <strong className="text-ink">${usdcBalance.toFixed(2)}</strong>
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="drawer-stake-input"
                  className="block text-xs font-mono font-bold text-ink-muted"
                >
                  STAKE AMOUNT (${MIN_USD}–${MAX_USD} USDC)
                </label>
                <div className="flex items-center gap-2">
                  {[5, 25].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={signing}
                      onClick={() => setStakeInput(String(preset))}
                      className={`zine-btn px-3 py-1.5 text-xs font-mono font-bold rounded-lg ${
                        stakeUsd === preset && stakeValid
                          ? "bg-cobalt text-white"
                          : "bg-white text-ink"
                      }`}
                    >
                      ${preset}
                    </button>
                  ))}
                  <div className="flex-1 flex items-center bg-white border-[1.5px] border-ink rounded-lg px-2.5 py-1.5 font-mono text-sm">
                    <span className="text-ink-muted mr-1">$</span>
                    <input
                      id="drawer-stake-input"
                      type="number"
                      min={MIN_USD}
                      max={MAX_USD}
                      value={stakeInput}
                      disabled={signing}
                      onChange={(e) => setStakeInput(e.target.value)}
                      className="w-full bg-transparent font-bold focus:outline-none tabular-nums"
                    />
                  </div>
                </div>
                {!stakeValid && (
                  <p className="text-[11px] font-mono font-bold text-coral">
                    Enter an amount between ${MIN_USD} and ${MAX_USD}.
                  </p>
                )}
              </div>

              <div className="zine-card rounded-xl p-3 text-xs font-mono space-y-1.5 bg-white">
                <div className="flex justify-between">
                  <span className="text-ink-muted">Est. shares</span>
                  <strong className="tabular-nums">{sharesEst.toFixed(2)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-muted">Max payout (if {bet.side.toUpperCase()})</span>
                  <strong className="text-mint tabular-nums">${maxPayout.toFixed(2)}</strong>
                </div>
              </div>

              {signing && (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-sky-wash border border-ink">
                  <InkCharacter variant="scribble" className="w-12 h-12 shrink-0" />
                  <p className="text-xs font-mono font-bold text-ink">
                    Waiting for wallet signature…
                  </p>
                </div>
              )}

              {error && (
                <p className="text-xs font-mono font-bold text-coral bg-coral-wash border border-ink rounded-lg p-2.5">
                  {error}
                </p>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div className="zine-card rounded-xl p-4 text-center space-y-1.5">
                <InkCharacter variant="flag" className="w-20 h-20 mx-auto" />
                <h2 className="font-extrabold text-base">
                  {bet.stance === "back" ? "Backed" : "Faded"} {bet.side.toUpperCase()} · $
                  {receipt.amountUsd}
                </h2>
                <p className="font-mono text-xs text-ink-muted tabular-nums">
                  Est. {receipt.sharesEst.toFixed(2)} shares · Max payout $
                  {receipt.sharesEst.toFixed(2)}
                </p>
              </div>

              <div className="space-y-2 text-xs font-mono">
                <a
                  href={`https://solscan.io/tx/${receipt.signature}`}
                  target="_blank"
                  rel="noreferrer"
                  className="zine-card rounded-xl px-3 py-2.5 flex items-center justify-between hover:bg-sky-wash"
                >
                  <span>Solscan Receipt</span>
                  <span className="inline-flex items-center gap-1 font-bold text-cobalt">
                    {shortWallet(receipt.signature)}
                    <ExternalLinkIcon className="w-3.5 h-3.5" />
                  </span>
                </a>
                <a
                  href="https://jup.ag/prediction"
                  target="_blank"
                  rel="noreferrer"
                  className="zine-card rounded-xl px-3 py-2.5 flex items-center justify-between hover:bg-sky-wash"
                >
                  <span>Position</span>
                  <span className="inline-flex items-center gap-1 font-bold text-cobalt">
                    Manage on Jupiter
                    <ExternalLinkIcon className="w-3.5 h-3.5" />
                  </span>
                </a>
              </div>
            </div>
          )}
        </div>

        <div className="pt-4 mt-4 border-t border-ink/20">
          {!receipt ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={signing}
                onClick={onClose}
                className="zine-btn px-4 py-2.5 rounded-xl bg-white text-ink text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={signing || !stakeValid}
                onClick={handleConfirm}
                className={`zine-btn flex-1 py-2.5 rounded-xl text-sm font-extrabold ${
                  !connected
                    ? "bg-cobalt text-white"
                    : bet.stance === "back"
                      ? "bg-mint text-ink"
                      : "bg-coral text-white"
                }`}
              >
                {!connected
                  ? "Connect Wallet to Sign"
                  : signing
                    ? "Signing…"
                    : `Confirm & Sign $${stakeUsd}`}
              </button>
            </div>
          ) : onOpenShare ? (
            <button
              type="button"
              onClick={() =>
                onOpenShare({
                  marketId: bet.marketId,
                  title,
                  side: bet.side,
                  priceUsd: bet.priceUsd,
                })
              }
              className="zine-btn w-full py-2.5 rounded-xl bg-cobalt text-white text-sm font-extrabold inline-flex items-center justify-center gap-2"
            >
              <ShareIcon className="w-4 h-4" />
              Share Receipt Card
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="zine-btn w-full py-2.5 rounded-xl bg-cobalt text-white text-sm font-extrabold"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
