import { test } from "node:test";
import assert from "node:assert/strict";
import { cardUrl, copyText, shareUrl, type ClipboardPort } from "../src/lib/share.ts";

test("shareUrl builds an absolute /b/ link", () => {
  assert.equal(shareUrl("https://back.it", "POLY-701502"), "https://back.it/b/POLY-701502");
});

test("shareUrl never doubles the slash", () => {
  assert.equal(shareUrl("https://back.it/", "POLY-701502"), "https://back.it/b/POLY-701502");
  assert.equal(shareUrl("https://back.it///", "POLY-701502"), "https://back.it/b/POLY-701502");
  assert.equal(shareUrl("  https://back.it/  ", "POLY-701502"), "https://back.it/b/POLY-701502");
  assert.equal(shareUrl("https://back.it", "POLY-701502").includes("//b/"), false);
});

test("shareUrl keeps an origin that already carries a path intact", () => {
  assert.equal(shareUrl("https://back.it/preview/", "M1"), "https://back.it/preview/b/M1");
});

test("shareUrl encodes the market id so it cannot add a path segment", () => {
  assert.equal(shareUrl("https://back.it", "A/B"), "https://back.it/b/A%2FB");
  assert.equal(shareUrl("https://back.it", " POLY 1 "), "https://back.it/b/POLY%201");
});

test("shareUrl degrades to a root-relative link without an origin", () => {
  assert.equal(shareUrl("", "POLY-701502"), "/b/POLY-701502");
});

test("cardUrl points at the merged OG route", () => {
  assert.equal(cardUrl("https://back.it", "POLY-701502"), "https://back.it/api/og/predict/POLY-701502");
  assert.equal(cardUrl("https://back.it/", "POLY-701502"), "https://back.it/api/og/predict/POLY-701502");
  assert.equal(cardUrl("https://back.it", "POLY-701502").includes("//api"), false);
});

test("copyText uses the clipboard when it works", async () => {
  const written: string[] = [];
  const port: ClipboardPort = {
    writeText: async (text) => {
      written.push(text);
    },
    execCopy: () => {
      throw new Error("the fallback must not run when the clipboard worked");
    },
  };

  assert.equal(await copyText("https://back.it/b/M1", port), "copied");
  assert.deepEqual(written, ["https://back.it/b/M1"]);
});

test("copyText falls back to execCommand when the clipboard rejects", async () => {
  const copied: string[] = [];
  const port: ClipboardPort = {
    writeText: async () => {
      throw new Error("NotAllowedError");
    },
    execCopy: (text) => {
      copied.push(text);
      return true;
    },
  };

  assert.equal(await copyText("https://back.it/b/M1", port), "copied");
  assert.deepEqual(copied, ["https://back.it/b/M1"]);
});

test("copyText reports manual when neither port is available", async () => {
  assert.equal(await copyText("https://back.it/b/M1", {}), "manual");
});

test("copyText reports manual when execCommand says no", async () => {
  assert.equal(await copyText("https://back.it/b/M1", { execCopy: () => false }), "manual");
});

test("copyText reports manual when execCommand throws", async () => {
  assert.equal(
    await copyText("https://back.it/b/M1", {
      execCopy: () => {
        throw new Error("deprecated in this frame");
      },
    }),
    "manual",
  );
});

test("copyText reports manual when the clipboard rejects and execCommand refuses", async () => {
  assert.equal(
    await copyText("https://back.it/b/M1", {
      writeText: async () => {
        throw new Error("denied");
      },
      execCopy: () => false,
    }),
    "manual",
  );
});
