import { actionError, json, optionsResponse } from "@/lib/cors";
import { buildPredictionOrder, fetchMarket, JupiterError, tradingStatus } from "@/lib/jupiter";
import { isSolanaAddress, parseUsd, priceCents, USDC_MINT, usdToMicro, MAX_USD, MIN_USD } from "@/lib/units";
import { isThrottled, THROTTLED_MESSAGE } from "@/lib/jupiter-error";

function baseUrl(req: Request): string {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const proto = req.headers.get("x-forwarded-proto") ?? "https";
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  return `${proto}://${host}`;
}

export async function OPTIONS(): Promise<Response> {
  return optionsResponse();
}

export async function GET(req: Request, ctx: { params: Promise<{ marketId: string }> }) {
  const { marketId } = await ctx.params;
  try {
    const status = await tradingStatus();
    if (!status.trading_active) {
      return actionError("Prediction trading is paused upstream. Try again shortly.", 503);
    }
    const market = await fetchMarket(marketId);
    if (market.status !== "open") {
      return actionError(`This market is ${market.status}. Pick an open market in back.it.`, 400);
    }
    const yes = priceCents(market.pricing.buyYesPriceUsd);
    const no = priceCents(market.pricing.buyNoPriceUsd);
    const base = baseUrl(req);

    return json({
      type: "action",
      icon: `${base}/api/og/predict/${encodeURIComponent(marketId)}`,
      title: market.title,
      description: `Live odds: YES ${yes}c | NO ${no}c. One signature, USDC settlement on Solana.`,
      label: "Back It",
      links: {
        actions: [
          { label: "Buy YES ($5)", href: `/api/actions/predict/${marketId}?side=yes&amount=5` },
          { label: "Buy YES ($25)", href: `/api/actions/predict/${marketId}?side=yes&amount=25` },
          { label: "Buy NO ($5)", href: `/api/actions/predict/${marketId}?side=no&amount=5` },
          { label: "Buy NO ($25)", href: `/api/actions/predict/${marketId}?side=no&amount=25` },
          {
            label: "Custom amount",
            href: `/api/actions/predict/${marketId}?side=yes&amount={amount}`,
            parameters: [{ name: "amount", label: `USDC amount ($${MIN_USD}–$${MAX_USD})`, required: true }],
          },
        ],
      },
    });
  } catch (error) {
    // BK-37: a busy upstream is not a bad market, and it must still answer with a body.
    if (error instanceof JupiterError && isThrottled(error.status, error.message)) {
      return actionError(THROTTLED_MESSAGE, 400);
    }
    if (error instanceof JupiterError) return actionError(error.message, 400);
    return actionError("Could not load this market. Try again.", 500);
  }
}

export async function POST(req: Request, ctx: { params: Promise<{ marketId: string }> }) {
  const { marketId } = await ctx.params;
  const url = new URL(req.url);
  const side = (url.searchParams.get("side") ?? "yes").toLowerCase();
  const amount = parseUsd(url.searchParams.get("amount"));

  if (side !== "yes" && side !== "no") return actionError('Side must be "yes" or "no".');
  if (amount === null) return actionError(`Amount must be between $${MIN_USD} and $${MAX_USD} USDC.`);

  let account: string | undefined;
  try {
    const body = (await req.json()) as { account?: string };
    account = body.account;
  } catch {
    return actionError("Wallet did not send an account.");
  }
  if (!account || !isSolanaAddress(account)) return actionError("That wallet address is not a valid Solana address.");

  try {
    const market = await fetchMarket(marketId);
    if (market.status !== "open") return actionError(`This market is ${market.status}.`, 400);

    const order = await buildPredictionOrder({
      ownerPubkey: account,
      marketId,
      isYes: side === "yes",
      isBuy: true,
      depositAmount: usdToMicro(amount),
      depositMint: USDC_MINT,
    });

    if (!order.transaction) {
      return actionError(
        order.message ?? "Jupiter could not build this order. Check the wallet holds USDC on Solana and try again.",
      );
    }

    return json({
      type: "transaction",
      transaction: order.transaction,
      message: `Backing $${amount} ${side.toUpperCase()} on "${market.title}". Track and claim at ${baseUrl(req)}/positions`,
    });
  } catch (error) {
    if (error instanceof JupiterError && isThrottled(error.status, error.message)) {
      return actionError(THROTTLED_MESSAGE, 400);
    }
    if (error instanceof JupiterError) return actionError(error.message, 400);
    return actionError("Could not build this order. Try again.", 500);
  }
}
