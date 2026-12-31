import { Connection, type VersionedTransactionResponse } from "@solana/web3.js";
import { USDC_MINT, rpcUrl } from "./config";
import { roundUsd } from "./money";

export type VerifiedSweep = {
  usd: number;
  rentSol: number;
  tokenCount: number;
};

/** A live sweep signature must be recent, so an old wallet transaction cannot be credited later. */
export const SWEEP_SIGNATURE_MAX_AGE_SEC = 30 * 60;

type TokenBalance = {
  accountIndex: number;
  mint: string;
  owner?: string;
  uiTokenAmount: { amount: string };
};

export function signatureLooksValid(signature: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(signature);
}

export function walletSigned(tx: VersionedTransactionResponse, wallet: string): boolean {
  const message = tx.transaction.message;
  const keys = message.getAccountKeys({ accountKeysFromLookups: tx.meta?.loadedAddresses });
  const required = message.header.numRequiredSignatures;
  for (let index = 0; index < required; index += 1) {
    if (keys.get(index)?.toBase58() === wallet) return true;
  }
  return false;
}

function rawAmount(balances: TokenBalance[] | null | undefined, wallet: string, mint: string): bigint {
  let total = BigInt(0);
  for (const row of balances ?? []) {
    if (row.owner === wallet && row.mint === mint) total += BigInt(row.uiTokenAmount.amount || "0");
  }
  return total;
}

export function usdcReceived(tx: VersionedTransactionResponse, wallet: string): number {
  const pre = rawAmount(tx.meta?.preTokenBalances as TokenBalance[] | undefined, wallet, USDC_MINT);
  const post = rawAmount(tx.meta?.postTokenBalances as TokenBalance[] | undefined, wallet, USDC_MINT);
  const delta = post - pre;
  if (delta <= BigInt(0)) return 0;
  return Number(delta) / 1_000_000;
}

export function rentReclaimed(tx: VersionedTransactionResponse, wallet: string): number {
  const pre = tx.meta?.preBalances ?? [];
  const post = tx.meta?.postBalances ?? [];
  const owned = new Set(
    ((tx.meta?.preTokenBalances ?? []) as TokenBalance[])
      .filter((row) => row.owner === wallet)
      .map((row) => row.accountIndex),
  );
  let lamports = 0;
  for (const index of owned) {
    const before = pre[index] ?? 0;
    const after = post[index] ?? 0;
    if (before > 0 && after === 0) lamports += before;
  }
  return lamports / 1_000_000_000;
}

export function tokensSold(tx: VersionedTransactionResponse, wallet: string): number {
  const before = new Map<string, bigint>();
  const after = new Map<string, bigint>();
  for (const row of (tx.meta?.preTokenBalances ?? []) as TokenBalance[]) {
    if (row.owner !== wallet || row.mint === USDC_MINT) continue;
    before.set(row.mint, (before.get(row.mint) ?? BigInt(0)) + BigInt(row.uiTokenAmount.amount || "0"));
  }
  for (const row of (tx.meta?.postTokenBalances ?? []) as TokenBalance[]) {
    if (row.owner !== wallet || row.mint === USDC_MINT) continue;
    after.set(row.mint, (after.get(row.mint) ?? BigInt(0)) + BigInt(row.uiTokenAmount.amount || "0"));
  }
  let sold = 0;
  for (const [mint, amount] of before) {
    if (amount > (after.get(mint) ?? BigInt(0))) sold += 1;
  }
  return sold;
}

export function sweepIsRecent(blockTime: number | null | undefined, nowSec = Math.floor(Date.now() / 1000)): boolean {
  if (typeof blockTime !== "number" || !Number.isFinite(blockTime)) return false;
  const age = nowSec - blockTime;
  return age >= -120 && age <= SWEEP_SIGNATURE_MAX_AGE_SEC;
}

export function inspectSweepTransaction(tx: VersionedTransactionResponse | null, wallet: string): VerifiedSweep {
  if (!tx || !tx.meta) throw new Error("Sweep signature was not found on chain.");
  if (tx.meta.err) throw new Error("Sweep signature did not succeed.");
  if (!walletSigned(tx, wallet)) throw new Error("Sweep signature was not signed by the connected wallet.");
  if (!sweepIsRecent(tx.blockTime)) throw new Error("Sweep signature is too old to credit.");
  return {
    usd: usdcReceived(tx, wallet),
    rentSol: rentReclaimed(tx, wallet),
    tokenCount: tokensSold(tx, wallet),
  };
}

async function fetchTransaction(connection: Connection, signature: string): Promise<VersionedTransactionResponse | null> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const tx = await connection.getTransaction(signature, {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    });
    if (tx) return tx;
    await new Promise((resolve) => setTimeout(resolve, 700));
  }
  return null;
}

export async function verifySweepOnChain(wallet: string, signatures: string[]): Promise<VerifiedSweep> {
  if (signatures.length === 0) throw new Error("A live sweep needs the signed transaction signatures.");
  if (signatures.length > 20) throw new Error("Too many sweep signatures.");
  const unique = new Set(signatures);
  if (unique.size !== signatures.length) throw new Error("Sweep signatures must be unique.");
  for (const signature of signatures) {
    if (!signatureLooksValid(signature)) throw new Error("Sweep signature is invalid.");
  }

  const connection = new Connection(rpcUrl(), "confirmed");
  let usd = 0;
  let rentSol = 0;
  let tokenCount = 0;
  for (const signature of signatures) {
    const tx = await fetchTransaction(connection, signature);
    const part = inspectSweepTransaction(tx, wallet);
    if (part.usd > 0 && part.tokenCount <= 0) {
      throw new Error("A credited sweep transaction must sell a dust token.");
    }
    usd += part.usd;
    rentSol += part.rentSol;
    tokenCount += part.tokenCount;
  }
  usd = roundUsd(usd);
  assertSweepCredit({ usd, rentSol, tokenCount });
  return { usd, rentSol, tokenCount };
}

export function assertSweepCredit(verified: VerifiedSweep): void {
  if (verified.tokenCount <= 0) {
    throw new Error("Those transactions did not sell any dust tokens.");
  }
  if (verified.usd <= 0) throw new Error("No USDC from this wallet was found in those transactions.");
}
