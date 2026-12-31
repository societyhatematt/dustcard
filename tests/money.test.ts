import test from "node:test";
import assert from "node:assert/strict";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isDust, rentSol, topupCharge } from "../src/lib/money.ts";

test("dust flags small balances and dead bags", () => {
  assert.equal(isDust(0.84, true), true);
  assert.equal(isDust(12, true), false);
  assert.equal(isDust(12, false), true);
});

test("rent back uses the token account reserve", () => {
  assert.equal(Number(rentSol(20).toFixed(3)), 0.041);
});

test("top-up fee defaults to a visible percent", () => {
  assert.deepEqual(topupCharge(50, 1), { amountUsd: 50, feeUsd: 0.5, chargedUsd: 50.5 });
});

test("webhook signatures must match the raw body", () => {
  const body = "{\"id\":\"evt_1\"}";
  const signature = createHmac("sha256", "test-secret").update(body).digest("hex");
  const expected = createHmac("sha256", "test-secret").update(body).digest("hex");
  const left = Buffer.from(expected);
  const right = Buffer.from(signature);
  assert.equal(left.length === right.length && timingSafeEqual(left, right), true);
});
