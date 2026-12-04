import { test } from "node:test";
import assert from "node:assert/strict";

import {
  buildOrderPayload,
  oppositeSidePriceMicro,
  parseMirrorRequest,
  resolveIsYes,
  tradeSideFor,
} from "../src/lib/mirror.ts";

const ACCOUNT = "2cSGx9YmigEyNvdwvX65cw4VvzUoMSAq2znL1t2ngsiJ";
const MARKET = "POLY-701502";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

/** A back of a YES row: the reference body every rejection case mutates. */
const base = {
  marketId: MARKET,
  side: "yes",
  variant: "back",
  isYes: true,
  amountUsd: 5,
  account: ACCOUNT,
} as const;

function messageFor(body: unknown): string {
  const parsed = parseMirrorRequest(body);
  if (parsed.ok) assert.fail(`expected rejection for ${JSON.stringify(body)}`);
  return parsed.message;
}

function parseAccepted(body: unknown) {
  const parsed = parseMirrorRequest(body);
  if (!parsed.ok) assert.fail(parsed.message);
  return parsed.value;
}

// --- the four side mappings, named as the ticket names them -------------------------------

test("side mapping: back of a YES row buys YES (isYes true)", () => {
  assert.equal(resolveIsYes("yes", "back"), true);
  assert.equal(tradeSideFor("yes", "back"), "yes");
  const payload = buildOrderPayload(parseAccepted(base));
  assert.equal(payload.isYes, true);
});

test("side mapping: back of a NO row buys NO (isYes false)", () => {
  assert.equal(resolveIsYes("no", "back"), false);
  assert.equal(tradeSideFor("no", "back"), "no");
  const payload = buildOrderPayload(parseAccepted({ ...base, side: "no", isYes: false }));
  assert.equal(payload.isYes, false);
  assert.equal(payload.isBuy, true);
});

test("side mapping: fade of a YES row buys NO (isYes false)", () => {
  assert.equal(resolveIsYes("yes", "fade"), false);
  assert.equal(tradeSideFor("yes", "fade"), "no");
  const payload = buildOrderPayload(parseAccepted({ ...base, side: "yes", variant: "fade", isYes: false }));
  assert.equal(payload.isYes, false);
  assert.equal(payload.isBuy, true);
});

test("side mapping: fade of a NO row buys YES (isYes true)", () => {
  assert.equal(resolveIsYes("no", "fade"), true);
  assert.equal(tradeSideFor("no", "fade"), "yes");
  const payload = buildOrderPayload(parseAccepted({ ...base, side: "no", variant: "fade", isYes: true }));
  assert.equal(payload.isYes, true);
  assert.equal(payload.isBuy, true);
});

// --- the order payload ----------------------------------------------------------------

test("payload: a fade of a YES row is the exact fade order body (5 dollars, USDC)", () => {
  assert.deepEqual(buildOrderPayload(parseAccepted({ ...base, variant: "fade", isYes: false })), {
    ownerPubkey: ACCOUNT,
    marketId: MARKET,
    isYes: false,
    isBuy: true,
    depositAmount: "5000000",
    depositMint: USDC,
  });
});

test("payload: 25 dollars becomes 25000000 micro-USD", () => {
  assert.equal(buildOrderPayload(parseAccepted({ ...base, amountUsd: 25 })).depositAmount, "25000000");
});

test("payload: the boundaries $5 and $250 are accepted", () => {
  assert.equal(buildOrderPayload(parseAccepted({ ...base, amountUsd: 5 })).depositAmount, "5000000");
  assert.equal(buildOrderPayload(parseAccepted({ ...base, amountUsd: 250 })).depositAmount, "250000000");
});

// --- the re-validation that makes a mismatch a 400 --------------------------------------

test("reject: fade of a YES row that claims isYes:true — side and isYes disagree", () => {
  const message = messageFor({ ...base, variant: "fade", isYes: true });
  assert.match(message, /fade of a YES row buys NO/);
  assert.match(message, /isYes must be false, not true/);
  assert.match(message, /disagree/);
});

test("reject: back of a NO row that claims isYes:true — side and isYes disagree", () => {
  const message = messageFor({ ...base, side: "no", variant: "back", isYes: true });
  assert.match(message, /back of a NO row buys NO/);
  assert.match(message, /disagree/);
});

test("reject: back of a YES row that claims isYes:false — side and isYes disagree", () => {
  assert.match(messageFor({ ...base, isYes: false }), /disagree/);
});

// --- the price the fade sheet shows ------------------------------------------------------

test("fade price: the opposite side of an 86c row is 14c, not the row's own 86c", () => {
  assert.equal(oppositeSidePriceMicro(860_000), 140_000);
  assert.equal(oppositeSidePriceMicro(320_000), 680_000);
  assert.notEqual(oppositeSidePriceMicro(860_000), 860_000);
});

test("fade price: clamped to 0c–100c so a crossed quote cannot render nonsense", () => {
  assert.equal(oppositeSidePriceMicro(1_200_000), 0);
  assert.equal(oppositeSidePriceMicro(-50_000), 1_000_000);
});

// --- validation of everything else ------------------------------------------------------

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

test("reject: variant=bogus", () => {
  assert.match(messageFor({ ...base, variant: "double" }), /variant must be "back" or "fade"/);
});

test("reject: isYes that is not a boolean", () => {
  assert.match(messageFor({ ...base, isYes: "true" }), /isYes must be a boolean/);
});

test("reject: isYes missing entirely", () => {
  assert.match(
    messageFor({ marketId: MARKET, side: "yes", variant: "back", amountUsd: 5, account: ACCOUNT }),
    /isYes must be a boolean/,
  );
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
