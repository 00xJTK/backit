import { test } from "node:test";
import assert from "node:assert/strict";

import { buildOrderPayload, parseMirrorRequest } from "../src/lib/mirror.ts";

const ACCOUNT = "2cSGx9YmigEyNvdwvX65cw4VvzUoMSAq2znL1t2ngsiJ";
const MARKET = "POLY-701502";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const base = { marketId: MARKET, side: "yes", amountUsd: 5, account: ACCOUNT } as const;

function messageFor(body: unknown): string {
  const parsed = parseMirrorRequest(body);
  if (parsed.ok) assert.fail(`expected rejection for ${JSON.stringify(body)}`);
  return parsed.message;
}

test("payload: side yes maps to isYes true, buy, USDC, 5 dollars as micro string", () => {
  assert.deepEqual(buildOrderPayload(parseAccepted(base)), {
    ownerPubkey: ACCOUNT,
    marketId: MARKET,
    isYes: true,
    isBuy: true,
    depositAmount: "5000000",
    depositMint: USDC,
  });
});

test("payload: side no maps to isYes false — mirroring a NO back buys NO", () => {
  const payload = buildOrderPayload(parseAccepted({ ...base, side: "no" }));
  assert.equal(payload.isYes, false);
  assert.equal(payload.isBuy, true);
});

test("payload: 25 dollars becomes 25000000 micro-USD", () => {
  assert.equal(buildOrderPayload(parseAccepted({ ...base, amountUsd: 25 })).depositAmount, "25000000");
});

test("payload: the boundaries $5 and $250 are accepted", () => {
  assert.equal(buildOrderPayload(parseAccepted({ ...base, amountUsd: 5 })).depositAmount, "5000000");
  assert.equal(buildOrderPayload(parseAccepted({ ...base, amountUsd: 250 })).depositAmount, "250000000");
});

test("reject: body is not an object", () => {
  assert.match(messageFor(null), /JSON object/);
  assert.match(messageFor([]), /JSON object/);
  assert.match(messageFor("marketId=POLY-1"), /JSON object/);
});

test("reject: unknown field", () => {
  assert.match(messageFor({ ...base, depositMint: USDC }), /Unexpected field "depositMint"/);
});

test("reject: side=bogus", () => {
  assert.match(messageFor({ ...base, side: "bogus" }), /side must be "yes" or "no"/);
});

test("reject: amount below $5", () => {
  assert.match(messageFor({ ...base, amountUsd: 4 }), /between \$5 and \$250/);
});

test("reject: amount above $250", () => {
  assert.match(messageFor({ ...base, amountUsd: 999 }), /between \$5 and \$250/);
});

test("reject: amount that is not a finite number", () => {
  assert.match(messageFor({ ...base, amountUsd: "5" }), /must be a number/);
  assert.match(messageFor({ ...base, amountUsd: Number.NaN }), /must be a number/);
});

test("reject: account=notanaddress", () => {
  assert.match(messageFor({ ...base, account: "notanaddress" }), /valid Solana wallet address/);
});

test("reject: empty marketId", () => {
  assert.match(messageFor({ ...base, marketId: "   " }), /marketId must be a non-empty string/);
});

function parseAccepted(body: unknown) {
  const parsed = parseMirrorRequest(body);
  if (!parsed.ok) assert.fail(parsed.message);
  return parsed.value;
}
