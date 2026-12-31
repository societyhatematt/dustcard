import test from "node:test";
import assert from "node:assert/strict";
import { demoQuote, jupiterQuoteFailed } from "../src/lib/quote.ts";

test("demo dead bag is skipped and a priced token quotes", () => {
  const dead = demoQuote({
    mint: "DEAD11111111111111111111111111111111111111",
    usd: 0,
    slippageBps: 50,
  });
  assert.equal(dead.ok, false);
  assert.match(dead.reason ?? "", /No Jupiter route/);

  const live = demoQuote({ mint: "GME111111111111111111111111111111111111111", usd: 0.84, slippageBps: 50 });
  assert.equal(live.ok, true);
  assert.equal(live.outAmount, "840000");
  assert.equal(live.minOutAmount, "835800");
});

test("jupiter quote handling rejects a missing route", () => {
  assert.equal(jupiterQuoteFailed(true, "1008"), null);
  assert.equal(jupiterQuoteFailed(false, undefined, "No route"), "No route");
  assert.equal(jupiterQuoteFailed(true, undefined), "No Jupiter route for this token.");
});
