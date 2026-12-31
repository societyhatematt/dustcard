import test from "node:test";
import assert from "node:assert/strict";
import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { createChallenge, createSession, verifyChallenge } from "../src/lib/auth.ts";
import { sql } from "../src/lib/db.ts";
import { claimSignatures } from "../src/lib/store.ts";
import { getVibed } from "../src/lib/vibed/client.ts";
import { verifyVibedSignature } from "../src/lib/webhook.ts";
import { createHmac } from "node:crypto";

test("wallet nonce verifies once and rejects a forged signature", async () => {
  const wallet = Keypair.generate();
  const challenge = await createChallenge(wallet.publicKey.toBase58());
  const signature = bs58.encode(nacl.sign.detached(new TextEncoder().encode(challenge.message), wallet.secretKey));
  assert.equal(await verifyChallenge(wallet.publicKey.toBase58(), signature), true);
  assert.equal(await verifyChallenge(wallet.publicKey.toBase58(), signature), false);

  const again = await createChallenge(wallet.publicKey.toBase58());
  const forged = bs58.encode(nacl.sign.detached(new TextEncoder().encode(again.message), Keypair.generate().secretKey));
  assert.equal(await verifyChallenge(wallet.publicKey.toBase58(), forged), false);
});

test("an expired wallet nonce is rejected", async () => {
  const wallet = Keypair.generate();
  const challenge = await createChallenge(wallet.publicKey.toBase58());
  await sql("update auth_challenges set expires_at = $2 where wallet = $1", [
    wallet.publicKey.toBase58(),
    new Date(Date.now() - 1000).toISOString(),
  ]);
  const signature = bs58.encode(nacl.sign.detached(new TextEncoder().encode(challenge.message), wallet.secretKey));
  assert.equal(await verifyChallenge(wallet.publicKey.toBase58(), signature), false);
});

test("session token is stored hashed and can be read back", async () => {
  const wallet = Keypair.generate().publicKey.toBase58();
  const token = await createSession(wallet, false);
  const rows = await sql<{ wallet: string }>("select wallet from sessions where wallet = $1", [wallet]);
  assert.equal(rows[0]?.wallet, wallet);
  assert.equal(token.length, 64);
});

test("replayed sweep signatures are rejected", async () => {
  const signature = `Replay${Date.now()}111111111111111111111111111111111111111`;
  await claimSignatures("replay-wallet", [signature]);
  await assert.rejects(() => claimSignatures("replay-wallet", [signature]), /already recorded/);
});

test("vibed mock issues a card, tops it up, and returns manual wallet add", async () => {
  const vibed = getVibed();
  assert.equal(vibed.mode, "mock");
  const card = await vibed.issueCard({
    email: "judge@dustcard.demo",
    phone: "+14155550123",
    name: "DustCard",
    client_ref: `mock-${Date.now()}`,
  });
  const topup = await vibed.topup(card.id, 10);
  assert.equal(topup.amount_usd, 10);
  const walletCode = await vibed.walletCode(card.id);
  assert.equal(walletCode.status, "manual");
});

test("webhook HMAC accepts the raw body and rejects a mismatch", () => {
  const previous = process.env.VIBED_WEBHOOK_SECRET;
  process.env.VIBED_WEBHOOK_SECRET = "test-secret";
  const body = "{\"id\":\"evt_1\"}";
  const signature = createHmac("sha256", "test-secret").update(body).digest("hex");
  assert.equal(verifyVibedSignature(body, signature), true);
  assert.equal(verifyVibedSignature(body, "00".repeat(32)), false);
  assert.equal(verifyVibedSignature("{\"id\":\"evt_2\"}", signature), false);
  process.env.VIBED_WEBHOOK_SECRET = previous;
});
