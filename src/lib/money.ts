export function roundUsd(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatUsd(value: number): string {
  return roundUsd(value).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
}

export function formatSol(value: number): string {
  return `${value.toFixed(3)} SOL`;
}

export function shortWallet(address: string): string {
  if (address.length < 10) return address;
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

export function rentSol(accountCount: number, lamports = 2_039_280): number {
  return (accountCount * lamports) / 1_000_000_000;
}

export function topupCharge(amountUsd: number, feePercent: number): {
  amountUsd: number;
  feeUsd: number;
  chargedUsd: number;
} {
  const amount = roundUsd(amountUsd);
  const feeUsd = roundUsd(amount * (feePercent / 100));
  return { amountUsd: amount, feeUsd, chargedUsd: roundUsd(amount + feeUsd) };
}

export function isDust(usd: number | null, hasRoute: boolean): boolean {
  if (!hasRoute) return true;
  if (usd === null) return true;
  return usd > 0 && usd < 5;
}
