"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { VersionedTransaction } from "@solana/web3.js";
import { useCallback, useEffect, useState } from "react";

import { oppositeSidePriceMicro, resolveIsYes, tradeSideFor, type MirrorVariant } from "@/lib/mirror";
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

const BUTTON =
  "h-11 rounded-full border border-black/10 px-4 text-sm font-medium transition-colors hover:bg-black/[.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black dark:border-white/15 dark:hover:bg-white/[.08] dark:focus-visible:outline-white";

const DIALOG_BUTTON =
  "h-11 flex-1 rounded-full text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black disabled:opacity-50 dark:focus-visible:outline-white";

function shortSignature(signature: string): string {
  return `${signature.slice(0, 8)}…${signature.slice(-8)}`;
}

/**
 * Jupiter refuses most wallets with 400 "Insufficient funds" because it simulates the
 * owner's balance before building the order. That is a fact about the wallet, not a
 * crash: say what happened and say that nothing was signed.
 */
function readableFailure(raw: string | null, verb: string, amount: number): string {
  if (!raw) return `${verb} could not build that order. Nothing was signed.`;
  if (/insufficient/i.test(raw)) {
    return `This wallet does not hold the USDC Jupiter needs for a $${amount} ${verb.toLowerCase()} (Jupiter: ${raw.trim()}). Nothing was signed.`;
  }
  return `${raw.trim()} Nothing was signed.`;
}

/**
 * Mirror: a tape row becomes this wallet's position.
 *
 * `variant="back"` buys the row's own side; `variant="fade"` buys the opposite side of the
 * same market at that side's own price. One sheet, one signature, and no row of our own —
 * the tape reads the chain.
 */
export default function MirrorButton({ row, variant = "back" }: { row: TradeRow; variant?: MirrorVariant }) {
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const { setVisible } = useWalletModal();
  const [amount, setAmount] = useState<Amount | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const working = status.kind === "working";
  const fading = variant === "fade";
  const verb = fading ? "Fade" : "Back";
  const rowLabel = row.side === "yes" ? "YES" : "NO";
  const buying = tradeSideFor(row.side, variant);
  const buyingLabel = buying === "yes" ? "YES" : "NO";
  /** Back shows the row's own price; fade shows the other side's, derived from the same row. */
  const priceMicro = fading ? oppositeSidePriceMicro(row.priceUsd) : row.priceUsd;
  const priceLabel = formatCents(priceMicro);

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
          variant,
          // The side this sheet says it is buying. The route rejects the request if the two disagree.
          isYes: resolveIsYes(row.side, variant),
          amountUsd: amount,
          account: publicKey.toBase58(),
        }),
      });
      body = (await response.json().catch(() => null)) as OrderResponse | null;
      if (!response.ok) {
        const raw = typeof body?.message === "string" ? body.message : null;
        setStatus({ kind: "error", message: readableFailure(raw, verb, amount) });
        return;
      }
    } catch {
      setStatus({
        kind: "error",
        message: `Could not reach back.it. Check your connection and try again — nothing was signed.`,
      });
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

  const titleId = `mirror-title-${row.id}-${variant}`;
  const summaryId = `mirror-summary-${row.id}-${variant}`;

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {fading ? (
          <button
            type="button"
            onClick={() => open(5)}
            aria-label={`Fade ${row.marketTitle} by buying ${buyingLabel} with $5`}
            className={BUTTON}
          >
            Fade $5
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => open(5)}
              aria-label={`Back ${row.marketTitle} ${rowLabel} with $5`}
              className={BUTTON}
            >
              Back $5
            </button>
            <button
              type="button"
              onClick={() => open(25)}
              aria-label={`Back ${row.marketTitle} ${rowLabel} with $25`}
              className={BUTTON}
            >
              Back $25
            </button>
          </>
        )}
      </div>

      {amount !== null && (
        <div className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-black/50 p-4 sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={summaryId}
            className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl dark:bg-zinc-900"
          >
            <h2 id={titleId} className="text-lg font-semibold">
              {fading ? "Fade this row" : "Back this trade"}
            </h2>

            <div id={summaryId} className="mt-4 space-y-3 text-sm">
              {fading && (
                <p className="font-medium text-zinc-900 dark:text-zinc-100">
                  Fade: buying {buyingLabel} at {priceLabel}
                </p>
              )}
              <p className="font-medium text-zinc-900 dark:text-zinc-100">{row.eventTitle}</p>
              <p className="text-zinc-600 dark:text-zinc-400">{row.marketTitle}</p>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
                <dt className="text-zinc-500 dark:text-zinc-400">Side</dt>
                <dd className="font-medium">
                  {buyingLabel}
                  {fading && <span className="text-zinc-500 dark:text-zinc-400"> (opposite of this row&apos;s {rowLabel})</span>}
                </dd>

                <dt className="text-zinc-500 dark:text-zinc-400">Price</dt>
                <dd className="font-mono">{priceLabel}</dd>

                <dt className="text-zinc-500 dark:text-zinc-400">Amount</dt>
                <dd className="font-mono">${amount}</dd>

                <dt className="text-zinc-500 dark:text-zinc-400">Wallet</dt>
                <dd className="font-mono">{publicKey ? shortWallet(publicKey.toBase58()) : "not connected"}</dd>
              </dl>

              {fading && (
                <div className="space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                  <p>
                    Same market, opposite side. {buyingLabel} is priced at 100c − this row&apos;s {rowLabel} at{" "}
                    {formatCents(row.priceUsd)}.
                  </p>
                  <p>Not a bet against the person who posted this row — you are taking the other side of the market.</p>
                </div>
              )}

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
                className={`${DIALOG_BUTTON} border border-black/10 dark:border-white/15`}
              >
                {status.kind === "sent" ? "Close" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={confirm}
                disabled={working || status.kind === "sent"}
                className={`${DIALOG_BUTTON} bg-black text-white dark:bg-white dark:text-black`}
              >
                {publicKey ? `${verb} $${amount}` : "Connect wallet"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
