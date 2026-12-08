"use client";

/**
 * BK-41 — the market page's own trade controls.
 *
 * A visitor arriving from a shared link had prices and rules and nothing to press. This is the
 * tape's control set, on the market page: the same $5 / $25 chips, the same Back / Fade, the
 * same `POST /api/mirror/order`, the same deserialize → signTransaction → send → confirm path
 * as `MirrorButton`, and the drawer conventions BK-38 set in `SellPositionDrawer` (focus in,
 * Tab trapped, Escape closes, focus restored).
 *
 * Only rendered once a wallet is connected: nothing appears here that cannot work.
 */

import { useEffect, useId, useRef, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { VersionedTransaction } from "@solana/web3.js";
import { InkCharacter } from "@/components/InkCharacter";
import { CloseIcon } from "@/components/ZineIcons";
import { MAX_USD, MIN_USD } from "@/lib/units";
import {
  buildMarketOrderRequest,
  fillSummary,
  ORDER_FAILED_MESSAGE,
  orderRefusalMessage,
  parseStake,
  quoteCentsFor,
  quoteLabel,
  signatureFailure,
  tradeActionLabel,
  tradeSideLabel,
  type MarketTradeVariant,
} from "@/components/marketTrade";

interface MarketTradeBarProps {
  marketId: string;
  title: string;
  eventTitle?: string | null;
  yesCents: number;
  noCents: number;
}

type Phase =
  | { kind: "review" }
  | { kind: "working"; label: string }
  | { kind: "error"; message: string }
  | { kind: "done"; signature: string; summary: string };

interface OrderResponse {
  transaction?: unknown;
  contracts?: unknown;
  message?: unknown;
}

const PRESETS = [5, 25] as const;

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), a[href], select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function MarketTradeBar({ marketId, title, eventTitle, yesCents, noCents }: MarketTradeBarProps) {
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const { setVisible } = useWalletModal();

  const [stakeInput, setStakeInput] = useState("5");
  const [active, setActive] = useState<{ variant: MarketTradeVariant; amountUsd: number } | null>(null);

  const parsed = parseStake(stakeInput);
  const stakeUsd = parsed.ok ? parsed.value : null;

  function open(variant: MarketTradeVariant) {
    if (!parsed.ok) return;
    setActive({ variant, amountUsd: parsed.value });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-mono font-bold text-ink-muted mr-1">STAKE:</span>
          {PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setStakeInput(String(preset))}
              aria-pressed={stakeUsd === preset}
              className={`px-2.5 py-1 text-xs font-mono font-bold rounded-md border border-ink cursor-pointer transition-colors ${
                stakeUsd === preset ? "bg-cobalt text-white" : "bg-white text-ink hover:bg-sky-wash"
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
              step="1"
              value={stakeInput}
              onChange={(event) => setStakeInput(event.target.value)}
              aria-label="Custom stake amount in USD"
              className="w-14 bg-transparent font-bold text-ink focus:outline-none tabular-nums"
            />
          </label>
        </div>
        <span className="text-[11px] font-mono text-ink-muted">
          ${MIN_USD}–${MAX_USD} USDC
        </span>
      </div>

      {!parsed.ok && (
        <p role="alert" className="text-[11px] font-mono font-bold text-coral">
          {parsed.message}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        {(["back", "fade"] as const).map((variant) => {
          const cents = quoteCentsFor(variant, yesCents, noCents);
          return (
            <button
              key={variant}
              type="button"
              disabled={cents === null || stakeUsd === null}
              onClick={() => open(variant)}
              aria-label={`${tradeActionLabel(variant)} with $${stakeUsd ?? ""} at ${quoteLabel(cents)}`}
              className={`zine-btn rounded-xl px-4 py-3 text-sm font-mono font-extrabold disabled:opacity-50 disabled:cursor-not-allowed ${
                variant === "back" ? "bg-mint text-ink" : "bg-coral text-white"
              }`}
            >
              {tradeActionLabel(variant)}
              <span className="block text-[11px] font-bold opacity-80">
                {stakeUsd === null ? "set a stake" : `$${stakeUsd} · ${quoteLabel(cents)}`}
              </span>
            </button>
          );
        })}
      </div>

      {active !== null && (
        <MarketOrderDrawer
          marketId={marketId}
          title={title}
          eventTitle={eventTitle ?? null}
          variant={active.variant}
          amountUsd={active.amountUsd}
          quotedCents={quoteCentsFor(active.variant, yesCents, noCents)}
          onClose={() => setActive(null)}
          connection={connection}
          account={publicKey ? publicKey.toBase58() : null}
          signTransaction={signTransaction}
          onNeedWallet={() => setVisible(true)}
        />
      )}
    </div>
  );
}

interface MarketOrderDrawerProps {
  marketId: string;
  title: string;
  eventTitle: string | null;
  variant: MarketTradeVariant;
  amountUsd: number;
  quotedCents: number | null;
  onClose: () => void;
  connection: ReturnType<typeof useConnection>["connection"];
  account: string | null;
  signTransaction: ReturnType<typeof useWallet>["signTransaction"];
  onNeedWallet: () => void;
}

function MarketOrderDrawer({
  marketId,
  title,
  eventTitle,
  variant,
  amountUsd,
  quotedCents,
  onClose,
  connection,
  account,
  signTransaction,
  onNeedWallet,
}: MarketOrderDrawerProps) {
  const [phase, setPhase] = useState<Phase>({ kind: "review" });
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const busyRef = useRef(false);
  const titleId = useId();
  const summaryId = useId();
  const warningId = useId();

  const working = phase.kind === "working";
  const done = phase.kind === "done";
  const sideLabel = tradeSideLabel(variant);
  const action = tradeActionLabel(variant);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    busyRef.current = working;
  }, [working]);

  // Capture the opener, focus the panel, trap Tab, close on Escape, restore focus on unmount.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    panel?.querySelector<HTMLElement>(FOCUSABLE)?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (busyRef.current) return;
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab" || !panel) return;
      const focusables = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      opener?.focus();
    };
  }, []);

  async function handleConfirm() {
    if (working) return;
    if (!account) {
      onNeedWallet();
      setPhase({ kind: "error", message: "Connect a wallet, then press " + action + " again. Nothing was sent." });
      return;
    }
    if (!signTransaction) {
      setPhase({ kind: "error", message: "This wallet cannot sign transactions. Nothing was sent." });
      return;
    }

    setPhase({ kind: "working", label: "Building the order…" });

    let body: OrderResponse | null = null;
    let status = 0;
    try {
      const response = await fetch("/api/mirror/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildMarketOrderRequest(marketId, variant, amountUsd, account)),
      });
      status = response.status;
      body = (await response.json().catch(() => null)) as OrderResponse | null;
    } catch {
      setPhase({
        kind: "error",
        message: "Could not reach back.it, so nothing was sent. Check your connection and try again.",
      });
      return;
    }

    const said = typeof body?.message === "string" ? body.message : null;
    const refusal = orderRefusalMessage(status, said);
    if (refusal !== null) {
      setPhase({ kind: "error", message: refusal });
      return;
    }

    const transaction = typeof body?.transaction === "string" ? body.transaction : "";
    if (!transaction) {
      setPhase({ kind: "error", message: ORDER_FAILED_MESSAGE });
      return;
    }

    const contracts = typeof body?.contracts === "string" ? body.contracts : "0";
    const summary = fillSummary(amountUsd, contracts);

    // The endpoint's own quote, printed before the wallet is asked for anything. One frame is
    // awaited so the sentence is on screen when the wallet prompt opens over it.
    setPhase({ kind: "working", label: `Confirm ${summary} in your wallet…` });
    await new Promise<void>((resolve) => {
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => resolve());
      else setTimeout(resolve, 0);
    });

    let signed: VersionedTransaction;
    try {
      const bytes = Uint8Array.from(atob(transaction), (character) => character.charCodeAt(0));
      signed = await signTransaction(VersionedTransaction.deserialize(bytes));
    } catch (err) {
      setPhase({ kind: "error", message: signatureFailure(err) });
      return;
    }

    setPhase({ kind: "working", label: "Sending to Solana…" });
    try {
      const signature = await connection.sendRawTransaction(signed.serialize(), { skipPreflight: false });
      await connection.confirmTransaction(signature, "confirmed");
      setPhase({ kind: "done", signature, summary });
    } catch (err) {
      setPhase({ kind: "error", message: signatureFailure(err) });
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end items-end sm:items-stretch bg-ink/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={`${summaryId} ${warningId}`}
      onClick={(event) => {
        if (event.target === event.currentTarget && !working) onClose();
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
                  done ? "bg-mint text-ink" : variant === "back" ? "bg-mint-wash text-ink" : "bg-coral-wash text-ink"
                }`}
              >
                {done ? "ORDER CONFIRMED" : action.toUpperCase()}
              </span>
              <p className="text-[11px] font-mono text-ink-muted mt-1">1 tap + wallet signature</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={working}
              aria-label="Close order drawer"
              className="p-1.5 rounded-lg border border-ink/30 bg-white hover:bg-sky-wash cursor-pointer"
            >
              <CloseIcon className="w-4 h-4" />
            </button>
          </div>

          <div className="zine-card rounded-xl p-3.5 space-y-2">
            <h2 id={titleId} className="font-bold text-base leading-snug text-ink">
              {done ? `Sent: ${action} $${amountUsd}` : `${action} with $${amountUsd}?`}
            </h2>
            <div id={summaryId} className="space-y-1.5 text-xs font-mono">
              {eventTitle && <p className="font-bold text-sm text-ink">{eventTitle}</p>}
              {title && title !== eventTitle && <p className="text-ink-muted">{title}</p>}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span
                  className={`px-1.5 py-0.5 font-mono font-bold rounded border border-ink ${
                    sideLabel === "YES" ? "bg-mint-wash" : "bg-coral-wash"
                  }`}
                >
                  {sideLabel}
                </span>
                <span className="font-bold">${amountUsd}</span>
                <span className="text-ink-muted">· quoted {quoteLabel(quotedCents)}</span>
              </div>
            </div>
          </div>

          <p
            id={warningId}
            className="text-xs font-mono font-bold text-ink bg-sky-wash border border-ink rounded-lg p-2.5 leading-relaxed"
          >
            The quote moves with the market. The order endpoint&apos;s own price is shown here before
            your wallet is asked to sign; nothing is sent until you sign.
          </p>

          {working && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-sky-wash border border-ink">
              <InkCharacter variant="scribble" className="w-12 h-12 shrink-0" />
              <p className="text-xs font-mono font-bold text-ink" aria-live="polite">
                {phase.label}
              </p>
            </div>
          )}

          {phase.kind === "error" && (
            <p role="alert" className="text-xs font-mono font-bold text-coral bg-coral-wash border border-ink rounded-lg p-2.5">
              {phase.message}
            </p>
          )}

          {phase.kind === "done" && (
            <div className="zine-card rounded-xl p-4 text-center space-y-1.5">
              <InkCharacter variant="flag" className="w-16 h-16 mx-auto" />
              <p className="text-sm font-extrabold text-ink">
                {action} ${amountUsd} · {phase.summary}
              </p>
              <a
                href={`https://solscan.io/tx/${phase.signature}`}
                target="_blank"
                rel="noreferrer"
                className="inline-block font-mono text-xs font-bold text-cobalt hover:underline"
              >
                Receipt on Solscan ↗
              </a>
            </div>
          )}
        </div>

        <div className="pt-4 mt-4 border-t border-ink/20 flex items-center gap-2">
          <button
            type="button"
            disabled={working}
            onClick={onClose}
            className="zine-btn px-4 py-2.5 rounded-xl bg-white text-ink text-xs font-bold"
          >
            {done ? "Done" : "Cancel"}
          </button>
          {!done && (
            <button
              type="button"
              disabled={working}
              onClick={() => void handleConfirm()}
              aria-label={`${action} $${amountUsd} now`}
              className={`zine-btn flex-1 py-2.5 rounded-xl text-sm font-extrabold ${
                variant === "back" ? "bg-mint text-ink" : "bg-coral text-white"
              }`}
            >
              {working ? "Working…" : account ? `Confirm $${amountUsd}` : "Connect wallet"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
