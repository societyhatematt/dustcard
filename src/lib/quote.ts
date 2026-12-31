export function demoQuote(input: {
  mint: string;
  usd: number;
  slippageBps: number;
}): { ok: boolean; reason?: string; outAmount: string; minOutAmount: string } {
  const dead = input.mint === "DEAD11111111111111111111111111111111111111" || input.usd <= 0;
  const out = Math.max(0, Math.round(input.usd * 1_000_000));
  const min = Math.round(out * (1 - input.slippageBps / 10_000));
  return {
    ok: !dead,
    reason: dead ? "No Jupiter route for this token." : undefined,
    outAmount: String(out),
    minOutAmount: String(min),
  };
}

export function jupiterQuoteFailed(statusOk: boolean, outAmount: string | undefined, error?: string): string | null {
  if (statusOk && outAmount) return null;
  return error || "No Jupiter route for this token.";
}
