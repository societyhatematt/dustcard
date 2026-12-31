import { sql } from "@/lib/db";
import { fail, json, requireUser } from "@/lib/http";

export async function POST(request: Request) {
  const session = await requireUser();
  if (session instanceof Response) return session;
  const body = (await request.json().catch(() => ({}))) as {
    email?: string;
    phone?: string;
    displayName?: string;
    autoSweep?: boolean;
    promoDismissed?: boolean;
    cardReadySeen?: boolean;
  };
  if (body.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) return fail("Enter a valid email.");
  if (body.phone && !/^\+[1-9]\d{7,14}$/.test(body.phone)) {
    return fail("Enter a mobile number in international format, e.g. +14155550123.");
  }
  await sql(
    `update users set
       email = coalesce($2, email),
       phone = coalesce($3, phone),
       display_name = coalesce($4, display_name),
       auto_sweep = coalesce($5, auto_sweep),
       promo_dismissed = coalesce($6, promo_dismissed),
       card_ready_seen = coalesce($7, card_ready_seen),
       updated_at = now()
     where wallet = $1`,
    [
      session.wallet,
      body.email ?? null,
      body.phone ?? null,
      body.displayName ?? null,
      body.autoSweep ?? null,
      body.promoDismissed ?? null,
      body.cardReadySeen ?? null,
    ],
  );
  return json({ ok: true });
}
