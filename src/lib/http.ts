import { NextResponse } from "next/server";
import { readSession } from "./auth";
import { ensureUser } from "./store";

export function json(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}

export function fail(message: string, status = 400, code?: string): NextResponse {
  return json({ error: { message, code: code ?? "BAD_REQUEST" } }, status);
}

export async function requireUser(): Promise<
  { wallet: string; demo: boolean } | NextResponse
> {
  const session = await readSession();
  if (!session) return fail("Sign in with a wallet or start the demo.", 401, "UNAUTHORIZED");
  await ensureUser(session.wallet, session.demo);
  return session;
}
