import { rpcUrl } from "@/lib/config";
import { fail, requireUser } from "@/lib/http";

const ALLOWED = new Set([
  "getAccountInfo",
  "getBalance",
  "getLatestBlockhash",
  "getSignatureStatuses",
  "sendTransaction",
  "simulateTransaction",
  "getFeeForMessage",
  "getRecentPrioritizationFees",
  "isBlockhashValid",
  "getBlockHeight",
  "getMinimumBalanceForRentExemption",
]);

export async function POST(request: Request) {
  const session = await requireUser();
  if (session instanceof Response) return session;
  const body = (await request.json().catch(() => null)) as { method?: string } | null;
  if (!body?.method || !ALLOWED.has(body.method)) {
    return fail("That RPC method is not allowed.", 403, "RPC_FORBIDDEN");
  }
  const upstream = await fetch(rpcUrl(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}
