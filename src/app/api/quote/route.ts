import { DEFAULT_SLIPPAGE_BPS } from "@/lib/config";
import { fail, json, requireUser } from "@/lib/http";
import { quoteToUsdc } from "@/lib/jupiter";

export async function POST(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const body = (await request.json().catch(() => ({}))) as {
    tokens?: { mint: string; amountRaw: string; symbol?: string; usd?: number | null }[];
    slippageBps?: number;
  };
  const tokens = body.tokens ?? [];
  if (tokens.length === 0) return fail("Select at least one token.");
  if (tokens.length > 12) return fail("Sweep at most 12 tokens at a time.");
  const slippageBps = body.slippageBps ?? DEFAULT_SLIPPAGE_BPS;
  const quotes = [];
  for (const token of tokens) {
    if (user.demo) {
      const usd = Number(token.usd ?? 0);
      const out = Math.max(0, Math.round(usd * 1_000_000));
      const min = Math.round(out * (1 - slippageBps / 10_000));
      const dead = token.mint === "DEAD11111111111111111111111111111111111111";
      quotes.push({
        mint: token.mint,
        symbol: token.symbol,
        ok: !dead,
        reason: dead ? "No Jupiter route for this token." : undefined,
        outAmount: String(out),
        minOutAmount: String(min),
        slippageBps,
        route: ["Demo"],
      });
      continue;
    }
    quotes.push({ symbol: token.symbol, ...(await quoteToUsdc(token.mint, token.amountRaw, slippageBps)) });
  }
  return json({ quotes, slippageBps, feeNote: "DustCard adds no swap fee. Jupiter and Solana network fees still apply." });
}
