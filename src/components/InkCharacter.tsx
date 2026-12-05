"use client";

import Image from "next/image";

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

/**
 * Editorial ink illustrations (Notion / Humaaans style) rendered with mix-blend-multiply
 * so the warm #FAF9F6 paper blends into the ruled notebook canvas and highlighter sweeps.
 */
export function InkCharacter({ variant, className = "w-14 h-14", label }: InkCharacterProps) {
  const alt = label ?? "";
  const ariaHidden = label ? undefined : true;

  switch (variant) {
    case "mascot":
      return (
        <div className={`relative overflow-hidden rounded-lg ${className}`} aria-hidden={ariaHidden}>
          <Image
            src="/art/back-trader.jpg"
            alt={alt}
            width={160}
            height={160}
            unoptimized
            className="w-full h-full object-cover scale-125 mix-blend-multiply coin-toss"
          />
        </div>
      );

    case "cheer":
    case "flag":
      return (
        <div className={`relative ${className}`} aria-hidden={ariaHidden}>
          <Image
            src="/art/back-trader.jpg"
            alt={alt}
            width={240}
            height={240}
            unoptimized
            className="w-full h-full object-contain mix-blend-multiply leap-body"
          />
        </div>
      );

    case "fade":
      return (
        <div className={`relative ${className}`} aria-hidden={ariaHidden}>
          <Image
            src="/art/fade-trader.jpg"
            alt={alt}
            width={240}
            height={240}
            unoptimized
            className="w-full h-full object-contain mix-blend-multiply lean-body"
          />
        </div>
      );

    case "scribble":
      return (
        <div className={`relative ${className}`} aria-hidden={ariaHidden}>
          <Image
            src="/art/fade-trader.jpg"
            alt={alt}
            width={200}
            height={200}
            unoptimized
            className="w-full h-full object-contain mix-blend-multiply coin-toss"
          />
        </div>
      );

    case "expired":
      return (
        <div className={`relative ${className}`} aria-hidden={ariaHidden}>
          <Image
            src="/art/fade-trader.jpg"
            alt={alt}
            width={220}
            height={220}
            unoptimized
            className="w-full h-full object-contain mix-blend-multiply grayscale opacity-80"
          />
        </div>
      );

    case "coin-hug":
    case "mug":
    case "bg-doodle":
      return (
        <div className={`relative ${className}`} aria-hidden={ariaHidden}>
          <Image
            src="/art/fade-trader.jpg"
            alt={alt}
            width={240}
            height={240}
            unoptimized
            className="w-full h-full object-contain mix-blend-multiply ambient-float"
          />
        </div>
      );
  }
}
