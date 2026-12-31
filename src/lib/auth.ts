import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { PublicKey } from "@solana/web3.js";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { cookies } from "next/headers";
import { DEMO_WALLET } from "./config";
import { sql } from "./db";

const COOKIE = "dustcard_session";
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function isWallet(value: string): boolean {
  if (value === DEMO_WALLET) return true;
  try {
    const key = new PublicKey(value);
    return PublicKey.isOnCurve(key.toBytes());
  } catch {
    return false;
  }
}

export async function createChallenge(wallet: string): Promise<{ nonce: string; message: string }> {
  const nonce = randomBytes(16).toString("hex");
  const message = `DustCard wants you to sign in.\nWallet: ${wallet}\nNonce: ${nonce}\nThis signature does not move funds.`;
  const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  await sql(
    `insert into auth_challenges (wallet, nonce, message, expires_at)
     values ($1, $2, $3, $4)
     on conflict (wallet) do update set nonce = $2, message = $3, expires_at = $4`,
    [wallet, nonce, message, expires],
  );
  return { nonce, message };
}

export async function verifyChallenge(wallet: string, signature: string): Promise<boolean> {
  const rows = await sql<{ message: string; expires_at: string }>(
    "select message, expires_at from auth_challenges where wallet = $1",
    [wallet],
  );
  const row = rows[0];
  if (!row) return false;
  if (new Date(row.expires_at).getTime() < Date.now()) return false;
  try {
    const ok = nacl.sign.detached.verify(
      new TextEncoder().encode(row.message),
      bs58.decode(signature),
      new PublicKey(wallet).toBytes(),
    );
    if (ok) await sql("delete from auth_challenges where wallet = $1", [wallet]);
    return ok;
  } catch {
    return false;
  }
}

export async function createSession(wallet: string, demo: boolean): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_MS).toISOString();
  await sql(
    "insert into sessions (token_hash, wallet, demo, expires_at) values ($1, $2, $3, $4)",
    [hashToken(token), wallet, demo, expires],
  );
  return token;
}

export async function readSession(): Promise<{ wallet: string; demo: boolean } | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const rows = await sql<{ wallet: string; demo: boolean; expires_at: string }>(
    "select wallet, demo, expires_at from sessions where token_hash = $1",
    [hashToken(token)],
  );
  const row = rows[0];
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) return null;
  return { wallet: row.wallet, demo: row.demo };
}

export async function setSessionCookie(token: string): Promise<void> {
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MS / 1000,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
