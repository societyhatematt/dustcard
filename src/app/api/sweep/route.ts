import { fail, json, requireUser } from "@/lib/http";
import { markDemoSwept, recordSweep } from "@/lib/store";

export async function POST(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const body = (await request.json().catch(() => ({}))) as {
    tokenCount?: number;
    usd?: number;
    rentSol?: number;
    signatures?: string[];
    mints?: string[];
  };
  const tokenCount = Number(body.tokenCount ?? 0);
  const usd = Number(body.usd ?? 0);
  if (!Number.isFinite(tokenCount) || tokenCount < 1 || tokenCount > 12) return fail("Token count is invalid.");
  if (!Number.isFinite(usd) || usd <= 0 || usd > 5000) return fail("Sweep amount is invalid.");
  try {
    if (user.demo && body.mints?.length) await markDemoSwept(user.wallet, body.mints);
    const result = await recordSweep({
      wallet: user.wallet,
      tokenCount,
      usd,
      rentSol: Number(body.rentSol ?? 0),
      signatures: body.signatures ?? [],
      demo: user.demo,
    });
    return json(result);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Sweep could not be recorded.", 400);
  }
}
