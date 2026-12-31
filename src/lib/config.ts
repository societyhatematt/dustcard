export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const TOKEN_2022_PROGRAM_ID = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
export const TOKEN_ACCOUNT_RENT_LAMPORTS = 2_039_280;
export const DUST_USD_MAX = 5;
/** One sweep quotes and swaps at most this many tokens. A larger selection waits for the next sweep. */
export const SWEEP_TOKEN_CAP = 12;
/** Jar loads the card at Vibed's first top-up minimum, so the jar never holds a load the card cannot take. */
export const JAR_THRESHOLD_USD = 10;
export const FIRST_TOPUP_MIN_USD = 10;
export const LATER_TOPUP_MIN_USD = 9;
/** Published Vibed card-issue price used in this build. GET /api/v1/pricing is the live price. */
export const CARD_ISSUE_USD = 20.1;
export const CLOSE_ACCOUNT_BATCH = 8;
export const DEFAULT_SLIPPAGE_BPS = 50;
export const MAX_SLIPPAGE_BPS = 100;
export const DEMO_WALLET = "7xKpDustCardDemo1111111111111119fQ2";
export const DEMO_EMAIL = "judge@dustcard.demo";
export const DEMO_PHONE = "+14155550123";
export const JUPITER_API = "https://api.jup.ag";
export const VIBED_API = "https://vibed.cards/api/v1";
export const PUBLIC_RPC = "https://api.mainnet-beta.solana.com";

export function rpcUrl(): string {
  return process.env.SOLANA_RPC_URL?.trim() || PUBLIC_RPC;
}

export function jupiterHeaders(): HeadersInit {
  const key = process.env.JUPITER_API_KEY?.trim();
  return key ? { "x-api-key": key } : {};
}

export function topupFeePercent(): number {
  const raw = Number(process.env.VIBED_TOPUP_FEE_PERCENT ?? "1");
  if (!Number.isFinite(raw)) return 1;
  return Math.min(3, Math.max(0, raw));
}

export function vibedMode(): "live" | "sandbox" | "mock" {
  const key = process.env.VIBED_API_KEY?.trim() ?? "";
  if (key.startsWith("vbd_live_")) return "live";
  if (key.startsWith("vbd_test_")) return "sandbox";
  if (key !== "") return "sandbox";
  return "mock";
}

export function vibedApiKey(): string {
  return process.env.VIBED_API_KEY?.trim() ?? "";
}

export function vibedWebhookSecret(): string {
  return process.env.VIBED_WEBHOOK_SECRET?.trim() ?? "";
}
