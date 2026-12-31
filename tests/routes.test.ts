import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { Keypair } from "@solana/web3.js";
import { handleSweep } from "../src/lib/sweep-handler.ts";
import { POST as webhookPost } from "../src/app/api/webhooks/vibed/route.ts";
import { claimSignatures, ensureUser } from "../src/lib/store.ts";
import { getVibed } from "../src/lib/vibed/client.ts";
import { sql } from "../src/lib/db.ts";

async function read(response: Response) {
  return { status: response.status, body: await response.json() as { error?: { message: string }; usd?: number; demo?: boolean } };
}

test("sweep route rejects forged, wrong-signer, failed, and replayed live sweeps", async () => {
  const wallet = Keypair.generate().publicKey.toBase58();
  await ensureUser(wallet, false);
  const user = { wallet, demo: false };

  const forged = await read(await handleSweep(user, { signatures: ["not-a-signature"] }, async () => {
    throw new Error("Sweep signature is invalid.");
  }));
  assert.equal(forged.status, 400);
  assert.match(forged.body.error?.message ?? "", /invalid/);

  const wrongSigner = await read(await handleSweep(user, { signatures: ["1".repeat(64)] }, async () => {
    throw new Error("Sweep signature was not signed by the connected wallet.");
  }));
  assert.equal(wrongSigner.status, 400);
  assert.match(wrongSigner.body.error?.message ?? "", /not signed/);

  const failed = await read(await handleSweep(user, { signatures: ["2".repeat(64)] }, async () => {
    throw new Error("Sweep signature did not succeed.");
  }));
  assert.equal(failed.status, 400);
  assert.match(failed.body.error?.message ?? "", /did not succeed/);

  const signature = `ReplayRoute${Date.now()}111111111111111111111111111111`;
  await claimSignatures(wallet, [signature]);
  const replay = await read(await handleSweep(user, { signatures: [signature] }, async () => ({
    usd: 12,
    rentSol: 0,
    tokenCount: 1,
  })));
  assert.equal(replay.status, 400);
  assert.match(replay.body.error?.message ?? "", /already recorded/);

  const credited = await sql<{ jar_usd: string }>("select jar_usd from users where wallet = $1", [wallet]);
  assert.equal(Number(credited[0]?.jar_usd ?? 0), 0);
});

test("sweep route credits a verified live sweep and ignores a client amount", async () => {
  const wallet = Keypair.generate().publicKey.toBase58();
  await ensureUser(wallet, false);
  const signature = `GoodSweep${Date.now()}1111111111111111111111111111111`;
  const result = await read(await handleSweep(
    { wallet, demo: false },
    { signatures: [signature], mints: ["ignored"] },
    async () => ({ usd: 4.5, rentSol: 0, tokenCount: 1 }),
  ));
  assert.equal(result.status, 200);
  assert.equal(result.body.usd, 4.5);
  const rows = await sql<{ jar_usd: string }>("select jar_usd from users where wallet = $1", [wallet]);
  assert.equal(Number(rows[0]?.jar_usd), 4.5);
});

test("vibed adapter surfaces API errors", async () => {
  const previousKey = process.env.VIBED_API_KEY;
  const previousFetch = globalThis.fetch;
  process.env.VIBED_API_KEY = "vbd_test_adapter";
  globalThis.fetch = async () => new Response(JSON.stringify({ error: { code: "CARD_NOT_FOUND", message: "No such card on your account." } }), { status: 404 });
  try {
    const vibed = getVibed();
    assert.equal(vibed.mode, "sandbox");
    await assert.rejects(() => vibed.getCard("missing"), /No such card/);
  } finally {
    globalThis.fetch = previousFetch;
    process.env.VIBED_API_KEY = previousKey;
  }
});

test("webhook route rejects a bad signature", async () => {
  const previous = process.env.VIBED_WEBHOOK_SECRET;
  process.env.VIBED_WEBHOOK_SECRET = "route-secret";
  const body = JSON.stringify({ id: "evt_bad", type: "card.transaction" });
  const bad = await webhookPost(new Request("http://dustcard.test/api/webhooks/vibed", {
    method: "POST",
    headers: { "x-vibed-signature": "00".repeat(32) },
    body,
  }));
  assert.equal(bad.status, 401);

  const signature = createHmac("sha256", "route-secret").update(body).digest("hex");
  const good = await webhookPost(new Request("http://dustcard.test/api/webhooks/vibed", {
    method: "POST",
    headers: { "x-vibed-signature": signature },
    body,
  }));
  assert.equal(good.status, 200);
  process.env.VIBED_WEBHOOK_SECRET = previous;
});
