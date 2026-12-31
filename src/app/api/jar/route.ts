import { FIRST_TOPUP_MIN_USD, JAR_THRESHOLD_USD, LATER_TOPUP_MIN_USD } from "@/lib/config";
import { sql } from "@/lib/db";
import { fail, json, requireUser } from "@/lib/http";
import { getCard, loadCard } from "@/lib/store";
import type { UserRow } from "@/lib/store";

export async function POST(request: Request) {
  const session = await requireUser();
  if (session instanceof Response) return session;
  const body = (await request.json().catch(() => ({}))) as { action?: string };
  const users = await sql<UserRow>("select * from users where wallet = $1", [session.wallet]);
  const user = users[0];
  const jar = Number(user.jar_usd);
  if (body.action !== "load") return fail("Unknown jar action.");
  const card = await getCard(session.wallet);
  const minimum = card?.first_topup_done ? LATER_TOPUP_MIN_USD : FIRST_TOPUP_MIN_USD;
  if (jar < minimum) return fail(`The dust jar needs at least $${minimum} before it can load the virtual card.`);
  try {
    const result = await loadCard(session.wallet, jar, session.demo);
    await sql("update users set jar_usd = 0, updated_at = now() where wallet = $1", [session.wallet]);
    return json({ ...result, jarUsd: 0, threshold: JAR_THRESHOLD_USD });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not load the virtual card.");
  }
}
