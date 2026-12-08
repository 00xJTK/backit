import { buildSellPayload, parseSellRequest } from "@/lib/sell";
import { isThrottled, THROTTLED_MESSAGE } from "@/lib/jupiter-error";

/**
 * POST /api/mirror/sell — builds one Jupiter prediction order that closes a held position.
 *
 * The API key lives only here, in the server runtime. The browser sends
 * { ownerPubkey, marketId, positionPubkey, side } and receives a base64 transaction it
 * cannot alter without a signature.
 *
 * Buys and sells are the same upstream endpoint: `isBuy: false` plus `positionPubkey` is
 * what turns the order into a sell of that position, and omitting `contracts` sells all of
 * it. Part sells are measured and available upstream, and are deliberately not offered here.
 */

const ORDERS_URL = "https://api.jup.ag/prediction/v1/orders";
const TIMEOUT_MS = 10_000;

interface JupiterOrderBody {
  transaction?: unknown;
  message?: unknown;
}

function fail(message: string, status = 400): Response {
  return Response.json({ message }, { status, headers: { "Cache-Control": "no-store" } });
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail("Body must be JSON: { ownerPubkey, marketId, positionPubkey, side }.");
  }

  const parsed = parseSellRequest(body);
  if (!parsed.ok) return fail(parsed.message);

  const apiKey = process.env.JUPITER_API_KEY;
  if (!apiKey) return fail("Mirror is not configured on this server.", 503);

  const payload = buildSellPayload(parsed.value);

  let response: Response;
  try {
    response = await fetch(ORDERS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": apiKey },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return fail("Jupiter did not answer in time. Nothing was signed — try again.", 502);
  }

  const text = await response.text();
  let result: JupiterOrderBody | null = null;
  try {
    result = text ? (JSON.parse(text) as JupiterOrderBody) : null;
  } catch {
    result = null;
  }

  if (!response.ok) {
    const upstream = asString(result?.message);
    // BK-37: a throttled gateway answers 400 with a rate-limit body. That is not the caller's
    // fault and not this app's own rate limit, so it must read as busy, never as a bad request.
    if (isThrottled(response.status, upstream)) return fail(THROTTLED_MESSAGE, 503);
    const message = upstream ?? `Jupiter could not build that sell order (${response.status}).`;
    // A 4xx from Jupiter is about this wallet or position (not the owner, already closed): the
    // caller can act on it, so pass the sentence through as a 400 rather than a server fault.
    return fail(message, response.status >= 400 && response.status < 500 ? 400 : 502);
  }

  const transaction = asString(result?.transaction);
  if (!transaction) return fail("Jupiter returned no transaction. Nothing was signed.", 502);

  return Response.json({ transaction }, { headers: { "Cache-Control": "no-store" } });
}

export async function GET(): Promise<Response> {
  return Response.json(
    { message: "Method not allowed. POST { ownerPubkey, marketId, positionPubkey, side }." },
    { status: 405, headers: { Allow: "POST", "Cache-Control": "no-store" } },
  );
}
