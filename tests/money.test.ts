import test from "node:test";
import assert from "node:assert/strict";
import { affordableTopup, firstCardTotal, isDust, jarPlan, jarReadyToLoad, laterTopupTotal, rentSol, topupCharge } from "../src/lib/money.ts";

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

test("first card debit includes issue, top-up, and partner fee", () => {
  const plan = jarPlan({ jarUsd: 0, hasCard: false, feePercent: 1 });
  assert.equal(plan.kind, "first-card");
  assert.equal(plan.issueUsd, 20.1);
  assert.equal(plan.topupUsd, 10);
  assert.equal(plan.feeUsd, 0.1);
  assert.equal(plan.targetUsd, 30.2);
  assert.equal(jarReadyToLoad(30.19, plan.targetUsd, plan.targetUsd), false);
  assert.equal(jarReadyToLoad(30.2, plan.targetUsd, plan.targetUsd), true);
});

test("later top-up debit is the minimum plus the partner fee", () => {
  assert.deepEqual(laterTopupTotal(1), { topupUsd: 9, feeUsd: 0.09, totalUsd: 9.09 });
  const plan = jarPlan({ jarUsd: 2.2, hasCard: true, feePercent: 1 });
  assert.equal(plan.kind, "topup");
  assert.equal(plan.targetUsd, 9.09);
  assert.equal(affordableTopup(9.08, 1, 9), null);
  assert.deepEqual(affordableTopup(9.09, 1, 9), { amountUsd: 9, feeUsd: 0.09, chargedUsd: 9.09 });
  const larger = affordableTopup(20, 1, 9);
  assert.ok(larger);
  assert.ok(larger.chargedUsd <= 20);
  assert.ok(larger.amountUsd >= 9);
});
