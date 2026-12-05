import assert from "node:assert/strict";
import { test } from "node:test";

import { betQuestion, marketVolumeLabel, UNRESOLVED_QUESTION } from "../src/lib/rowDetail.ts";
import { formatCents } from "../src/lib/tape.ts";

/** 2026-12-05T15:00:00Z. */
const NOW = Date.UTC(2026, 11, 5, 15, 0, 0);
const UTC = "UTC";

test("sports: totals prints the line verbatim after the title", () => {
  const question = betQuestion(
    {
      eventTitle: "Manchester United FC vs. Coventry City FC",
      marketTitle: "Over",
      sportsLine: "2.5",
      sportsMarketType: "totals",
    },
    NOW,
    UTC,
  );
  assert.equal(question, "Manchester United FC vs. Coventry City FC · Over (totals 2.5)");
});

test("sports: a spread keeps the team and the signed line, both verbatim", () => {
  const question = betQuestion(
    {
      eventTitle: "Manchester United FC vs. Coventry City FC",
      marketTitle: "Manchester United FC",
      sportsLine: "-1.5",
      sportsMarketType: "spreads",
    },
    NOW,
    UTC,
  );
  assert.equal(
    question,
    "Manchester United FC vs. Coventry City FC · Manchester United FC (spreads -1.5)",
  );
});

test("sports: a missing sportsLine renders the plain title, never an invented 2.5", () => {
  const question = betQuestion(
    {
      eventTitle: "Chelsea FC vs. Liverpool FC",
      marketTitle: "Over",
      sportsLine: null,
      sportsMarketType: "totals",
    },
    NOW,
    UTC,
  );
  assert.equal(question, "Chelsea FC vs. Liverpool FC · Over");
  assert.equal(question.includes("2.5"), false);
  assert.equal(question.includes("totals"), false);
});

test("strike: a bare threshold becomes a target through the BK-25 formatter", () => {
  const question = betQuestion(
    { eventTitle: "What price will Bitcoin hit in 2026?", marketTitle: "↓ 40,000" },
    NOW,
    UTC,
  );
  assert.equal(question, "What price will Bitcoin hit in 2026? · target $40,000");
});

test("window: a 5 minute market is rewritten into the viewer's zone and keeps its outcome", () => {
  const question = betQuestion(
    {
      eventTitle: "Bitcoin Up or Down - December 5, 9:20AM-9:25AM ET",
      marketTitle: "Down",
    },
    NOW,
    UTC,
  );
  assert.equal(question.includes("UTC"), true);
  assert.equal(question.includes("2:20"), true);
  assert.equal(question.includes("Down"), true);
  // The source zone is translated, never echoed at a reader in another zone.
  assert.equal(/\bET\b/.test(question), false);
});

test("window: the outcome is printed even when the event title also contains that word", () => {
  const question = betQuestion(
    {
      eventTitle: "Bitcoin Up or Down - December 5, 9:20AM-9:25AM ET",
      marketTitle: "Up",
    },
    NOW,
    UTC,
  );
  assert.equal(question.endsWith("· Up"), true);
});

test("fallback: no title at all says so in one line, and invents nothing", () => {
  assert.equal(betQuestion({ eventTitle: "", marketTitle: "" }, NOW, UTC), UNRESOLVED_QUESTION);
  assert.equal(betQuestion({ eventTitle: "  ", marketTitle: "" }, NOW, UTC), UNRESOLVED_QUESTION);
});

test("copy: no question uses an em dash", () => {
  const questions = [
    betQuestion({ eventTitle: "Chelsea FC vs. Liverpool FC", marketTitle: "Over", sportsLine: "2.5" }, NOW, UTC),
    betQuestion({ eventTitle: "What price will Bitcoin hit in 2026?", marketTitle: "↓ 40,000" }, NOW, UTC),
    betQuestion({ eventTitle: "Bitcoin Up or Down - December 5, 9:20AM-9:25AM ET", marketTitle: "Down" }, NOW, UTC),
  ];
  for (const question of questions) assert.equal(question.includes("\u2014"), false);
});

test("volume: pricing.volume is dollars and prints through the one money formatter", () => {
  assert.equal(marketVolumeLabel(39028), "$39,028.00");
  assert.equal(marketVolumeLabel(22_471_421), "$22.47M");
  assert.equal(marketVolumeLabel(null), null);
  assert.equal(marketVolumeLabel(0), null);
});

test("price: the row still speaks cents through formatCents", () => {
  assert.equal(formatCents(211_000), "21c");
  assert.equal(formatCents(990_000), "99c");
});
