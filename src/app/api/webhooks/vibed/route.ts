import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import { fail, json } from "@/lib/http";
import { addActivity, saveCard } from "@/lib/store";
import { verifyVibedSignature } from "@/lib/webhook";

export async function POST(request: Request) {
  const raw = await request.text();
  if (!process.env.VIBED_WEBHOOK_SECRET) {
    return fail("Webhook secret is not configured.", 503, "WEBHOOK_UNAVAILABLE");
  }
  const ok = verifyVibedSignature(raw, request.headers.get("x-vibed-signature"));
  if (!ok) return fail("Invalid webhook signature.", 401, "UNAUTHORIZED");

  let event: {
    id?: string;
    type?: string;
    data?: {
      card_id?: string;
      client_ref?: string;
      amount_usd?: number;
      description?: string;
      status?: string;
    };
  };
  try {
    event = JSON.parse(raw) as typeof event;
  } catch {
    return fail("Webhook body must be JSON.");
  }

  const id = event.id ?? randomUUID();
  const seen = await sql("select id from webhook_events where id = $1", [id]);
  if (seen.length > 0) return json({ ok: true, duplicate: true });
  await sql("insert into webhook_events (id, type, payload) values ($1, $2, $3::jsonb)", [
    id,
    event.type ?? "unknown",
    raw,
  ]);

  const wallet = event.data?.client_ref;
  const cardId = event.data?.card_id;
  if (wallet && event.type === "card.transaction") {
    const amount = Number(event.data?.amount_usd ?? 0);
    await addActivity(
      wallet,
      "purchase",
      "Card purchase",
      event.data?.description ?? "Card purchase",
      amount,
      null,
    );
    if (cardId) {
      await sql(
        "update cards set balance_usd = greatest(0, balance_usd + $2), updated_at = now() where id = $1 and wallet = $3",
        [cardId, amount, wallet],
      );
    }
  }
  if (wallet && cardId && event.type === "topup.completed") {
    await saveCard(wallet, {
      id: cardId,
      status: "active",
      first_topup_done: true,
      activation_pending: false,
    });
  }
  return json({ ok: true });
}
