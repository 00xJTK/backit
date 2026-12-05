"use client";

import type { CSSProperties } from "react";

export type InkCharacterVariant =
  | "mascot"
  | "coin-hug"
  | "cheer"
  | "fade"
  | "scribble"
  | "flag"
  | "mug"
  | "expired"
  | "bg-doodle";

interface InkCharacterProps {
  variant: InkCharacterVariant;
  className?: string;
  label?: string;
}

const DELAY_A: CSSProperties = { animationDelay: "0.35s" };
const DELAY_B: CSSProperties = { animationDelay: "0.75s" };
const DELAY_C: CSSProperties = { animationDelay: "1.1s" };

/**
 * Transparent-background Notion-editorial ink illustrations.
 * Gridlines pass cleanly behind every figure, and surrounding coins, bills,
 * arrows, steam, and sparkles animate independently.
 */
function BackTraderArt({
  className,
  label,
  compact = false,
}: {
  className: string;
  label?: string;
  compact?: boolean;
}) {
  const ariaProps = label
    ? { role: "img" as const, "aria-label": label }
    : { "aria-hidden": true as const };

  return (
    <svg
      viewBox="0 0 220 220"
      className={className}
      fill="none"
      stroke="#18181B"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...ariaProps}
    >
      {/* Twinkling ink sparkles */}
      {!compact && (
        <g>
          <path className="spark-twinkle" d="M126 24l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#FFFFFF" strokeWidth="2.4" />
          <path className="spark-twinkle" style={DELAY_A} d="M48 88l2.5 5.5 5.5 2.5-5.5 2.5-2.5 5.5-2.5-5.5-5.5-2.5 5.5-2.5z" fill="#18181B" stroke="none" />
          <path className="spark-twinkle" style={DELAY_B} d="M172 158l2.5 5.5 5.5 2.5-5.5 2.5-2.5 5.5-2.5-5.5-5.5-2.5 5.5-2.5z" fill="#FFFFFF" strokeWidth="2.2" />
        </g>
      )}

      {/* Spinning Mint $ coin */}
      <g className="coin-toss">
        <circle cx="44" cy="56" r="18" fill="#10B981" />
        <circle cx="44" cy="56" r="13" fill="#10B981" strokeWidth="2" />
        <path d="M44 47v18M39.5 51.5c0-2.2 9-2.2 9 0s-9 3.6-9 5.8 9 2.2 9 0" strokeWidth="2.4" />
      </g>

      {/* Floating Cobalt-striped betting ticket */}
      {!compact && (
        <g className="bill-float" style={DELAY_A}>
          <path
            d="M22 126l36-18a4 4 0 0 1 5.4 1.8l1.6 3.2a5 5 0 0 0 4.5 9l1.6 3.2a4 4 0 0 1-1.8 5.4l-36 18a4 4 0 0 1-5.4-1.8l-1.6-3.2a5 5 0 0 0-4.5-9l-1.6-3.2a4 4 0 0 1 1.8-5.4z"
            fill="#FFFFFF"
          />
          <path d="M31 131l32-16 4 8-32 16z" fill="#2563EB" stroke="none" />
        </g>
      )}

      {/* Lightning bolt */}
      {!compact && (
        <path
          className="spark-twinkle"
          style={DELAY_C}
          d="M176 48l-14 22h11l-7 18 18-24h-11z"
          fill="#FFFFFF"
        />
      )}

      {/* Rising Mint upward chart arrow */}
      <g className="arrow-rise">
        <path
          d="M144 136l22-22 10 10 22-24-4 14 8-19-19 2 10 6-17 18-10-10-25 25z"
          fill="#10B981"
        />
      </g>

      {/* Leaping editorial character */}
      <g className="leap-body">
        {/* Legs & shoes */}
        <path d="M98 128l-22 36 26 24 11-11-16-15 17-24z" fill="#18181B" />
        <path d="M114 128l18 28 24-18-8-11-13 10-10-15z" fill="#18181B" />
        <path d="M100 186l-9 13c-2 3 2 6 6 3l12-11z" fill="#18181B" />
        <path d="M153 128l12 12c3 3 7-1 4-5l-9-11z" fill="#18181B" />

        {/* Left & right raised blazer arms */}
        <path className="arm-l" d="M88 86L58 46l12-8 27 36z" fill="#FFFFFF" />
        <path className="arm-r" d="M126 86l30-40-12-8-27 36z" fill="#FFFFFF" />
        <circle cx="61" cy="38" r="6" fill="#FFFFFF" />
        <circle cx="153" cy="38" r="6" fill="#FFFFFF" />

        {/* Open white blazer & Cobalt-striped tie */}
        <path d="M85 80h46l8 46-31 4-31-4z" fill="#FFFFFF" />
        <path d="M103 80h10l3 34-8 7-8-7z" fill="#2563EB" />
        <path d="M102 89l11-4M101 99l13-5M100 109l14-5" stroke="#18181B" strokeWidth="2.2" />
        <path d="M96 80l6 22M120 80l-6 22" />

        {/* Head & hair */}
        <circle cx="108" cy="60" r="14" fill="#FFFFFF" />
        <path d="M94 58c0-11 10-17 20-14 6 2 9 7 7 13-5-4-14-5-27 1z" fill="#18181B" />
        <circle cx="105" cy="60" r="1.6" fill="#18181B" stroke="none" />
        <circle cx="113" cy="60" r="1.6" fill="#18181B" stroke="none" />
        <path d="M105 66c3 3 7 3 9 0" strokeWidth="2.4" />
      </g>
    </svg>
  );
}

