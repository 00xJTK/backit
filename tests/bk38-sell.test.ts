import { test } from "node:test";
import assert from "node:assert/strict";

import { buildSellPayload, parseSellRequest } from "../src/lib/sell.ts";

const OWNER = "2cSGx9YmigEyNvdwvX65cw4VvzUoMSAq2znL1t2ngsiJ";
const POSITION = "57UTffBXaKkXkDLsdzyTHz5CjrVL1PSr1NhikCYu2cy";
const MARKET = "POLY-7311858";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

/** A sell of a held YES position: the reference body every rejection case mutates. */
const base = {
  ownerPubkey: OWNER,
  marketId: MARKET,
  positionPubkey: POSITION,
  side: "yes",
} as const;

function messageFor(body: unknown): string {
  const parsed = parseSellRequest(body);
  if (parsed.ok) assert.fail(`expected rejection for ${JSON.stringify(body)}`);
  return parsed.message;
}

function parseAccepted(body: unknown) {
  const parsed = parseSellRequest(body);
  if (!parsed.ok) assert.fail(parsed.message);
  return parsed.value;
}

// --- the upstream payload, exactly as measured ------------------------------------------

test("payload: a YES sell is the exact upstream sell body", () => {
  assert.deepEqual(buildSellPayload(parseAccepted(base)), {
    ownerPubkey: OWNER,
    marketId: MARKET,
    positionPubkey: POSITION,
    isYes: true,
    isBuy: false,
    depositMint: USDC,
    depositAmount: "1",
  });
});

test("payload: side \"no\" sells the NO side (isYes false), still isBuy false", () => {
  const payload = buildSellPayload(parseAccepted({ ...base, side: "no" }));
  assert.equal(payload.isYes, false);
  assert.equal(payload.isBuy, false);
  assert.equal(payload.positionPubkey, POSITION);
});

test("payload: no `contracts` field — omitting it is what sells the whole position", () => {
  const payload: Record<string, unknown> = { ...buildSellPayload(parseAccepted(base)) };
  assert.equal("contracts" in payload, false);
  assert.deepEqual(Object.keys(payload).sort(), [
    "depositAmount",
    "depositMint",
    "isBuy",
    "isYes",
    "marketId",
    "ownerPubkey",
    "positionPubkey",
  ]);
});

test("payload: the position account is passed through untouched (it selects what is sold)", () => {
  const payload = buildSellPayload(parseAccepted(base));
  assert.equal(payload.positionPubkey, POSITION);
  assert.notEqual(payload.positionPubkey, payload.ownerPubkey);
});

// --- the request parser -----------------------------------------------------------------

test("parse: a complete body is accepted and marketId is trimmed", () => {
  assert.deepEqual(parseAccepted({ ...base, marketId: `  ${MARKET}  ` }), {
    ownerPubkey: OWNER,
    marketId: MARKET,
    positionPubkey: POSITION,
    side: "yes",
  });
});

test("reject: body is not an object", () => {
  assert.match(messageFor(null), /JSON object/);
  assert.match(messageFor([]), /JSON object/);
  assert.match(messageFor("marketId=POLY-1"), /JSON object/);
});

test("reject: unknown field", () => {
  assert.match(messageFor({ ...base, depositAmount: "5000000" }), /Unexpected field "depositAmount"/);
  assert.match(messageFor({ ...base, contracts: "50" }), /Unexpected field "contracts"/);
  // Part sells are out of scope; a body asking for one must not be silently made a full sell,
  // so the refusal names the four fields it does accept.
  assert.match(messageFor({ ...base, contracts: "50" }), /ownerPubkey, marketId, positionPubkey, side/);
});

test("reject: ownerPubkey that is not a Solana address", () => {
  assert.match(messageFor({ ...base, ownerPubkey: "notanaddress" }), /ownerPubkey must be the Solana wallet/);
  assert.match(messageFor({ ...base, ownerPubkey: undefined }), /ownerPubkey must be the Solana wallet/);
});

test("reject: positionPubkey that is not a Solana address", () => {
  assert.match(
    messageFor({ ...base, positionPubkey: "POLY-7311858" }),
    /positionPubkey must be the Solana address/,
  );
});

test("reject: empty marketId", () => {
  assert.match(messageFor({ ...base, marketId: "   " }), /marketId must be a non-empty string/);
});

test("reject: marketId longer than 200 characters", () => {
  assert.match(messageFor({ ...base, marketId: `POLY-${"1".repeat(200)}` }), /at most 200 characters/);
});

test("reject: side=bogus", () => {
  assert.match(messageFor({ ...base, side: "YES" }), /side must be "yes" or "no"/);
});

test("reject: side missing entirely", () => {
  assert.match(
    messageFor({ ownerPubkey: OWNER, marketId: MARKET, positionPubkey: POSITION }),
    /side must be "yes" or "no"/,
  );
});
