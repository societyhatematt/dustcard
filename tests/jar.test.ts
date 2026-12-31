import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "../src/lib/db.ts";
import { claimJar, creditJar, ensureUser, restoreJar } from "../src/lib/store.ts";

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
