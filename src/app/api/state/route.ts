import { topupFeePercent, vibedMode } from "@/lib/config";
import { json, requireUser } from "@/lib/http";
import { getCard, listActivity } from "@/lib/store";
import { sql } from "@/lib/db";
import { jarPlan } from "@/lib/money";
import type { UserRow } from "@/lib/store";

export async function GET() {
  const session = await requireUser();
  if (session instanceof Response) return session;
  const users = await sql<UserRow>("select * from users where wallet = $1", [session.wallet]);
  const user = users[0];
  const card = await getCard(session.wallet);
  const activity = await listActivity(session.wallet);
  const feePercent = topupFeePercent();
  const plan = jarPlan({
    jarUsd: Number(user.jar_usd),
    hasCard: Boolean(card?.first_topup_done),
    feePercent,
  });
  return json({
    wallet: session.wallet,
    demo: session.demo,
    mode: vibedMode(),
    feePercent,
    jarThreshold: plan.targetUsd,
    jarPlan: plan,
    walletAddAvailable: false,
    user: {
      email: user.email,
      phone: user.phone,
      displayName: user.display_name,
      autoSweep: user.auto_sweep,
      jarUsd: Number(user.jar_usd),
      promoDismissed: user.promo_dismissed,
      cardReadySeen: user.card_ready_seen,
    },
    card: card
      ? {
          id: card.id,
          status: card.status,
          last4: card.last4,
          expiry: card.expiry,
          balanceUsd: Number(card.balance_usd),
          activationPending: card.activation_pending,
          frozen: card.frozen,
          firstTopupDone: card.first_topup_done,
          livemode: card.livemode,
          walletMethod: card.wallet_method,
          spendLimitUsd: card.spend_limit_usd === null ? null : Number(card.spend_limit_usd),
          network: card.network,
        }
      : null,
    activity: activity.map((row) => ({
      id: row.id,
      kind: row.kind,
      title: row.title,
      detail: row.detail,
      amountUsd: row.amount_usd === null ? null : Number(row.amount_usd),
      amountSol: row.amount_sol === null ? null : Number(row.amount_sol),
      createdAt: row.created_at,
    })),
  });
}
