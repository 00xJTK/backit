"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { VersionedTransaction } from "@solana/web3.js";
import { useCallback, useEffect, useState } from "react";

import { formatCents, shortWallet, type TradeRow } from "@/lib/tape";

type Amount = 5 | 25;

type Status =
  | { kind: "idle" }
  | { kind: "working"; label: string }
  | { kind: "sent"; signature: string; contracts: string }
  | { kind: "error"; message: string };

interface OrderResponse {
  transaction?: unknown;
  orderPubkey?: unknown;
  contracts?: unknown;
  message?: unknown;
}

const EXPLORER = "https://solscan.io/tx/";

function shortSignature(signature: string): string {
  return `${signature.slice(0, 8)}…${signature.slice(-8)}`;
}

/**
 * Mirror: a tape row becomes this wallet's position at the same market and side.
 * One sheet, one signature, and no row of our own — the tape reads the chain.
 */
export default function MirrorButton({ row }: { row: TradeRow }) {
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const { setVisible } = useWalletModal();
  const [amount, setAmount] = useState<Amount | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const working = status.kind === "working";

  const close = useCallback(() => {
    if (working) return;
    setAmount(null);
    setStatus({ kind: "idle" });
  }, [working]);

  useEffect(() => {
    if (amount === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [amount, close]);

  function open(next: Amount) {
    setAmount(next);
    setStatus({ kind: "idle" });
  }

  async function confirm() {
    if (amount === null) return;
    if (!publicKey || !signTransaction) {
      setVisible(true);
      setStatus({ kind: "error", message: "Connect a wallet, then confirm again. Nothing has been sent." });
      return;
    }

    setStatus({ kind: "working", label: "Building the order…" });

    let body: OrderResponse | null = null;
    try {
      const response = await fetch("/api/mirror/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          marketId: row.marketId,
          side: row.side,
          amountUsd: amount,
          account: publicKey.toBase58(),
        }),
      });
      body = (await response.json().catch(() => null)) as OrderResponse | null;
      if (!response.ok) {
        const message = typeof body?.message === "string" ? body.message : "Mirror could not build that order.";
        setStatus({ kind: "error", message });
        return;
      }
    } catch {
      setStatus({ kind: "error", message: "Could not reach back.it. Check your connection and try again — nothing was signed." });
      return;
    }

    const transaction = typeof body?.transaction === "string" ? body.transaction : "";
    if (!transaction) {
      setStatus({ kind: "error", message: "Jupiter returned no transaction. Nothing was signed." });
      return;
    }

    let signed: VersionedTransaction;
    setStatus({ kind: "working", label: "Waiting for your wallet…" });
    try {
      const bytes = Uint8Array.from(atob(transaction), (character) => character.charCodeAt(0));
      signed = await signTransaction(VersionedTransaction.deserialize(bytes));
    } catch {
      setStatus({
        kind: "error",
        message: "Signature cancelled in your wallet. Nothing was sent and the tape is unchanged.",
      });
      return;
    }

    setStatus({ kind: "working", label: "Sending to Solana…" });
    try {
      const signature = await connection.sendRawTransaction(signed.serialize());
      setStatus({
        kind: "sent",
        signature,
        contracts: typeof body?.contracts === "string" ? body.contracts : "0",
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "The network rejected the transaction.";
      setStatus({ kind: "error", message: `Not sent: ${detail}` });
    }
  }

  const sideLabel = row.side === "yes" ? "YES" : "NO";

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => open(5)}
          aria-label={`Mirror ${row.marketTitle} ${sideLabel} with $5`}
          className="h-11 rounded-full border border-black/10 px-4 text-sm font-medium transition-colors hover:bg-black/[.04] focus-visible:outline-2 focus-visible:outline-offset-2 dark:border-white/15 dark:hover:bg-white/[.08]"
        >
          Mirror $5
        </button>
        <button
          type="button"
          onClick={() => open(25)}
          aria-label={`Mirror ${row.marketTitle} ${sideLabel} with $25`}
          className="h-11 rounded-full border border-black/10 px-4 text-sm font-medium transition-colors hover:bg-black/[.04] focus-visible:outline-2 focus-visible:outline-offset-2 dark:border-white/15 dark:hover:bg-white/[.08]"
        >
          Mirror $25
        </button>
      </div>

      {amount !== null && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`mirror-title-${row.id}`}
            aria-describedby={`mirror-summary-${row.id}`}
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl dark:bg-zinc-900"
          >
            <h2 id={`mirror-title-${row.id}`} className="text-lg font-semibold">
              Mirror this trade
            </h2>

            <div id={`mirror-summary-${row.id}`} className="mt-4 space-y-3 text-sm">
              <p className="font-medium text-zinc-900 dark:text-zinc-100">{row.eventTitle}</p>
              <p className="text-zinc-600 dark:text-zinc-400">{row.marketTitle}</p>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
                <dt className="text-zinc-500 dark:text-zinc-400">Side</dt>
                <dd className="font-medium">{sideLabel}</dd>

                <dt className="text-zinc-500 dark:text-zinc-400">Price</dt>
                <dd className="font-mono">{formatCents(row.priceUsd)}</dd>

                <dt className="text-zinc-500 dark:text-zinc-400">Amount</dt>
                <dd className="font-mono">${amount}</dd>

                <dt className="text-zinc-500 dark:text-zinc-400">Wallet</dt>
                <dd className="font-mono">{publicKey ? shortWallet(publicKey.toBase58()) : "not connected"}</dd>
              </dl>

              <p className="text-xs uppercase tracking-wide text-zinc-500 dark:text-zinc-400">1 tap + wallet signature</p>
            </div>

            <div aria-live="polite" className="mt-4 min-h-6 text-sm">
              {status.kind === "working" && <p className="text-zinc-600 dark:text-zinc-400">{status.label}</p>}
              {status.kind === "error" && <p className="text-red-600 dark:text-red-400">{status.message}</p>}
              {status.kind === "sent" && (
                <p className="text-emerald-700 dark:text-emerald-400">
                  Signed and sent. {status.contracts} contracts.{" "}
                  <a href={`${EXPLORER}${status.signature}`} target="_blank" rel="noreferrer" className="font-mono underline">
                    {shortSignature(status.signature)}
                  </a>
                </p>
              )}
            </div>

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={close}
                disabled={working}
                className="h-11 flex-1 rounded-full border border-black/10 text-sm font-medium disabled:opacity-50 dark:border-white/15"
              >
                {status.kind === "sent" ? "Close" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={confirm}
                disabled={working || status.kind === "sent"}
                className="h-11 flex-1 rounded-full bg-black text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-black"
              >
                {publicKey ? `Confirm $${amount}` : "Connect wallet"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
