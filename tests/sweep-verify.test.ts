import test from "node:test";
import assert from "node:assert/strict";
import { Keypair, PublicKey, type VersionedTransactionResponse } from "@solana/web3.js";
import { USDC_MINT } from "../src/lib/config.ts";
import {
  assertSweepCredit,
  inspectSweepTransaction,
  signatureLooksValid,
  sweepIsRecent,
  usdcReceived,
} from "../src/lib/sweep-verify.ts";

const wallet = Keypair.generate().publicKey;
const other = Keypair.generate().publicKey;
const dustMint = "GME111111111111111111111111111111111111111";
const tokenAccount = Keypair.generate().publicKey;

function tx(input: {
  signer: PublicKey;
  err?: unknown;
  usdcPre?: string;
  usdcPost?: string;
  closeRent?: boolean;
  blockTime?: number | null;
  soldDust?: boolean;
}): VersionedTransactionResponse {
  const preTokenBalances = input.soldDust === false ? [] : [
    {
      accountIndex: 1,
      mint: dustMint,
      owner: wallet.toBase58(),
      uiTokenAmount: { amount: "1000", decimals: 6, uiAmount: 0.001, uiAmountString: "0.001" },
    },
  ];
  const postTokenBalances = [
    {
      accountIndex: 2,
      mint: USDC_MINT,
      owner: wallet.toBase58(),
      uiTokenAmount: {
        amount: input.usdcPost ?? "0",
        decimals: 6,
        uiAmount: 0,
        uiAmountString: input.usdcPost ?? "0",
      },
    },
  ];
  if (input.usdcPre) {
    preTokenBalances.push({
      accountIndex: 2,
      mint: USDC_MINT,
      owner: wallet.toBase58(),
      uiTokenAmount: { amount: input.usdcPre, decimals: 6, uiAmount: 0, uiAmountString: input.usdcPre },
    });
  }
  return {
    blockTime: input.blockTime === undefined ? Math.floor(Date.now() / 1000) : input.blockTime,
    meta: {
      err: input.err ?? null,
      fee: 5000,
      preBalances: [1_000_000, input.closeRent ? 2_039_280 : 1, 0],
      postBalances: [900_000, input.closeRent ? 0 : 1, 2_039_280],
      preTokenBalances,
      postTokenBalances,
      loadedAddresses: { writable: [], readonly: [] },
    },
    transaction: {
      signatures: ["sig"],
      message: {
        header: { numRequiredSignatures: 1, numReadonlySignedAccounts: 0, numReadonlyUnsignedAccounts: 0 },
        staticAccountKeys: [input.signer, tokenAccount, wallet],
        recentBlockhash: Keypair.generate().publicKey.toBase58(),
        compiledInstructions: [],
        addressTableLookups: [],
        getAccountKeys: () => ({
          get: (index: number) => [input.signer, tokenAccount, wallet][index],
        }),
      },
    },
  } as unknown as VersionedTransactionResponse;
}

test("sweep verification accepts a signed successful USDC increase", () => {
  const verified = inspectSweepTransaction(
    tx({ signer: wallet, usdcPre: "1000000", usdcPost: "2500000" }),
    wallet.toBase58(),
  );
  assert.equal(verified.usd, 1.5);
  assert.equal(verified.tokenCount, 1);
});

test("sweep verification rejects a forged signer, a failed tx, and a missing tx", () => {
  assert.throws(
    () => inspectSweepTransaction(tx({ signer: other, usdcPost: "1500000" }), wallet.toBase58()),
    /not signed by the connected wallet/,
  );
  assert.throws(
    () => inspectSweepTransaction(tx({ signer: wallet, err: { InstructionError: [0, "Custom"] }, usdcPost: "1500000" }), wallet.toBase58()),
    /did not succeed/,
  );
  assert.throws(() => inspectSweepTransaction(null, wallet.toBase58()), /not found/);
});

test("USDC credit uses the wallet token balance delta, and rent uses closed accounts", () => {
  const sample = tx({ signer: wallet, usdcPre: "0", usdcPost: "840000", closeRent: true });
  assert.equal(usdcReceived(sample, wallet.toBase58()), 0.84);
  const verified = inspectSweepTransaction(sample, wallet.toBase58());
  assert.equal(verified.rentSol, 0.00203928);
});

test("replayed or malformed signatures are rejected before crediting", () => {
  assert.equal(signatureLooksValid("not-a-signature"), false);
  assert.equal(signatureLooksValid("0".repeat(64)), false);
  assert.equal(signatureLooksValid("1".repeat(64)), true);
});

test("a USDC increase with no dust sale is not credited", () => {
  const verified = inspectSweepTransaction(
    tx({ signer: wallet, usdcPre: "0", usdcPost: "1500000", soldDust: false }),
    wallet.toBase58(),
  );
  assert.equal(verified.usd, 1.5);
  assert.equal(verified.tokenCount, 0);
  assert.throws(() => assertSweepCredit(verified), /did not sell any dust tokens/);
});

test("an old or undated sweep signature is not credited", () => {
  const now = 1_800_000_000;
  assert.equal(sweepIsRecent(now - 60, now), true);
  assert.equal(sweepIsRecent(now - 31 * 60, now), false);
  assert.equal(sweepIsRecent(null, now), false);
  assert.throws(
    () => inspectSweepTransaction(
      tx({ signer: wallet, usdcPost: "1500000", blockTime: Math.floor(Date.now() / 1000) - 3600 }),
      wallet.toBase58(),
    ),
    /too old/,
  );
});
