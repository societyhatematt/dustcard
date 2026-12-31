import { DEFAULT_SLIPPAGE_BPS, SWEEP_TOKEN_CAP } from "@/lib/config";
import { fail, json, requireUser } from "@/lib/http";
import { quoteToUsdc } from "@/lib/jupiter";
import { demoQuote } from "@/lib/quote";
import { scanWallet } from "@/lib/scan";

export async function POST(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const body = (await request.json().catch(() => ({}))) as {
    tokens?: { mint: string; amountRaw: string; symbol?: string; usd?: number | null }[];
    slippageBps?: number;
  };
  const tokens = body.tokens ?? [];
  if (tokens.length === 0) return fail("Select at least one token.");
  if (tokens.length > SWEEP_TOKEN_CAP) return fail(`Sweep at most ${SWEEP_TOKEN_CAP} tokens at a time.`);
  const slippageBps = body.slippageBps ?? DEFAULT_SLIPPAGE_BPS;
  const quotes = [];
  const demoScan = user.demo ? await scanWallet(user.wallet, true) : null;
  for (const token of tokens) {
    if (user.demo) {
      const sample = demoScan?.tokens.find((row) => row.mint === token.mint);
      const quoted = demoQuote({ mint: token.mint, usd: sample?.usd ?? 0, slippageBps });
      quotes.push({
        mint: token.mint,
        symbol: token.symbol,
        ...quoted,
        slippageBps,
        route: ["Demo"],
      });
      continue;
    }
    quotes.push({ symbol: token.symbol, ...(await quoteToUsdc(token.mint, token.amountRaw, slippageBps)) });
  }
  return json({ quotes, slippageBps, feeNote: "DustCard adds no swap fee. Jupiter and Solana network fees still apply." });
}
