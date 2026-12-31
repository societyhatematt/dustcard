import { DEFAULT_SLIPPAGE_BPS, JUPITER_API, MAX_SLIPPAGE_BPS, USDC_MINT, jupiterHeaders } from "./config";
import { jupiterQuoteFailed } from "./quote";

export type PriceInfo = {
  usdPrice: number;
  liquidity: number;
  decimals: number;
};

export type QuoteResult = {
  mint: string;
  ok: boolean;
  reason?: string;
  inAmount?: string;
  outAmount?: string;
  minOutAmount?: string;
  priceImpactPct?: string;
  slippageBps: number;
  route?: string[];
  quote?: unknown;
};

let lastCall = 0;

async function jupiterFetch(url: string, init?: RequestInit): Promise<Response> {
  const wait = Math.max(0, 220 - (Date.now() - lastCall));
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastCall = Date.now();
  return fetch(url, {
    ...init,
    headers: { ...jupiterHeaders(), ...(init?.headers ?? {}) },
    cache: "no-store",
  });
}

export async function fetchPrices(mints: string[]): Promise<Record<string, PriceInfo>> {
  const out: Record<string, PriceInfo> = {};
  for (let i = 0; i < mints.length; i += 50) {
    const batch = mints.slice(i, i + 50);
    const url = `${JUPITER_API}/price/v3?ids=${batch.join(",")}`;
    const res = await jupiterFetch(url);
    if (!res.ok) continue;
    const body = (await res.json()) as Record<
      string,
      { usdPrice?: number; liquidity?: number; decimals?: number }
    >;
    for (const mint of batch) {
      const row = body[mint];
      if (!row || typeof row.usdPrice !== "number") continue;
      out[mint] = {
        usdPrice: row.usdPrice,
        liquidity: row.liquidity ?? 0,
        decimals: row.decimals ?? 0,
      };
    }
  }
  return out;
}

export async function fetchTokenMeta(
  mints: string[],
): Promise<Record<string, { symbol: string; name: string; icon: string | null; decimals: number }>> {
  const out: Record<string, { symbol: string; name: string; icon: string | null; decimals: number }> = {};
  for (const mint of mints.slice(0, 40)) {
    try {
      const res = await jupiterFetch(`${JUPITER_API}/tokens/v2/search?query=${mint}`);
      if (!res.ok) continue;
      const rows = (await res.json()) as {
        id: string;
        symbol?: string;
        name?: string;
        icon?: string;
        decimals?: number;
      }[];
      const row = rows.find((item) => item.id === mint) ?? rows[0];
      if (!row) continue;
      out[mint] = {
        symbol: row.symbol ?? mint.slice(0, 4),
        name: row.name ?? row.symbol ?? mint.slice(0, 6),
        icon: row.icon ?? null,
        decimals: row.decimals ?? 0,
      };
    } catch {
      // Metadata is optional. The scan still works with mint prefixes.
    }
  }
  return out;
}

export async function quoteToUsdc(
  mint: string,
  amountRaw: string,
  slippageBps = DEFAULT_SLIPPAGE_BPS,
): Promise<QuoteResult> {
  const slip = Math.min(MAX_SLIPPAGE_BPS, Math.max(1, Math.round(slippageBps)));
  if (mint === USDC_MINT) {
    return {
      mint,
      ok: true,
      inAmount: amountRaw,
      outAmount: amountRaw,
      minOutAmount: amountRaw,
      slippageBps: slip,
      route: ["USDC"],
    };
  }
  const params = new URLSearchParams({
    inputMint: mint,
    outputMint: USDC_MINT,
    amount: amountRaw,
    slippageBps: String(slip),
    restrictIntermediateTokens: "true",
  });
  const res = await jupiterFetch(`${JUPITER_API}/swap/v1/quote?${params}`);
  const body = (await res.json().catch(() => ({}))) as {
    error?: string;
    outAmount?: string;
    otherAmountThreshold?: string;
    inAmount?: string;
    priceImpactPct?: string;
    routePlan?: { swapInfo?: { label?: string } }[];
  };
  const failed = jupiterQuoteFailed(res.ok, body.outAmount, body.error);
  if (failed) {
    return {
      mint,
      ok: false,
      reason: failed,
      slippageBps: slip,
    };
  }
  return {
    mint,
    ok: true,
    inAmount: body.inAmount,
    outAmount: body.outAmount,
    minOutAmount: body.otherAmountThreshold,
    priceImpactPct: body.priceImpactPct,
    slippageBps: slip,
    route: (body.routePlan ?? []).map((leg) => leg.swapInfo?.label ?? "route"),
    quote: body,
  };
}

export async function buildSwapTransaction(
  quote: unknown,
  userPublicKey: string,
): Promise<{ swapTransaction: string; lastValidBlockHeight: number }> {
  const res = await jupiterFetch(`${JUPITER_API}/swap/v1/swap`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      quoteResponse: quote,
      userPublicKey,
      wrapAndUnwrapSol: true,
      dynamicComputeUnitLimit: true,
      prioritizationFeeLamports: "auto",
    }),
  });
  const body = (await res.json()) as {
    swapTransaction?: string;
    lastValidBlockHeight?: number;
    error?: string;
  };
  if (!res.ok || !body.swapTransaction) {
    throw new Error(body.error || "Jupiter could not build the swap transaction.");
  }
  return {
    swapTransaction: body.swapTransaction,
    lastValidBlockHeight: body.lastValidBlockHeight ?? 0,
  };
}
