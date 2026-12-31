import { createChallenge, createSession, isWallet, readSession, setSessionCookie, verifyChallenge, clearSessionCookie } from "@/lib/auth";
import { DEMO_WALLET } from "@/lib/config";
import { fail, json } from "@/lib/http";
import { ensureUser, resetDemo } from "@/lib/store";

export async function GET() {
  const session = await readSession();
  if (!session) return json({ session: null });
  const user = await ensureUser(session.wallet, session.demo);
  return json({ session, user });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    wallet?: string;
    signature?: string;
  };
  if (body.action === "demo") {
    await resetDemo(DEMO_WALLET);
    const token = await createSession(DEMO_WALLET, true);
    await setSessionCookie(token);
    return json({ ok: true, wallet: DEMO_WALLET, demo: true });
  }
  if (body.action === "challenge") {
    if (!body.wallet || !isWallet(body.wallet)) return fail("Connect a Solana wallet first.");
    return json(await createChallenge(body.wallet));
  }
  if (body.action === "verify") {
    if (!body.wallet || !body.signature || !isWallet(body.wallet)) return fail("Signature is missing.");
    const ok = await verifyChallenge(body.wallet, body.signature);
    if (!ok) return fail("That signature did not match the wallet.", 401, "UNAUTHORIZED");
    await ensureUser(body.wallet, false);
    const token = await createSession(body.wallet, false);
    await setSessionCookie(token);
    return json({ ok: true, wallet: body.wallet, demo: false });
  }
  if (body.action === "logout") {
    await clearSessionCookie();
    return json({ ok: true });
  }
  return fail("Unknown session action.");
}
