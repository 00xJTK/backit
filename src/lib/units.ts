const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

/**
 * Base58 decode without a dependency. The API routes must build before anything else
 * in this repo exists, so the one thing they need from a Solana library is written here.
 */
export function isSolanaAddress(value: string): boolean {
  if (value.length < 32 || value.length > 44) return false;
  let zeros = 0;
  while (zeros < value.length && value[zeros] === "1") zeros++;
  const bytes: number[] = [];
  for (const char of value) {
    let carry = ALPHABET.indexOf(char);
    if (carry < 0) return false;
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i]! * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  return zeros + bytes.length === 32;
}

export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const MIN_USD = 5;
export const MAX_USD = 250;

/** Jupiter speaks 6-decimal strings: "5000000" is $5.00. */
export function usdToMicro(usd: number): string {
  return String(Math.round(usd * 1_000_000));
}

export function parseUsd(raw: string | null): number | null {
  if (raw === null || raw.trim() === "") return null;
  const usd = Number(raw);
  if (!Number.isFinite(usd)) return null;
  if (usd < MIN_USD || usd > MAX_USD) return null;
  return usd;
}

/** Prices arrive as 4-decimal cents: 853000 is 85.3c, so the card says 85c. */
export function priceCents(microUsd: number): number {
  return Math.round(microUsd / 10_000);
}

export function usdFromMicro(micro: string | number): number {
  return Number(micro) / 1_000_000;
}
