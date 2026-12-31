import { fail, json, requireUser } from "@/lib/http";
import { getCard, loadCard, saveCard } from "@/lib/store";
import { getVibed } from "@/lib/vibed/client";
import { sql } from "@/lib/db";

export async function GET() {
  const session = await requireUser();
  if (session instanceof Response) return session;
  const card = await getCard(session.wallet);
  if (!card) return json({ card: null, transactions: [], codes: [] });
  const vibed = getVibed();
  try {
    const live = await vibed.getCard(card.id);
    await saveCard(session.wallet, {
      id: card.id,
      status: live.status,
      last4: live.last4 ?? card.last4,
      expiry: live.expiry ?? card.expiry,
      balance_usd: live.balance_usd ?? Number(card.balance_usd),
      activation_pending: live.activation_pending ?? false,
      frozen: live.frozen ?? false,
      first_topup_done: card.first_topup_done,
      livemode: vibed.livemode,
      wallet_method: live.wallet_method ?? card.wallet_method,
      network: live.network ?? card.network,
    });
    const transactions = await vibed.transactions(card.id);
    const codes = await vibed.codes(card.id);
    return json({
      card: {
        id: card.id,
        status: live.status,
        last4: live.last4 ?? card.last4,
        expiry: live.expiry ?? card.expiry,
        balanceUsd: live.balance_usd ?? Number(card.balance_usd),
        activationPending: live.activation_pending ?? false,
        frozen: live.frozen ?? false,
        spendLimitUsd: card.spend_limit_usd === null ? null : Number(card.spend_limit_usd),
        network: live.network ?? card.network,
        mode: vibed.mode,
      },
      transactions,
      codes: codes.codes,
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not load the virtual card.", 502);
  }
}

export async function POST(request: Request) {
  const session = await requireUser();
  if (session instanceof Response) return session;
  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    confirm?: boolean;
    spendLimitUsd?: number | null;
    amountUsd?: number;
  };
  const card = await getCard(session.wallet);
  const vibed = getVibed();

  if (body.action === "issue") {
    try {
      const result = await loadCard(session.wallet, Math.max(10, Number(body.amountUsd ?? 10)), session.demo);
      return json(result);
    } catch (error) {
      return fail(error instanceof Error ? error.message : "Could not issue the virtual card.");
    }
  }

  if (!card) return fail("Issue a virtual card first.", 404, "CARD_NOT_FOUND");

  if (body.action === "reveal") {
    if (!body.confirm) return fail("Confirm before showing card details.");
    try {
      const details = await vibed.getCard(card.id, true);
      return json({
        number: details.number ?? null,
        cvv: details.cvv ?? null,
        expiry: details.expiry ?? null,
        billingAddress: details.billing_address ?? null,
        detailsUrl: details.details_url ?? null,
        name: details.name ?? null,
      });
    } catch (error) {
      const err = error as Error & { status?: number; code?: string };
      return fail(err.message, err.status ?? 502, err.code);
    }
  }

  if (body.action === "freeze" || body.action === "unfreeze") {
    try {
      const updated = await vibed.freeze(card.id, body.action === "freeze");
      await saveCard(session.wallet, {
        id: card.id,
        status: updated.status,
        frozen: body.action === "freeze",
        balance_usd: Number(card.balance_usd),
        first_topup_done: card.first_topup_done,
        livemode: vibed.livemode,
      });
      return json({ frozen: body.action === "freeze" });
    } catch (error) {
      return fail(error instanceof Error ? error.message : "Could not update freeze state.", 502);
    }
  }

  if (body.action === "limit") {
    const value = body.spendLimitUsd;
    if (value !== null && value !== undefined) {
      if (!Number.isFinite(value) || value < 1 || value > 10000) {
        return fail("Spend limit must be between $1 and $10,000.");
      }
    }
    await sql("update cards set spend_limit_usd = $2, updated_at = now() where id = $1", [
      card.id,
      value ?? null,
    ]);
    return json({
      spendLimitUsd: value ?? null,
      note: "Vibed does not expose a per-card limit endpoint. DustCard stores your limit and shows the published card caps: $10,000 per payment and $300,000 per month.",
    });
  }

  if (body.action === "wallet") {
    try {
      return json(await vibed.walletCode(card.id));
    } catch (error) {
      const err = error as Error & { status?: number; code?: string };
      return fail(err.message, err.status ?? 502, err.code);
    }
  }

  if (body.action === "simulate" && session.demo && vibed.simulatePurchase) {
    await vibed.simulatePurchase(card.id, "Coffee shop", 3.5);
    await saveCard(session.wallet, {
      id: card.id,
      status: card.status,
      balance_usd: Math.max(0, Number(card.balance_usd) - 3.5),
      first_topup_done: card.first_topup_done,
    });
    return json({ ok: true });
  }

  return fail("Unknown card action.");
}
