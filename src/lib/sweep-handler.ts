import { SWEEP_TOKEN_CAP } from "@/lib/config";
import { fail, json } from "@/lib/http";
import { scanWallet } from "@/lib/scan";
import { sql } from "@/lib/db";
import { claimSignatures, demoRentAlreadyCredited, markDemoSwept, recordSweep, releaseSignatures } from "@/lib/store";
import { verifySweepOnChain, type VerifiedSweep } from "@/lib/sweep-verify";
import { roundUsd } from "@/lib/money";

export type SweepVerifier = (wallet: string, signatures: string[]) => Promise<VerifiedSweep>;

export async function handleSweep(
  user: { wallet: string; demo: boolean },
  body: { signatures?: string[]; mints?: string[] },
  verify: SweepVerifier = verifySweepOnChain,
) {
  try {
    if (user.demo) {
      const scan = await scanWallet(user.wallet, true);
      const requested = [...new Set(body.mints ?? [])];
      if (requested.length === 0) return fail("Select at least one token.");
      if (requested.length > SWEEP_TOKEN_CAP) return fail(`Sweep at most ${SWEEP_TOKEN_CAP} tokens at a time.`);
      const chosen = scan.tokens.filter((token) => requested.includes(token.mint) && token.dust && !token.dead && !token.empty);
      if (chosen.length !== requested.length) return fail("Demo sweep can only use the sample dust still in the wallet.");
      const already = await sql<{ mint: string }>("select mint from demo_swept where wallet = $1", [user.wallet]);
      const swept = new Set(already.map((row) => row.mint));
      if (chosen.some((token) => swept.has(token.mint))) return fail("Those sample tokens were already swept.");
      const usd = roundUsd(chosen.reduce((sum, token) => sum + (token.usd ?? 0), 0));
      if (usd <= 0) return fail("Sweep amount is invalid.");
      const rentSol = (await demoRentAlreadyCredited(user.wallet)) ? 0 : scan.rentSol;
      const result = await recordSweep({
        wallet: user.wallet,
        tokenCount: chosen.length,
        usd,
        rentSol,
        signatures: [],
        demo: true,
      });
      await markDemoSwept(user.wallet, chosen.map((token) => token.mint));
      return json({ ...result, usd, rentSol, tokenCount: chosen.length, demo: true });
    }

    const signatures = body.signatures ?? [];
    const verified = await verify(user.wallet, signatures);
    await claimSignatures(user.wallet, signatures);
    try {
      const result = await recordSweep({
        wallet: user.wallet,
        tokenCount: verified.tokenCount,
        usd: verified.usd,
        rentSol: verified.rentSol,
        signatures,
        demo: false,
      });
      return json({ ...result, usd: verified.usd, rentSol: verified.rentSol, tokenCount: verified.tokenCount, demo: false });
    } catch (error) {
      const recorded = await sql<{ id: string }>(
        "select id from sweeps where wallet = $1 and signatures = $2::jsonb limit 1",
        [user.wallet, JSON.stringify(signatures)],
      );
      if (recorded.length === 0) await releaseSignatures(signatures);
      throw error;
    }
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Sweep could not be recorded.", 400);
  }
}
