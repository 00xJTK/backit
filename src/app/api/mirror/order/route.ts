import { buildOrderPayload, parseMirrorRequest } from "@/lib/mirror";

/**
 * POST /api/mirror/order — builds one Jupiter prediction order for one wallet.
 *
 * The API key lives only here, in the server runtime. The browser sends { marketId, side,
 * amountUsd, account } and receives a base64 transaction it cannot alter without a signature.
 */

const ORDERS_URL = "https://api.jup.ag/prediction/v1/orders";
const TIMEOUT_MS = 10_000;

interface JupiterOrderBody {
  transaction?: unknown;
  orderPubkey?: unknown;
  contracts?: unknown;
  order?: { orderPubkey?: unknown; contracts?: unknown };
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
    return fail("Body must be JSON: { marketId, side, amountUsd, account }.");
  }

  const parsed = parseMirrorRequest(body);
  if (!parsed.ok) return fail(parsed.message);

  const apiKey = process.env.JUPITER_API_KEY;
  if (!apiKey) return fail("Mirror is not configured on this server.", 503);

  const payload = buildOrderPayload(parsed.value);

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
    const upstream = asString(result?.message) ?? `Jupiter could not build that order (${response.status}).`;
    // A 4xx from Jupiter is about this wallet or market (no USDC, market closed): the caller can act on it.
    return fail(upstream, response.status >= 400 && response.status < 500 ? 400 : 502);
  }

  const transaction = asString(result?.transaction);
  if (!transaction) return fail("Jupiter returned no transaction. Nothing was signed.", 502);

  return Response.json(
    {
      transaction,
      orderPubkey: asString(result?.order?.orderPubkey) ?? asString(result?.orderPubkey),
      contracts: asString(result?.order?.contracts) ?? asString(result?.contracts) ?? "0",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(): Promise<Response> {
  return Response.json(
    { message: "Method not allowed. POST { marketId, side, amountUsd, account }." },
    { status: 405, headers: { Allow: "POST", "Cache-Control": "no-store" } },
  );
}
