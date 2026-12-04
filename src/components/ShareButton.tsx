"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cardUrl, copyText, shareUrl, type ClipboardPort } from "@/lib/share";
import { formatCents, type TradeRow } from "@/lib/tape";

const COPIED_MS = 2000;

type ShareStatus = "idle" | "copied" | "manual";

export interface ShareButtonProps {
  row: TradeRow;
  /**
   * Absolute origin for the link and the card (`https://back.it`). Server renderers
   * pass the request origin so the copied link and the preview are absolute in the
   * HTML; when it is absent the component uses `window.location.origin` after mount.
   */
  origin?: string;
}

/** The browser ports, built lazily: this module also renders on the server. */
function browserPort(): ClipboardPort {
  const port: ClipboardPort = {};

  if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
    port.writeText = (text: string) => navigator.clipboard.writeText(text);
  }

  if (typeof document !== "undefined") {
    port.execCopy = (text: string) => {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.top = "0";
      area.style.left = "-9999px";
      area.style.opacity = "0";
      document.body.appendChild(area);
      try {
        area.select();
        area.setSelectionRange(0, text.length);
        return document.execCommand("copy");
      } finally {
        area.remove();
      }
    };
  }

  return port;
}

const BUTTON =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-zinc-300 " +
  "bg-white px-4 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-100 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 " +
  "dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:hover:bg-zinc-800";

const FIELD =
  "w-full min-w-0 rounded-md border border-zinc-300 bg-zinc-50 px-2 py-1.5 font-mono text-xs " +
  "text-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 " +
  "dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

export function ShareButton({ row, origin }: ShareButtonProps) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<ShareStatus>("idle");
  const [imageFailed, setImageFailed] = useState(false);
  const [base, setBase] = useState(origin ?? "");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const field = useRef<HTMLInputElement | null>(null);
  const panelId = useId();
  const fieldId = useId();

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  // A refused clipboard leaves the reader holding nothing, so put the cursor in the link.
  useEffect(() => {
    if (status !== "manual") return;
    field.current?.focus();
    field.current?.select();
  }, [status]);

  const link = shareUrl(base, row.marketId);
  const card = cardUrl(base, row.marketId);
  const label = row.marketTitle || row.eventTitle || "this market";

  const handleShare = async () => {
    // The origin is resolved here, not in an effect: a server renderer passes it, and a
    // bare tape row falls back to window.location.origin at the moment of the press.
    const resolved = origin ?? (typeof window === "undefined" ? "" : window.location.origin);
    if (resolved !== base) setBase(resolved);
    setOpen(true);
    setStatus("idle");
    if (timer.current) clearTimeout(timer.current);
    const result = await copyText(shareUrl(resolved, row.marketId), browserPort());
    setStatus(result);
    if (result === "copied") {
      timer.current = setTimeout(() => setStatus("idle"), COPIED_MS);
    }
  };

  /**
   * The panel is always in the HTML, closed with the `hidden` attribute: the absolute
   * link and card URL then exist for a crawler or a reader with no JS, and opening it
   * costs no new markup. The card image is requested only once the panel opens.
   */
  const preview: ReactNode = !open ? null : imageFailed ? (
    <div className="flex h-full w-full flex-col justify-center gap-1 p-4">
      <span className="text-sm font-medium text-zinc-800 dark:text-zinc-100">Card preview unavailable</span>
      <span className="text-xs text-zinc-600 dark:text-zinc-400">
        The link still works: it opens the same market, side, price and size.
      </span>
    </div>
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- a 1200x630 PNG from our own route; next/image would only proxy it
    <img
      src={card}
      alt={`1200 by 630 card for ${label}`}
      width={1200}
      height={630}
      loading="lazy"
      onError={() => setImageFailed(true)}
      className="h-full w-full object-cover"
    />
  );

  return (
    <div className="flex w-full min-w-0 flex-col items-start gap-2">
      <button
        type="button"
        onClick={handleShare}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Share ${label}`}
        className={BUTTON}
      >
        <span aria-hidden="true">↗</span>
        Share
      </button>

      {/*
        The copied state is the live region, not the button label: the control keeps
        one name ("Share") while a screen reader hears the outcome of the press.
      */}
      <p
        aria-live="polite"
        className="min-h-4 max-w-full break-words text-xs text-emerald-700 dark:text-emerald-400"
      >
        {status === "copied" ? "Link copied" : null}
        {status === "manual" ? "Copy blocked by the browser. The link is selected below - press Ctrl or Command + C." : null}
      </p>

      <div
        id={panelId}
        hidden={!open}
        role="group"
        aria-label={`Preview of the ${label} card`}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
        }}
        className="w-full min-w-0 max-w-sm overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg dark:border-zinc-800 dark:bg-zinc-950"
      >
        <div className="aspect-[1200/630] w-full bg-zinc-100 dark:bg-zinc-900">{preview}</div>

        <div className="flex flex-col gap-1 p-4">
          <p className="break-words text-[11px] uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            {row.eventTitle}
          </p>
          <p className="break-words text-sm font-semibold text-zinc-900 dark:text-zinc-50">{row.marketTitle}</p>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            {row.side === "yes" ? "Yes" : "No"} · {formatCents(row.priceUsd)}
          </p>

          <label htmlFor={fieldId} className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
            Share link
          </label>
          <input
            id={fieldId}
            ref={field}
            type="text"
            readOnly
            value={link}
            onFocus={(event) => event.currentTarget.select()}
            spellCheck={false}
            className={FIELD}
          />

          <a
            href={link}
            className="mt-1 text-xs font-medium text-emerald-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 dark:text-emerald-400"
          >
            Open the market page
          </a>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Nothing is posted and no account is connected. This only copies a link.
          </p>
        </div>
      </div>
    </div>
  );
}
