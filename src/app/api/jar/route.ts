import { fail, json, requireUser } from "@/lib/http";
import { fundCardFromJar, getCard } from "@/lib/store";
import { sql } from "@/lib/db";

export async function POST(request: Request) {
  const session = await requireUser();
  if (session instanceof Response) return session;
  const body = (await request.json().catch(() => ({}))) as { action?: string };
  if (body.action !== "load") return fail("Unknown jar action.");
  try {
    const result = await fundCardFromJar(session.wallet, session.demo);
    if (!result) {
      const card = await getCard(session.wallet);
      return fail(card?.first_topup_done
        ? "The dust jar does not yet cover the next top-up and partner fee."
        : "The dust jar does not yet cover the card issue, top-up, and partner fee.");
    }
    const users = await sql<{ jar_usd: string | number }>("select jar_usd from users where wallet = $1", [session.wallet]);
    return json({ ...result, jarUsd: Number(users[0]?.jar_usd ?? 0) });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not load the virtual card.");
  }
}
