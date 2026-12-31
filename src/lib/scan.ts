import { Connection, PublicKey } from "@solana/web3.js";
import {
  DUST_USD_MAX,
  TOKEN_2022_PROGRAM_ID,
  TOKEN_ACCOUNT_RENT_LAMPORTS,
  TOKEN_PROGRAM_ID,
  USDC_MINT,
  rpcUrl,
} from "./config";
import { sql } from "./db";
import { demoScan, type ScanResult, type ScanToken } from "./demo";
import { fetchPrices, fetchTokenMeta } from "./jupiter";
import { rentSol, roundUsd } from "./money";

const COLORS = ["#0F3D2E", "#1B1F3B", "#F0B429", "#8B8F97", "#2B2B2B", "#7C5CFF", "#3D6B58"];

type ParsedAccount = {
  pubkey: PublicKey;
  account: {
    data: {
      parsed?: {
        info?: {
          mint?: string;
          tokenAmount?: { amount?: string; decimals?: number; uiAmount?: number | null };
        };
      };
    };
    lamports: number;
  };
};

export async function scanWallet(wallet: string, demo: boolean): Promise<ScanResult> {
  if (demo) {
    const scan = demoScan();
    const swept = await sql<{ mint: string }>("select mint from demo_swept where wallet = $1", [wallet]);
    const gone = new Set(swept.map((row) => row.mint));
    const tokens = scan.tokens.filter((token) => !gone.has(token.mint));
    const dustUsd = tokens.filter((token) => token.dust && !token.dead).reduce((sum, token) => sum + (token.usd ?? 0), 0);
    return {
      ...scan,
      tokens,
      tokensFound: Math.max(0, scan.tokensFound - gone.size),
      dustUsd: Math.round(dustUsd * 100) / 100,
    };
  }
  const connection = new Connection(rpcUrl(), "confirmed");
  const owner = new PublicKey(wallet);
  const [tokenAccounts, token2022] = await Promise.all([
    connection.getParsedTokenAccountsByOwner(owner, { programId: new PublicKey(TOKEN_PROGRAM_ID) }),
    connection.getParsedTokenAccountsByOwner(owner, { programId: new PublicKey(TOKEN_2022_PROGRAM_ID) }),
  ]);

  const rows: { account: string; programId: string; mint: string; amountRaw: string; decimals: number; uiAmount: number; lamports: number }[] = [];
  const collect = (list: ParsedAccount[], programId: string) => {
    for (const item of list) {
      const info = item.account.data.parsed?.info;
      const mint = info?.mint;
      const amount = info?.tokenAmount;
      if (!mint || !amount?.amount) continue;
      rows.push({
        account: item.pubkey.toBase58(),
        programId,
        mint,
        amountRaw: amount.amount,
        decimals: amount.decimals ?? 0,
        uiAmount: amount.uiAmount ?? 0,
        lamports: item.account.lamports,
      });
    }
  };
  collect(tokenAccounts.value as ParsedAccount[], TOKEN_PROGRAM_ID);
  collect(token2022.value as ParsedAccount[], TOKEN_2022_PROGRAM_ID);

  const mints = [...new Set(rows.map((row) => row.mint))];
  const [prices, meta] = await Promise.all([fetchPrices(mints), fetchTokenMeta(mints)]);

  const tokens: ScanToken[] = [];
  const empty: { account: string; programId: string }[] = [];

  rows.forEach((row, index) => {
    const price = prices[row.mint];
    const info = meta[row.mint];
    const emptyAccount = row.amountRaw === "0";
    if (emptyAccount) empty.push({ account: row.account, programId: row.programId });
    const usd = price ? roundUsd(row.uiAmount * price.usdPrice) : null;
    const dead = !emptyAccount && (!price || (price.liquidity ?? 0) < 500);
    const dust = !emptyAccount && row.mint !== USDC_MINT && (dead || (usd !== null && usd > 0 && usd < DUST_USD_MAX));
    tokens.push({
      mint: row.mint,
      account: row.account,
      programId: row.programId,
      symbol: info?.symbol ?? (row.mint === USDC_MINT ? "USDC" : row.mint.slice(0, 4)),
      name: info?.name ?? (row.mint === USDC_MINT ? "USD Coin" : `${row.mint.slice(0, 4)}…${row.mint.slice(-4)}`),
      icon: info?.icon ?? null,
      decimals: info?.decimals || row.decimals,
      amountRaw: row.amountRaw,
      uiAmount: row.uiAmount,
      usd,
      priceUsd: price?.usdPrice ?? null,
      liquidity: price?.liquidity ?? null,
      dust,
      dead,
      empty: emptyAccount,
      color: COLORS[index % COLORS.length],
    });
  });

  const dustUsd = roundUsd(
    tokens.filter((token) => token.dust && !token.dead && token.usd).reduce((sum, token) => sum + (token.usd ?? 0), 0),
  );

  return {
    wallet,
    demo: false,
    tokensFound: tokens.filter((token) => !token.empty).length,
    dustUsd,
    rentSol: rentSol(empty.length, TOKEN_ACCOUNT_RENT_LAMPORTS),
    emptyAccounts: empty.length,
    tokens: tokens.filter((token) => token.dust || token.empty),
    empty,
  };
}
