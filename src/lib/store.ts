import { randomUUID } from "node:crypto";
import {
  DEMO_EMAIL,
  DEMO_PHONE,
  DEMO_WALLET,
  FIRST_TOPUP_MIN_USD,
  LATER_TOPUP_MIN_USD,
  topupFeePercent,
} from "./config";
import { sql } from "./db";
import { affordableTopup, firstCardTotal, roundUsd, topupCharge } from "./money";
import { getVibed } from "./vibed/client";

export type UserRow = {
  wallet: string;
  email: string | null;
  phone: string | null;
  display_name: string | null;
  auto_sweep: boolean;
  jar_usd: string | number;
  demo: boolean;
  promo_dismissed: boolean;
  card_ready_seen: boolean;
};

export type CardRow = {
  id: string;
  wallet: string;
  client_ref: string;
  status: string;
  last4: string | null;
  expiry: string | null;
  balance_usd: string | number;
  activation_pending: boolean;
  frozen: boolean;
  first_topup_done: boolean;
  livemode: boolean;
  wallet_method: string | null;
  spend_limit_usd: string | number | null;
  network: string | null;
};

export type ActivityRow = {
  id: string;
  kind: string;
  title: string;
  detail: string | null;
  amount_usd: string | number | null;
  amount_sol: string | number | null;
  created_at: string;
};

export async function ensureUser(wallet: string, demo: boolean): Promise<UserRow> {
  await sql(
    `insert into users (wallet, demo, email, phone, display_name)
     values ($1, $2, $3, $4, $5)
     on conflict (wallet) do nothing`,
    [wallet, demo, demo ? DEMO_EMAIL : null, demo ? DEMO_PHONE : null, demo ? "Demo wallet" : null],
  );
  const rows = await sql<UserRow>("select * from users where wallet = $1", [wallet]);
  return rows[0];
}

