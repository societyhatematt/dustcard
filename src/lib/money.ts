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

export function firstCardTotal(topupUsd: number, feePercent: number, issueUsd = 20.1): {
  issueUsd: number;
  topupUsd: number;
  feeUsd: number;
  totalUsd: number;
} {
  const fee = topupCharge(topupUsd, feePercent);
  return {
    issueUsd: roundUsd(issueUsd),
    topupUsd: fee.amountUsd,
    feeUsd: fee.feeUsd,
    totalUsd: roundUsd(issueUsd + fee.chargedUsd),
  };
}

export function jarReadyToLoad(jarUsd: number, thresholdUsd: number, minimumUsd: number): boolean {
  return roundUsd(jarUsd) >= Math.max(thresholdUsd, minimumUsd);
}

export function laterTopupTotal(feePercent: number, minimumUsd = 9): {
  topupUsd: number;
  feeUsd: number;
  totalUsd: number;
} {
  const fee = topupCharge(minimumUsd, feePercent);
  return { topupUsd: fee.amountUsd, feeUsd: fee.feeUsd, totalUsd: fee.chargedUsd };
}

export function affordableTopup(jarUsd: number, feePercent: number, minimumUsd: number): {
  amountUsd: number;
  feeUsd: number;
  chargedUsd: number;
} | null {
  const jar = roundUsd(jarUsd);
  let amount = roundUsd(jar / (1 + feePercent / 100));
  for (let step = 0; step < 8; step += 1) {
    if (amount < minimumUsd) return null;
    const charge = topupCharge(amount, feePercent);
    if (charge.chargedUsd <= jar) return charge;
    amount = roundUsd(amount - 0.01);
  }
  return null;
}

export function jarPlan(input: {
  jarUsd: number;
  hasCard: boolean;
  feePercent: number;
  issueUsd?: number;
}): {
  kind: "first-card" | "topup";
  targetUsd: number;
  issueUsd: number;
  topupUsd: number;
  feeUsd: number;
  feePercent: number;
} {
  if (!input.hasCard) {
    const first = firstCardTotal(10, input.feePercent, input.issueUsd ?? 20.1);
    return {
      kind: "first-card",
      targetUsd: first.totalUsd,
      issueUsd: first.issueUsd,
      topupUsd: first.topupUsd,
      feeUsd: first.feeUsd,
      feePercent: input.feePercent,
    };
  }
  const later = laterTopupTotal(input.feePercent, 9);
  return {
    kind: "topup",
    targetUsd: later.totalUsd,
    issueUsd: 0,
    topupUsd: later.topupUsd,
    feeUsd: later.feeUsd,
    feePercent: input.feePercent,
  };
}
