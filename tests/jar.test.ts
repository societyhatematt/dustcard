import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "../src/lib/db.ts";
import { claimJar, creditJar, ensureUser, fundCardFromJar, getCard, restoreJar } from "../src/lib/store.ts";
import { firstCardTotal, laterTopupTotal } from "../src/lib/money.ts";

test("jar credit and claim are atomic, and a second claim gets nothing", async () => {
  const wallet = `JarClaim${Date.now()}111111111111111111111111`;
  await ensureUser(wallet, false);
  assert.equal(await creditJar(wallet, 6), 6);
  assert.equal(await creditJar(wallet, 4.5), 10.5);

  const [first, second] = await Promise.all([claimJar(wallet, 10), claimJar(wallet, 10)]);
  const claimed = [first, second].filter((value) => value !== null);
  assert.equal(claimed.length, 1);
  assert.equal(claimed[0], 10.5);

  const rows = await sql<{ jar_usd: string }>("select jar_usd from users where wallet = $1", [wallet]);
  assert.equal(Number(rows[0]?.jar_usd), 0);

  await restoreJar(wallet, 10.5);
  const restored = await sql<{ jar_usd: string }>("select jar_usd from users where wallet = $1", [wallet]);
  assert.equal(Number(restored[0]?.jar_usd), 10.5);
  assert.equal(await claimJar(wallet, 11), null);
});

test("first card debit takes issue, top-up, and fee together, and leaves the remainder", async () => {
  const wallet = `JarFund${Date.now()}111111111111111111111111`;
  await ensureUser(wallet, false);
  await sql("update users set email = $2, phone = $3, auto_sweep = false where wallet = $1", [
    wallet,
    "judge@dustcard.demo",
    "+14155550123",
  ]);

  const first = firstCardTotal(10, 1);
  assert.equal(first.totalUsd, 30.2);
  await creditJar(wallet, 14.2);
  assert.equal(await fundCardFromJar(wallet, false), null);
  assert.equal(await getCard(wallet), null);
  const held = await sql<{ jar_usd: string }>("select jar_usd from users where wallet = $1", [wallet]);
  assert.equal(Number(held[0]?.jar_usd), 14.2);

  await creditJar(wallet, 18.2);
  const loaded = await fundCardFromJar(wallet, false);
  assert.ok(loaded);
  assert.equal(loaded.issueUsd, 20.1);
  assert.equal(loaded.amountUsd, 10);
  assert.equal(loaded.feeUsd, 0.1);
  assert.equal(loaded.debitedUsd, 30.2);

  const after = await sql<{ jar_usd: string }>("select jar_usd from users where wallet = $1", [wallet]);
  assert.equal(Number(after[0]?.jar_usd), 2.2);
  const card = await getCard(wallet);
  assert.equal(Number(card?.balance_usd), 10);
  assert.equal(card?.first_topup_done, true);

  const later = laterTopupTotal(1);
  assert.equal(later.totalUsd, 9.09);
  assert.equal(await fundCardFromJar(wallet, false), null);
  await creditJar(wallet, 6.89);
  const topped = await fundCardFromJar(wallet, false);
  assert.ok(topped);
  assert.equal(topped.issueUsd, 0);
  assert.equal(topped.amountUsd, 9);
  assert.equal(topped.feeUsd, 0.09);
  assert.equal(topped.debitedUsd, 9.09);
  const rest = await sql<{ jar_usd: string }>("select jar_usd from users where wallet = $1", [wallet]);
  assert.equal(Number(rest[0]?.jar_usd), 0);
  const toppedCard = await getCard(wallet);
  assert.equal(Number(toppedCard?.balance_usd), 19);
});
