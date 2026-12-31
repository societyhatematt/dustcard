import test from "node:test";
import assert from "node:assert/strict";
import { firstCardTotal, isDust, jarReadyToLoad, rentSol, topupCharge } from "../src/lib/money.ts";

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

test("first card total adds issue price, top-up, and load fee", () => {
  assert.deepEqual(firstCardTotal(10, 1), {
    issueUsd: 20.1,
    topupUsd: 10,
    feeUsd: 0.1,
    totalUsd: 30.2,
  });
});

test("jar loads only when it clears the threshold and the card minimum", () => {
  assert.equal(jarReadyToLoad(9.99, 10, 10), false);
  assert.equal(jarReadyToLoad(10, 10, 10), true);
  assert.equal(jarReadyToLoad(9.5, 10, 9), false);
  assert.equal(jarReadyToLoad(10, 10, 9), true);
});
