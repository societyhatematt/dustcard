import {
  Connection,
  PublicKey,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";
import { createCloseAccountInstruction } from "@solana/spl-token";
import { rpcUrl } from "@/lib/config";
import { fail, json, requireUser } from "@/lib/http";

export async function POST(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (user.demo) return fail("Demo mode does not close live accounts.");
  const body = (await request.json().catch(() => ({}))) as {
    accounts?: { account: string; programId: string }[];
  };
  const accounts = (body.accounts ?? []).slice(0, 8);
  if (accounts.length === 0) return fail("No empty accounts to close.");
  try {
    const owner = new PublicKey(user.wallet);
    const connection = new Connection(rpcUrl(), "confirmed");
    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
    const ixs = accounts.map((item) =>
      createCloseAccountInstruction(
        new PublicKey(item.account),
        owner,
        owner,
        [],
        new PublicKey(item.programId),
      ),
    );
    const message = new TransactionMessage({
      payerKey: owner,
      recentBlockhash: blockhash,
      instructions: ixs,
    }).compileToV0Message();
    const tx = new VersionedTransaction(message);
    const simulation = await connection.simulateTransaction(tx, { sigVerify: false });
    if (simulation.value.err) {
      return fail("Close simulation failed. The accounts were left open.", 409, "SIMULATION_FAILED");
    }
    return json({
      transaction: Buffer.from(tx.serialize()).toString("base64"),
      lastValidBlockHeight,
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not build close transaction.", 502);
  }
}
