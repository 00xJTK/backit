"use client";

import { useState, useSyncExternalStore } from "react";
import type { ShareIntent } from "@/components/ZineTapeRow";
import { CheckIcon, CloseIcon, CopyIcon, ExternalLinkIcon } from "@/components/ZineIcons";
import { formatCents } from "@/lib/tape";

interface ShareSheetProps {
  share: ShareIntent;
  onClose: () => void;
}

const subscribeNoop = () => () => {};

export function ShareSheet({ share, onClose }: ShareSheetProps) {
  const [copied, setCopied] = useState(false);
  const origin = useSyncExternalStore(
    subscribeNoop,
    () => window.location.origin,
    () => "",
  );

  const blinkPath = `/b/predict/${encodeURIComponent(share.marketId)}`;
  const shareUrl = origin ? `${origin}${blinkPath}` : blinkPath;
  const tweetText = `${share.title} — ${share.side.toUpperCase()} at ${formatCents(share.priceUsd)}. Back it or fade it in one tap on Back or Fade:`;
  const tweetHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}&url=${encodeURIComponent(shareUrl)}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Share Blink"
    >
      <div className="zine-card w-full max-w-md rounded-2xl p-4 sm:p-5 space-y-4 animate-pop">
        <div className="flex items-center justify-between border-b border-ink/20 pb-2.5">
          <div>
            <span className="px-2 py-0.5 text-[11px] font-mono font-bold bg-sky-wash text-cobalt border border-ink rounded">
              SHARE BLINK
            </span>
            <h2 className="font-bold text-base mt-1.5 leading-snug">{share.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share sheet"
            className="p-1.5 rounded-lg border border-ink/30 bg-paper hover:bg-sky-wash cursor-pointer self-start"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <p className="text-[11px] font-mono font-bold text-ink-muted">BLINK URL (1200×630 CARD)</p>
          <div className="bg-paper border border-ink/40 rounded-lg px-3 py-2 font-mono text-xs break-all select-all">
            {shareUrl}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="zine-btn flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 bg-sky-wash text-ink text-xs font-extrabold px-3 py-2 rounded-xl"
          >
            {copied ? <CheckIcon className="w-4 h-4 text-mint" /> : <CopyIcon className="w-4 h-4" />}
            {copied ? "Copied!" : "Copy Link"}
          </button>
          <a
            href={tweetHref}
            target="_blank"
            rel="noreferrer"
            className="zine-btn flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 bg-cobalt text-white text-xs font-extrabold px-3 py-2 rounded-xl"
          >
            Post to X
            <ExternalLinkIcon className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
