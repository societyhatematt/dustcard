import { JAR_THRESHOLD_USD } from "@/lib/config";
import { sql } from "@/lib/db";
import { fail, json, requireUser } from "@/lib/http";
import { loadCard } from "@/lib/store";
import type { UserRow } from "@/lib/store";

export async function POST(request: Request) {
  const session = await requireUser();
  if (session instanceof Response) return session;
  const body = (await request.json().catch(() => ({}))) as { action?: string };
  const users = await sql<UserRow>("select * from users where wallet = $1", [session.wallet]);
  const user = users[0];
  const jar = Number(user.jar_usd);
  if (body.action !== "load") return fail("Unknown jar action.");
  if (jar < 9) return fail("The dust jar needs at least $9 before it can load the virtual card.");
  try {
    const result = await loadCard(session.wallet, jar, session.demo);
    await sql("update users set jar_usd = 0, updated_at = now() where wallet = $1", [session.wallet]);
    return json({ ...result, jarUsd: 0, threshold: JAR_THRESHOLD_USD });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not load the virtual card.");
  }
}