function FadeTraderArt({
  className,
  label,
  muted = false,
}: {
  className: string;
  label?: string;
  muted?: boolean;
}) {
  const ariaProps = label
    ? { role: "img" as const, "aria-label": label }
    : { "aria-hidden": true as const };

  return (
    <svg
      viewBox="0 0 220 220"
      className={`${className} ${muted ? "grayscale opacity-80" : ""}`}
      fill="none"
      stroke="#18181B"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...ariaProps}
    >
      {/* Floating paper $ bills */}
      <g className="bill-float">
        <rect x="114" y="26" width="28" height="16" rx="2" transform="rotate(-24 114 26)" fill="#FFFFFF" />
        <circle cx="129" cy="27" r="4" fill="#2563EB" stroke="none" />
      </g>
      <g className="bill-float" style={DELAY_A}>
        <rect x="168" y="64" width="28" height="16" rx="2" transform="rotate(28 168 64)" fill="#FFFFFF" />
        <circle cx="177" cy="77" r="4" fill="#F43F5E" stroke="none" />
      </g>
      <g className="bill-float" style={DELAY_B}>
        <rect x="28" y="96" width="26" height="15" rx="2" transform="rotate(-18 28 96)" fill="#FFFFFF" />
        <circle cx="42" cy="99" r="3.8" fill="#F43F5E" stroke="none" />
      </g>

      {/* Sparkles */}
      <path className="spark-twinkle" d="M100 22l2.5 5 5 2.5-5 2.5-2.5 5-2.5-5-5-2.5 5-2.5z" fill="#18181B" stroke="none" />
      <path className="spark-twinkle" style={DELAY_B} d="M174 42l3 6 6 3-6 3-3 6-3-6-6-3 6-3z" fill="#FFFFFF" strokeWidth="2.2" />

      {/* Flipping Coral $ coin */}
      <g className="coin-toss">
        <circle cx="78" cy="40" r="13" fill="#F43F5E" />
        <path d="M78 33v14M74.5 36.5c0-1.8 7-1.8 7 0s-7 2.8-7 4.6 7 1.8 7 0" strokeWidth="2.2" />
        <path d="M62 56c3-7 8-11 13-13" strokeWidth="2" />
      </g>

      {/* Armchair */}
      <path d="M156 96c14 0 24 10 24 24v44H74v-44c0-8 6-14 14-14h16v28h46v-26c0-7 2-12 6-12z" fill="#FFFFFF" />
      <path d="M84 164l-6 26M168 164l6 26M142 164v22" />

      {/* Contrarian character leaning back */}
      <g className="lean-body">
        {/* Legs & shoes */}
        <path d="M98 134l-42 30 10 12 44-28z" fill="#18181B" />
        <path d="M114 140l-34 36 12 10 38-34z" fill="#18181B" />
        <path d="M56 164l-14-7c-4-2-7 3-3 7l11 10z" fill="#18181B" />
        <path d="M80 176l-15-4c-4-1-6 4-2 7l13 7z" fill="#18181B" />

        {/* Sweater with Cobalt stripe */}
        <path d="M106 86c16-4 34 2 44 18l8 26-44 6-14-34z" fill="#FFFFFF" />
        <path d="M103 98l48 8 3 11-49-8z" fill="#2563EB" stroke="none" />

        {/* Left arm flipping coin + Right hand holding Coral mug */}
        <path d="M104 94L76 80l-6 10 28 18z" fill="#FFFFFF" />
        <circle cx="69" cy="82" r="5.5" fill="#FFFFFF" />

        {/* Laptop on lap */}
        <path d="M74 102l34 2 8 28-34-2z" fill="#FFFFFF" />
        <circle cx="95" cy="117" r="3.5" fill="#FFFFFF" strokeWidth="2" />

        {/* Coral coffee mug + rising steam */}
        <path className="steam-curl" d="M126 98c-3-4 3-7 0-11" stroke="#52525B" strokeWidth="2.2" />
        <rect x="118" y="106" width="16" height="18" rx="3" fill="#F43F5E" />
        <path d="M134 111c5 0 5 8 0 8" strokeWidth="2.4" />

        {/* Head, hair & glasses */}
        <circle cx="136" cy="64" r="14" fill="#FFFFFF" />
        <path d="M122 61c1-11 12-17 22-13 6 3 8 9 6 15-6-5-16-6-28-2z" fill="#18181B" />
        <circle cx="130" cy="64" r="4.2" fill="#FFFFFF" strokeWidth="2" />
        <circle cx="140" cy="64" r="4.2" fill="#FFFFFF" strokeWidth="2" />
        <path d="M134 64h2" strokeWidth="2" />
        <path d="M132 72c3 2 6 2 8 0" strokeWidth="2" />
      </g>
    </svg>
  );
}

/**
 * Editorial ink illustrations (Notion / Humaaans style) with transparent backgrounds
 * so gridlines show straight through and surrounding objects animate independently.
 */
export function InkCharacter({ variant, className = "w-16 h-16", label }: InkCharacterProps) {
  switch (variant) {
    case "mascot":
      return <BackTraderArt className={className} label={label} compact />;
    case "cheer":
    case "flag":
      return <BackTraderArt className={className} label={label} />;
    case "fade":
    case "scribble":
    case "coin-hug":
    case "mug":
    case "bg-doodle":
      return <FadeTraderArt className={className} label={label} />;
    case "expired":
      return <FadeTraderArt className={className} label={label} muted />;
  }
}
