import { FIRST_TOPUP_MIN_USD, JAR_THRESHOLD_USD, LATER_TOPUP_MIN_USD } from "@/lib/config";
import { fail, json, requireUser } from "@/lib/http";
import { claimJar, getCard, loadCard, restoreJar } from "@/lib/store";

export async function POST(request: Request) {
  const session = await requireUser();
  if (session instanceof Response) return session;
  const body = (await request.json().catch(() => ({}))) as { action?: string };
  if (body.action !== "load") return fail("Unknown jar action.");
  const card = await getCard(session.wallet);
  const minimum = card?.first_topup_done ? LATER_TOPUP_MIN_USD : FIRST_TOPUP_MIN_USD;
  const claimed = await claimJar(session.wallet, minimum);
  if (claimed === null) {
    return fail(`The dust jar needs at least $${minimum} before it can load the virtual card.`);
  }
  try {
    const result = await loadCard(session.wallet, claimed, session.demo);
    return json({ ...result, jarUsd: 0, threshold: JAR_THRESHOLD_USD });
  } catch (error) {
    await restoreJar(session.wallet, claimed);
    return fail(error instanceof Error ? error.message : "Could not load the virtual card.");
  }
}
