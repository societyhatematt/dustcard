import { DEMO_WALLET, TOKEN_ACCOUNT_RENT_LAMPORTS } from "./config";
import { rentSol } from "./money";

export type ScanToken = {
  mint: string;
  account: string;
  programId: string;
  symbol: string;
  name: string;
  icon: string | null;
  decimals: number;
  amountRaw: string;
  uiAmount: number;
  usd: number | null;
  priceUsd: number | null;
  liquidity: number | null;
  dust: boolean;
  dead: boolean;
  empty: boolean;
  color: string;
};

export type ScanResult = {
  wallet: string;
  demo: boolean;
  tokensFound: number;
  dustUsd: number;
  rentSol: number;
  emptyAccounts: number;
  tokens: ScanToken[];
  empty: { account: string; programId: string }[];
};

const DEMO_TOKENS: Omit<ScanToken, "account" | "programId" | "amountRaw" | "uiAmount" | "empty">[] = [
  { mint: "GME111111111111111111111111111111111111111", symbol: "GME", name: "GME on Solana", icon: null, decimals: 6, usd: 0.84, priceUsd: 0.012, liquidity: 120000, dust: true, dead: false, color: "#1B1F3B" },
  { mint: "FART11111111111111111111111111111111111111", symbol: "FART", name: "Fartcoin", icon: null, decimals: 6, usd: 2.1, priceUsd: 0.42, liquidity: 8800000, dust: true, dead: false, color: "#F0B429" },
  { mint: "BOME11111111111111111111111111111111111111", symbol: "BOME", name: "Bome Dog", icon: null, decimals: 6, usd: 0.37, priceUsd: 0.0021, liquidity: 540000, dust: true, dead: false, color: "#8B8F97" },
  { mint: "CWIF11111111111111111111111111111111111111", symbol: "CWIF", name: "Catwifhat", icon: null, decimals: 6, usd: 1.09, priceUsd: 0.018, liquidity: 210000, dust: true, dead: false, color: "#2B2B2B" },
  { mint: "PNUT11111111111111111111111111111111111111", symbol: "PNUT", name: "Pnut Buttered", icon: null, decimals: 6, usd: 0.68, priceUsd: 0.031, liquidity: 96000, dust: true, dead: false, color: "#7C5CFF" },
  { mint: "DEAD11111111111111111111111111111111111111", symbol: "DEAD", name: "Dead bag", icon: null, decimals: 6, usd: null, priceUsd: null, liquidity: 0, dust: true, dead: true, color: "#9AA0A6" },
];

export function demoScan(): ScanResult {
  const extra: typeof DEMO_TOKENS = [
    { mint: "WIF111111111111111111111111111111111111111", symbol: "WIF", name: "dogwifhat", icon: null, decimals: 6, usd: 3.42, priceUsd: 1.8, liquidity: 2000000, dust: true, dead: false, color: "#C4A574" },
    { mint: "POPC1111111111111111111111111111111111111", symbol: "POPCAT", name: "Popcat", icon: null, decimals: 6, usd: 2.18, priceUsd: 0.22, liquidity: 900000, dust: true, dead: false, color: "#D97757" },
    { mint: "MYRO1111111111111111111111111111111111111", symbol: "MYRO", name: "Myro", icon: null, decimals: 6, usd: 1.91, priceUsd: 0.04, liquidity: 300000, dust: true, dead: false, color: "#4B6B58" },
    { mint: "SLERF111111111111111111111111111111111111", symbol: "SLERF", name: "Slerf", icon: null, decimals: 6, usd: 1.61, priceUsd: 0.05, liquidity: 180000, dust: true, dead: false, color: "#6B7280" },
  ];
  const tokens: ScanToken[] = [...DEMO_TOKENS, ...extra].map((token, index) => ({
    ...token,
    account: `DemoAcct${index + 1}111111111111111111111111111`,
    programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
    amountRaw: String(Math.round(((token.usd ?? 0.01) / (token.priceUsd ?? 0.01)) * 10 ** token.decimals)),
    uiAmount: (token.usd ?? 0.01) / (token.priceUsd ?? 0.01),
    empty: false,
  }));
  const emptyAccounts = 20;
  const dustUsd = tokens.filter((token) => !token.dead).reduce((sum, token) => sum + (token.usd ?? 0), 0);
  return {
    wallet: DEMO_WALLET,
    demo: true,
    tokensFound: tokens.length,
    dustUsd: Math.round(dustUsd * 100) / 100,
    rentSol: rentSol(emptyAccounts, TOKEN_ACCOUNT_RENT_LAMPORTS),
    emptyAccounts,
    tokens,
    empty: Array.from({ length: emptyAccounts }, (_, i) => ({
      account: `DemoEmpty${i + 1}11111111111111111111111111`,
      programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
    })),
  };
}

export const DEMO_ACTIVITY = [
  { kind: "sweep", title: "Sample sweep", detail: "9 sample tokens", amountUsd: 14.2, amountSol: null },
  { kind: "topup", title: "Sample card load", detail: "Sample data, not a live top-up", amountUsd: 14.2, amountSol: null },
  { kind: "purchase", title: "Sample purchase", detail: "Corner market", amountUsd: -4.2, amountSol: null },
];
