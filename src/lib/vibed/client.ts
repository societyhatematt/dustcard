import { randomUUID } from "node:crypto";
import { VIBED_API, vibedApiKey, vibedMode } from "../config";
import {
  mockCodes,
  mockFreeze,
  mockGet,
  mockIssue,
  mockPurchase,
  mockTopup,
  mockTransactions,
  mockWalletCode,
  seedDemoCard,
} from "./mock";
import type { VibedCard, VibedReveal, VibedTransaction, VibedWalletCode } from "./types";

export type VibedAdapter = {
  mode: "live" | "sandbox" | "mock";
  livemode: boolean;
  seedDemoCard?: (wallet: string, cardId: string) => Promise<void>;
  issueCard: (input: { email: string; phone: string; name: string; client_ref: string }) => Promise<VibedCard>;
  getCard: (id: string, reveal?: boolean) => Promise<VibedCard & VibedReveal>;
  topup: (id: string, amount: number) => Promise<{ status: string; amount_usd: number }>;
  transactions: (id: string) => Promise<VibedTransaction[]>;
  freeze: (id: string, frozen: boolean) => Promise<VibedCard>;
  walletCode: (id: string) => Promise<VibedWalletCode>;
  codes: (id: string) => Promise<{ codes: { code: string; kind: string; received_at: string }[] }>;
  simulatePurchase?: (id: string, merchant: string, amount: number) => Promise<void>;
};

async function vibedFetch(path: string, init?: RequestInit): Promise<Response> {
  const key = vibedApiKey();
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${key}`);
  if (init?.method && init.method !== "GET") {
    headers.set("Content-Type", "application/json");
    if (!headers.has("Idempotency-Key")) headers.set("Idempotency-Key", randomUUID());
  }
  return fetch(`${VIBED_API}${path}`, { ...init, headers, cache: "no-store" });
}

async function readJson<T>(res: Response): Promise<T> {
  const body = (await res.json().catch(() => ({}))) as T & { error?: { code?: string; message?: string } };
  if (!res.ok) {
    const error = new Error(body.error?.message || `Vibed request failed (${res.status})`) as Error & {
      status: number;
      code: string;
    };
    error.status = res.status;
    error.code = body.error?.code || "VIBED_ERROR";
    throw error;
  }
  return body;
}

function liveAdapter(mode: "live" | "sandbox"): VibedAdapter {
  return {
    mode,
    livemode: mode === "live",
    async issueCard(input) {
      const res = await vibedFetch("/cards", {
        method: "POST",
        body: JSON.stringify({
          type: "standard",
          email: input.email,
          phone: input.phone,
          name: input.name,
          client_ref: input.client_ref,
        }),
      });
      const body = await readJson<{ card: VibedCard }>(res);
      return body.card;
    },
    async getCard(id, reveal = false) {
      const res = await vibedFetch(`/cards/${id}${reveal ? "?reveal=true" : ""}`);
      return readJson<VibedCard & VibedReveal>(res);
    },
    async topup(id, amount) {
      const res = await vibedFetch(`/cards/${id}/topup`, {
        method: "POST",
        body: JSON.stringify({ amount }),
      });
      return readJson<{ status: string; amount_usd: number }>(res);
    },
    async transactions(id) {
      const res = await vibedFetch(`/cards/${id}/transactions`);
      const body = await readJson<{ data: VibedTransaction[] }>(res);
      return body.data ?? [];
    },
    async freeze(id, frozen) {
      const res = await vibedFetch(`/cards/${id}/${frozen ? "freeze" : "unfreeze"}`, { method: "POST" });
      return readJson<VibedCard>(res);
    },
    async walletCode(id) {
      const res = await vibedFetch(`/cards/${id}/wallet-code`, { method: "POST" });
      return readJson<VibedWalletCode>(res);
    },
    async codes(id) {
      const res = await vibedFetch(`/cards/${id}/codes`);
      return readJson<{ codes: { code: string; kind: string; received_at: string }[] }>(res);
    },
  };
}

function mockAdapter(): VibedAdapter {
  return {
    mode: "mock",
    livemode: false,
    seedDemoCard,
    issueCard: mockIssue,
    getCard: mockGet,
    topup: mockTopup,
    transactions: mockTransactions,
    freeze: mockFreeze,
    walletCode: mockWalletCode,
    codes: mockCodes,
    simulatePurchase: mockPurchase,
  };
}

export function getVibed(): VibedAdapter {
  const mode = vibedMode();
  if (mode === "mock") return mockAdapter();
  return liveAdapter(mode);
}
