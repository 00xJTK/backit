"use client";

import { useState } from "react";
import { CheckIcon, CloseIcon, CopyIcon } from "@/components/ZineIcons";
import { shortWallet } from "@/lib/tape";

interface WalletPopoverProps {
  address: string;
  displayName: string;
  solBalance: number | null;
  usdcBalance: number | null;
  onSaveDisplayName: (name: string) => void;
  onGoMyBets: () => void;
  onDisconnect: () => void;
  onClose: () => void;
}

export function WalletPopover({
  address,
  displayName,
  solBalance,
  usdcBalance,
  onSaveDisplayName,
  onGoMyBets,
  onDisconnect,
  onClose,
}: WalletPopoverProps) {
  const [nameInput, setNameInput] = useState(displayName);
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex justify-center sm:justify-end items-start pt-16 px-3 sm:pr-6 bg-ink/20"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Wallet profile"
    >
      <div
        className="zine-card w-full max-w-xs rounded-2xl p-4 space-y-3 animate-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-ink/20 pb-2">
          <span className="font-bold text-sm">Wallet Profile</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wallet menu"
            className="p-1 rounded-md border border-ink/30 bg-paper hover:bg-sky-wash cursor-pointer"
          >
            <CloseIcon className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs font-mono">
          <div className="bg-paper border border-ink/30 rounded-lg p-2">
            <span className="text-ink-muted block text-[10px]">USDC</span>
            <strong className="text-sm tabular-nums">
              {usdcBalance !== null ? `$${usdcBalance.toFixed(2)}` : "—"}
            </strong>
          </div>
          <div className="bg-paper border border-ink/30 rounded-lg p-2">
            <span className="text-ink-muted block text-[10px]">SOL</span>
            <strong className="text-sm tabular-nums">
              {solBalance !== null ? solBalance.toFixed(3) : "—"}
            </strong>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-mono font-bold text-ink-muted">DISPLAY NAME</label>
          <div className="flex gap-1.5">
            <input
              type="text"
              maxLength={24}
              placeholder={shortWallet(address)}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="flex-1 bg-paper border border-ink rounded-lg px-2.5 py-1.5 text-xs font-mono focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onSaveDisplayName(nameInput.trim())}
              className="zine-btn bg-cobalt text-white text-xs font-bold px-2.5 py-1.5 rounded-lg"
            >
              Save
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1 text-xs">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 font-mono font-bold text-ink hover:text-cobalt cursor-pointer"
          >
            {copied ? <CheckIcon className="w-3.5 h-3.5 text-mint" /> : <CopyIcon className="w-3.5 h-3.5" />}
            {copied ? "Copied!" : shortWallet(address)}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onGoMyBets();
            }}
            className="font-mono font-bold text-cobalt hover:underline cursor-pointer"
          >
            My Positions →
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onDisconnect();
            onClose();
          }}
          className="zine-btn w-full bg-coral-wash text-coral text-xs font-extrabold py-2 rounded-xl"
        >
          Disconnect
        </button>
      </div>
    </div>
  );
}