export async function addActivity(
  wallet: string,
  kind: string,
  title: string,
  detail: string | null,
  amountUsd: number | null,
  amountSol: number | null,
): Promise<void> {
  await sql(
    `insert into activity (id, wallet, kind, title, detail, amount_usd, amount_sol)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [randomUUID(), wallet, kind, title, detail, amountUsd, amountSol],
  );
}

export async function getCard(wallet: string): Promise<CardRow | null> {
  const rows = await sql<CardRow>(
    "select * from cards where wallet = $1 order by updated_at desc limit 1",
    [wallet],
  );
  return rows[0] ?? null;
}

export async function saveCard(wallet: string, card: {
  id: string;
  status: string;
  last4?: string | null;
  expiry?: string | null;
  balance_usd?: number;
  activation_pending?: boolean;
  frozen?: boolean;
  first_topup_done?: boolean;
  livemode?: boolean;
  wallet_method?: string | null;
  network?: string | null;
}): Promise<void> {
  const existing = await sql<{ id: string }>("select id from cards where id = $1", [card.id]);
  if (existing.length === 0) {
    await sql(
      `insert into cards (id, wallet, client_ref, status, last4, expiry, balance_usd, activation_pending, frozen, first_topup_done, livemode, wallet_method, network, updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13, now())`,
      [
        card.id,
        wallet,
        wallet,
        card.status,
        card.last4 ?? null,
        card.expiry ?? null,
        card.balance_usd ?? 0,
        card.activation_pending ?? false,
        card.frozen ?? false,
        card.first_topup_done ?? false,
        card.livemode ?? false,
        card.wallet_method ?? null,
        card.network ?? null,
      ],
    );
    return;
  }
  await sql(
    `update cards set
       status = $2,
       last4 = coalesce($3, last4),
       expiry = coalesce($4, expiry),
       balance_usd = coalesce($5, balance_usd),
       activation_pending = coalesce($6, activation_pending),
       frozen = coalesce($7, frozen),
       first_topup_done = first_topup_done or $8,
       livemode = coalesce($9, livemode),
       wallet_method = coalesce($10, wallet_method),
       network = coalesce($11, network),
       updated_at = now()
     where id = $1 and wallet = $12`,
    [
      card.id,
      card.status,
      card.last4 ?? null,
      card.expiry ?? null,
      card.balance_usd ?? null,
      card.activation_pending ?? null,
      card.frozen ?? null,
      card.first_topup_done ?? false,
      card.livemode ?? null,
      card.wallet_method ?? null,
      card.network ?? null,
      wallet,
    ],
  );
}

export async function listActivity(wallet: string): Promise<ActivityRow[]> {
  return sql<ActivityRow>(
    "select id, kind, title, detail, amount_usd, amount_sol, created_at from activity where wallet = $1 order by created_at desc limit 40",
    [wallet],
  );
}

export async function resetDemo(wallet: string): Promise<void> {
  await sql("delete from activity where wallet = $1", [wallet]);
  await sql("delete from sweeps where wallet = $1", [wallet]);
  await sql("delete from cards where wallet = $1", [wallet]);
  await sql("delete from demo_swept where wallet = $1", [wallet]);
  await sql("delete from users where wallet = $1", [wallet]);
  await sql("delete from mock_vibed where key = 'state'");
  await ensureUser(wallet, true);
}

export async function claimSignatures(wallet: string, signatures: string[]): Promise<void> {
  const claimed: string[] = [];
  try {
    for (const signature of signatures) {
      await sql("insert into used_signatures (signature, wallet) values ($1, $2)", [signature, wallet]);
      claimed.push(signature);
    }
  } catch {
    await releaseSignatures(claimed);
    throw new Error("That sweep signature was already recorded.");
  }
}

export async function releaseSignatures(signatures: string[]): Promise<void> {
  for (const signature of signatures) {
    await sql("delete from used_signatures where signature = $1", [signature]);
  }
}

export async function demoRentAlreadyCredited(wallet: string): Promise<boolean> {
  const rows = await sql<{ id: string }>(
    "select id from activity where wallet = $1 and kind = 'rent' limit 1",
    [wallet],
  );
  return rows.length > 0;
}

export async function markDemoSwept(wallet: string, mints: string[]): Promise<void> {
  for (const mint of mints) {
    await sql(
      "insert into demo_swept (wallet, mint) values ($1, $2) on conflict do nothing",
      [wallet, mint],
    );
  }
}

export async function creditJar(wallet: string, usd: number): Promise<number> {
  const rows = await sql<{ jar_usd: string | number }>(
    "update users set jar_usd = jar_usd + $2, updated_at = now() where wallet = $1 returning jar_usd",
    [wallet, roundUsd(usd)],
  );
  return Number(rows[0]?.jar_usd ?? 0);
}

export async function claimJar(wallet: string, minimum: number): Promise<number | null> {
  const rows = await sql<{ claimed: string | number }>(
    `with prev as (
       select wallet, jar_usd
       from users
       where wallet = $1 and jar_usd >= $2
       for update
     )
     update users
     set jar_usd = 0, updated_at = now()
     from prev
     where users.wallet = prev.wallet
     returning prev.jar_usd as claimed`,
    [wallet, minimum],
  );
  if (!rows[0]) return null;
  return Number(rows[0].claimed);
}

export async function debitJar(wallet: string, amount: number): Promise<boolean> {
  const rows = await sql<{ jar_usd: string | number }>(
    `update users
     set jar_usd = jar_usd - $2, updated_at = now()
     where wallet = $1 and jar_usd >= $2
     returning jar_usd`,
    [wallet, roundUsd(amount)],
  );
  return rows.length > 0;
}

export async function restoreJar(wallet: string, amount: number): Promise<void> {
  await sql(
    "update users set jar_usd = jar_usd + $2, updated_at = now() where wallet = $1",
    [wallet, roundUsd(amount)],
  );
}

export async function recordSweep(input: {
  wallet: string;
  tokenCount: number;
  usd: number;
  rentSol: number;
  signatures: string[];
  demo: boolean;
}): Promise<{ jarUsd: number; toppedUp: number; cardBalance: number | null; cardReady: boolean }> {
  const user = await ensureUser(input.wallet, input.demo);
  const usd = roundUsd(input.usd);
  await sql(
    "insert into sweeps (id, wallet, token_count, usd, rent_sol, signatures) values ($1,$2,$3,$4,$5,$6)",
    [randomUUID(), input.wallet, input.tokenCount, usd, input.rentSol, JSON.stringify(input.signatures)],
  );
  await addActivity(input.wallet, "sweep", "Swept", `${input.tokenCount} token${input.tokenCount === 1 ? "" : "s"}`, usd, null);
  if (input.rentSol > 0) {
    await addActivity(input.wallet, "rent", "Rent reclaimed", null, null, input.rentSol);
  }

  await creditJar(input.wallet, usd);
  let toppedUp = 0;
  let cardReady = false;

  if (user.auto_sweep) {
    for (let step = 0; step < 4; step += 1) {
      const loaded = await fundCardFromJar(input.wallet, input.demo);
      if (!loaded) break;
      toppedUp = roundUsd(toppedUp + loaded.amountUsd);
      cardReady = cardReady || loaded.cardReady;
    }
  }

  const freshUser = await sql<{ jar_usd: string | number }>("select jar_usd from users where wallet = $1", [input.wallet]);
  const fresh = await getCard(input.wallet);
  return {
    jarUsd: Number(freshUser[0]?.jar_usd ?? 0),
    toppedUp,
    cardBalance: fresh ? Number(fresh.balance_usd) : null,
    cardReady,
  };
}

export async function fundCardFromJar(
  wallet: string,
  demo: boolean,
): Promise<{ amountUsd: number; feeUsd: number; issueUsd: number; debitedUsd: number; status: string; cardReady: boolean } | null> {
  const card = await getCard(wallet);
  const feePercent = topupFeePercent();
  const users = await sql<{ jar_usd: string | number }>("select jar_usd from users where wallet = $1", [wallet]);
  const jar = Number(users[0]?.jar_usd ?? 0);

  if (!card) {
    const plan = firstCardTotal(FIRST_TOPUP_MIN_USD, feePercent);
    if (jar < plan.totalUsd) return null;
    if (!(await debitJar(wallet, plan.totalUsd))) return null;
    try {
      const loaded = await loadCard(wallet, plan.topupUsd, demo);
      await addActivity(
        wallet,
        "issue",
        "Card issued",
        `Issue ${plan.issueUsd.toFixed(2)} + top-up ${plan.topupUsd.toFixed(2)} + fee ${plan.feeUsd.toFixed(2)}`,
        plan.totalUsd,
        null,
      );
      return { ...loaded, issueUsd: plan.issueUsd, debitedUsd: plan.totalUsd };
    } catch (error) {
      const issued = await getCard(wallet);
      if (!issued) await restoreJar(wallet, plan.totalUsd);
      else await restoreJar(wallet, roundUsd(plan.topupUsd + plan.feeUsd));
      throw error;
    }
  }

  if (!card.first_topup_done) {
    const fee = topupCharge(FIRST_TOPUP_MIN_USD, feePercent);
    if (jar < fee.chargedUsd) return null;
    if (!(await debitJar(wallet, fee.chargedUsd))) return null;
    try {
      const loaded = await loadCard(wallet, fee.amountUsd, demo);
      return { ...loaded, issueUsd: 0, debitedUsd: fee.chargedUsd };
    } catch (error) {
      await restoreJar(wallet, fee.chargedUsd);
      throw error;
    }
  }

  const plan = affordableTopup(jar, feePercent, LATER_TOPUP_MIN_USD);
  if (!plan) return null;
  if (!(await debitJar(wallet, plan.chargedUsd))) return null;
  try {
    const loaded = await loadCard(wallet, plan.amountUsd, demo);
    return { ...loaded, issueUsd: 0, debitedUsd: plan.chargedUsd };
  } catch (error) {
    await restoreJar(wallet, plan.chargedUsd);
    throw error;
  }
}

export async function loadCard(
  wallet: string,
  amountUsd: number,
  demo: boolean,
): Promise<{ amountUsd: number; feeUsd: number; status: string; cardReady: boolean }> {
  const user = await ensureUser(wallet, demo);
  let card = await getCard(wallet);
  const vibed = getVibed();
  if (!card) {
    if (!user.email || !user.phone) {
      throw new Error("Add an email and mobile number before issuing a virtual card.");
    }
    const issued = await vibed.issueCard({
      email: user.email,
      phone: user.phone,
      name: user.display_name ?? "DustCard",
      client_ref: wallet,
    });
    await saveCard(wallet, {
      id: issued.id,
      status: issued.status,
      last4: issued.last4 ?? null,
      balance_usd: issued.balance_usd ?? 0,
      activation_pending: issued.activation_pending ?? true,
      wallet_method: issued.wallet_method ?? "link",
      livemode: vibed.livemode,
      network: issued.network ?? null,
    });
    card = await getCard(wallet);
  }
  if (!card) throw new Error("Virtual card is not ready yet.");
  const min = card.first_topup_done ? LATER_TOPUP_MIN_USD : FIRST_TOPUP_MIN_USD;
  if (amountUsd < min) {
    throw new Error(`Top-up must be at least $${min.toFixed(2)}.`);
  }
  const fee = topupCharge(amountUsd, topupFeePercent());
  const topup = await vibed.topup(card.id, fee.amountUsd);
  const refreshed = await vibed.getCard(card.id);
  const first = !card.first_topup_done;
  await saveCard(wallet, {
    id: card.id,
    status: refreshed.status,
    last4: refreshed.last4 ?? card.last4,
    expiry: refreshed.expiry ?? card.expiry,
    balance_usd: refreshed.balance_usd ?? Number(card.balance_usd) + fee.amountUsd,
    activation_pending: refreshed.activation_pending ?? false,
    frozen: refreshed.frozen ?? false,
    first_topup_done: true,
    livemode: vibed.livemode,
    wallet_method: refreshed.wallet_method ?? card.wallet_method,
    network: refreshed.network ?? card.network,
  });
  await addActivity(wallet, "topup", "Card topped up", `Fee ${fee.feeUsd.toFixed(2)} USD`, fee.amountUsd, null);
  if (first) await sql("update users set card_ready_seen = false where wallet = $1", [wallet]);
  return {
    amountUsd: fee.amountUsd,
    feeUsd: fee.feeUsd,
    status: topup.status,
    cardReady: first,
  };
}

export async function leaderboard(): Promise<{ wallet: string; usd: number; sweeps: number }[]> {
  const rows = await sql<{ wallet: string; usd: string; sweeps: string }>(
    `select wallet, coalesce(sum(usd),0) as usd, count(*) as sweeps
     from sweeps group by wallet order by sum(usd) desc limit 20`,
  );
  return rows.map((row) => ({
    wallet: row.wallet,
    usd: Number(row.usd),
    sweeps: Number(row.sweeps),
  }));
}

export { DEMO_WALLET };
