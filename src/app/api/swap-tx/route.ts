import { fail, json, requireUser } from "@/lib/http";
import { buildSwapTransaction } from "@/lib/jupiter";

export async function POST(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (user.demo) return fail("Demo mode does not build a live swap.");
  const body = (await request.json().catch(() => ({}))) as { quote?: unknown };
  if (!body.quote) return fail("Quote is missing.");
  try {
    const tx = await buildSwapTransaction(body.quote, user.wallet);
    return json(tx);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not build swap.", 502);
  }
}
