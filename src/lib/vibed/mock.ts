import { randomUUID } from "node:crypto";
import { sql } from "../db";
import type { VibedCard, VibedReveal, VibedTransaction, VibedWalletCode } from "./types";

type MockState = {
  cards: Record<string, VibedCard & { number: string; cvv: string; phone?: string }>;
  transactions: Record<string, VibedTransaction[]>;
  codes: Record<string, { code: string; kind: string; received_at: string }[]>;
};

async function load(): Promise<MockState> {
  const rows = await sql<{ value: MockState }>("select value from mock_vibed where key = 'state'");
  return rows[0]?.value ?? { cards: {}, transactions: {}, codes: {} };
}

async function save(state: MockState): Promise<void> {
  await sql(
    `insert into mock_vibed (key, value) values ('state', $1::jsonb)
     on conflict (key) do update set value = $1::jsonb`,
    [JSON.stringify(state)],
  );
}

function last4(number: string): string {
  return number.slice(-4);
}

export async function seedDemoCard(wallet: string, cardId: string): Promise<void> {
  const state = await load();
  if (state.cards[cardId]) return;
  state.cards[cardId] = {
    id: cardId,
    status: "active",
    type: "standard",
    wallet_method: "link",
    first_topup_min_usd: 10,
    client_ref: wallet,
    name: "DustCard",
    email: "judge@dustcard.demo",
    last4: "4821",
    expiry: "12/29",
    balance_usd: 14.2,
    frozen: false,
    activation_pending: false,
    number: "4281555512344821",
    cvv: "219",
    created_at: new Date().toISOString(),
  };
  state.transactions[cardId] = [
    {
      id: randomUUID(),
      description: "Sample purchase, Corner market",
      amount_usd: -4.2,
      status: "success",
      decline_reason: null,
      date: new Date().toISOString(),
    },
  ];
  await save(state);
}

export async function mockIssue(input: {
  email: string;
  phone: string;
  name: string;
  client_ref: string;
}): Promise<VibedCard> {
  const state = await load();
  const existing = Object.values(state.cards).find((card) => card.client_ref === input.client_ref);
  if (existing) return existing;
  const id = `pp_mock_${randomUUID().slice(0, 8)}`;
  const number = `4281${Math.floor(100000000000 + Math.random() * 899999999999)}`.slice(0, 16);
  const card: VibedCard & { number: string; cvv: string; phone?: string } = {
    id,
    status: "active",
    type: "standard",
    wallet_method: "link",
    first_topup_min_usd: 10,
    client_ref: input.client_ref,
    name: input.name,
    email: input.email,
    phone: input.phone,
    last4: input.client_ref === "7xKpDustCardDemo1111111111111119fQ2" ? "4821" : last4(number),
    expiry: "12/29",
    balance_usd: 0,
    frozen: false,
    activation_pending: true,
    number,
    cvv: String(100 + Math.floor(Math.random() * 899)),
    created_at: new Date().toISOString(),
  };
  state.cards[id] = card;
  state.transactions[id] = [];
  await save(state);
  return card;
}

export async function mockGet(id: string, reveal = false): Promise<VibedCard & VibedReveal> {
  const state = await load();
  const card = state.cards[id];
  if (!card) {
    const error = new Error("No such card on your account.") as Error & { status: number; code: string };
    error.status = 404;
    error.code = "CARD_NOT_FOUND";
    throw error;
  }
  if (reveal && card.activation_pending) {
    const error = new Error("The card isn't switched on yet.") as Error & { status: number; code: string };
    error.status = 409;
    error.code = "CARD_NOT_ACTIVE";
    throw error;
  }
  if (!reveal) {
    const rest = { ...card };
    delete (rest as { number?: string }).number;
    delete (rest as { cvv?: string }).cvv;
    return rest;
  }
  return {
    ...card,
    billing_address: "1 Market Street, San Francisco, CA 94105, US",
  };
}

export async function mockTopup(id: string, amount: number): Promise<{ status: string; amount_usd: number }> {
  const state = await load();
  const card = state.cards[id];
  if (!card) throw Object.assign(new Error("No such card on your account."), { status: 404, code: "CARD_NOT_FOUND" });
  card.balance_usd = Number(card.balance_usd ?? 0) + amount;
  card.activation_pending = false;
  card.status = "active";
  state.transactions[id] = [
    {
      id: randomUUID(),
      description: "Top-up",
      amount_usd: amount,
      status: "success",
      decline_reason: null,
      date: new Date().toISOString(),
    },
    ...(state.transactions[id] ?? []),
  ];
  await save(state);
  return { status: "completed", amount_usd: amount };
}

export async function mockTransactions(id: string): Promise<VibedTransaction[]> {
  const state = await load();
  return state.transactions[id] ?? [];
}

export async function mockFreeze(id: string, frozen: boolean): Promise<VibedCard> {
  const state = await load();
  const card = state.cards[id];
  if (!card) throw Object.assign(new Error("No such card on your account."), { status: 404, code: "CARD_NOT_FOUND" });
  card.frozen = frozen;
  card.status = frozen ? "frozen" : "active";
  await save(state);
  return card;
}

export async function mockWalletCode(id: string): Promise<VibedWalletCode> {
  const card = await mockGet(id);
  if (card.activation_pending) {
    throw Object.assign(new Error("The card isn't switched on yet."), { status: 409, code: "CARD_NOT_ACTIVE" });
  }
  return { id, status: "manual" };
}

export async function mockCodes(id: string): Promise<{ codes: { code: string; kind: string; received_at: string }[] }> {
  const state = await load();
  return { codes: state.codes[id] ?? [] };
}

export async function mockPurchase(id: string, merchant: string, amount: number): Promise<void> {
  const state = await load();
  const card = state.cards[id];
  if (!card) return;
  if (card.frozen) {
    state.transactions[id] = [
      {
        id: randomUUID(),
        description: merchant,
        amount_usd: -amount,
        status: "declined",
        decline_reason: "frozen",
        date: new Date().toISOString(),
      },
      ...(state.transactions[id] ?? []),
    ];
  } else {
    card.balance_usd = Math.max(0, Number(card.balance_usd ?? 0) - amount);
    state.transactions[id] = [
      {
        id: randomUUID(),
        description: merchant,
        amount_usd: -amount,
        status: "success",
        decline_reason: null,
        date: new Date().toISOString(),
      },
      ...(state.transactions[id] ?? []),
    ];
  }
  await save(state);
}
