"use client";

/**
 * BK-38 — the confirm drawer for selling a position you hold.
 *
 * It reuses the Back/Fade path exactly: POST for an unsigned transaction, deserialize it, ask the
 * wallet to sign it, send the signed bytes, wait for confirmation. No second wallet path, no
 * client-built instruction, and the key stays on the server.
 *
 * The drawer names the event, the market, the side and the size before the wallet is asked for a
 * signature, and says in plain words that it closes the whole position.
 */

import { useEffect, useId, useRef, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { VersionedTransaction } from "@solana/web3.js";
import { InkCharacter } from "@/components/InkCharacter";
import { CloseIcon } from "@/components/ZineIcons";
import type { OpenPosition } from "@/lib/feed";
import {
  buildSellRequest,
  SELL_FAILED_MESSAGE,
  sellMarketName,
  sellRefusalMessage,
} from "@/components/sellPosition";

interface SellPositionDrawerProps {
  position: OpenPosition;
  onClose: () => void;
  /** Called after Solana confirms the sale, with the transaction signature. */
  onSold: (signature: string) => void;
}

type Phase = { kind: "idle" } | { kind: "working"; label: string } | { kind: "error"; message: string };

interface SellResponse {
  transaction?: unknown;
  message?: unknown;
}

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), a[href], select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Anything that went wrong after the sheet was built, in words a person can act on. The wallet is
 * the only actor here whose refusal is routine: a cancelled signature is not a failure of the app.
 */
function postBuildFailure(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  if (/reject|cancel|declin/i.test(raw)) {
    return "Signature cancelled in your wallet. Nothing was sold.";
  }
  return "Solana did not accept this sale, so nothing was sold. Check My Positions before trying again.";
}

export function SellPositionDrawer({ position, onClose, onSold }: SellPositionDrawerProps) {
  const { connection } = useConnection();
  const { publicKey, connected, signTransaction } = useWallet();
  const { setVisible } = useWalletModal();

  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const busyRef = useRef(false);

  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const titleId = useId();
  const summaryId = useId();
  const warningId = useId();

  const working = phase.kind === "working";

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    busyRef.current = working;
  }, [working]);

  // Capture the opener, focus the panel, trap Tab, close on Escape, restore focus on unmount.
  // Mount-only: re-running on every state change would drag focus back to the first button while
  // the sheet is reporting progress.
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
    if (!connected || !publicKey) {
      setVisible(true);
      setPhase({ kind: "error", message: "Connect a wallet, then press Sell again. Nothing was sold." });
      return;
    }
    if (!signTransaction) {
      setPhase({ kind: "error", message: "This wallet cannot sign transactions. Nothing was sold." });
      return;
    }

    setPhase({ kind: "working", label: "Building the sale…" });

    let body: SellResponse | null = null;
    let status = 0;
    try {
      const response = await fetch("/api/mirror/sell", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildSellRequest(position, publicKey.toBase58())),
      });
      status = response.status;
      body = (await response.json().catch(() => null)) as SellResponse | null;
    } catch {
      setPhase({
        kind: "error",
        message: "Could not reach back.it, so nothing was sold. Check your connection and try again.",
      });
      return;
    }

    const said = typeof body?.message === "string" ? body.message : null;
    const refusal = sellRefusalMessage(status, said);
    if (refusal !== null) {
      setPhase({ kind: "error", message: refusal });
      return;
    }

    const transaction = typeof body?.transaction === "string" ? body.transaction : "";
    if (!transaction) {
      setPhase({ kind: "error", message: SELL_FAILED_MESSAGE });
      return;
    }

    let signed: VersionedTransaction;
    setPhase({ kind: "working", label: "Waiting for your wallet…" });
    try {
      const bytes = Uint8Array.from(atob(transaction), (character) => character.charCodeAt(0));
      signed = await signTransaction(VersionedTransaction.deserialize(bytes));
    } catch (err) {
      setPhase({ kind: "error", message: postBuildFailure(err) });
      return;
    }

    setPhase({ kind: "working", label: "Selling on Solana…" });
    try {
      const signature = await connection.sendRawTransaction(signed.serialize(), { skipPreflight: false });
      await connection.confirmTransaction(signature, "confirmed");
      onSold(signature);
    } catch (err) {
      setPhase({ kind: "error", message: postBuildFailure(err) });
    }
  }

  const market = sellMarketName(position);
  const sideLabel = position.side === "yes" ? "YES" : "NO";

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
              <span className="px-2.5 py-0.5 text-xs font-mono font-extrabold border border-ink rounded bg-coral-wash text-ink">
                SELL POSITION
              </span>
              <p className="text-[11px] font-mono text-ink-muted mt-1">
                One sale, then one wallet signature
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={working}
              aria-label="Close sell drawer"
              className="p-1.5 rounded-lg border border-ink/30 bg-white hover:bg-sky-wash cursor-pointer"
            >
              <CloseIcon className="w-4 h-4" />
            </button>
          </div>

          <div className="zine-card rounded-xl p-3.5 space-y-2">
            <h2 id={titleId} className="font-bold text-base leading-snug text-ink">
              Sell your {sideLabel} on {market}?
            </h2>
            <div id={summaryId} className="space-y-1.5 text-xs font-mono">
              <p className="font-bold text-sm text-ink">{position.eventTitle}</p>
              {position.marketTitle && position.marketTitle !== position.eventTitle && (
                <p className="text-ink-muted">{position.marketTitle}</p>
              )}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span
                  className={`px-1.5 py-0.5 font-mono font-bold rounded border border-ink ${
                    position.side === "yes" ? "bg-mint-wash" : "bg-coral-wash"
                  }`}
                >
                  {sideLabel}
                </span>
                <span className="font-bold">{position.sharesText}</span>
                {position.valueText && <span className="text-ink-muted">· worth {position.valueText}</span>}
              </div>
            </div>
          </div>

          <p
            id={warningId}
            className="text-xs font-mono font-bold text-ink bg-coral-wash border border-ink rounded-lg p-2.5 leading-relaxed"
          >
            This sells the whole position — all {position.sharesText}, not part of it — at whatever
            price the market gives you now. Once it confirms on Solana it cannot be undone.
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
            <p
              role="alert"
              className="text-xs font-mono font-bold text-coral bg-coral-wash border border-ink rounded-lg p-2.5"
            >
              {phase.message}
            </p>
          )}
        </div>

        <div className="pt-4 mt-4 border-t border-ink/20 flex items-center gap-2">
          <button
            type="button"
            disabled={working}
            onClick={onClose}
            className="zine-btn px-4 py-2.5 rounded-xl bg-white text-ink text-xs font-bold"
          >
            Keep position
          </button>
          <button
            type="button"
            disabled={working}
            onClick={() => void handleConfirm()}
            aria-label={`Sell ${position.sharesText} ${sideLabel} on ${market} now`}
            className="zine-btn flex-1 py-2.5 rounded-xl text-sm font-extrabold bg-coral text-white"
          >
            {working ? "Selling…" : `Sell ${sideLabel}`}
          </button>
        </div>
      </div>
    </div>
  );
}
