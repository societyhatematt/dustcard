import { json, requireUser } from "@/lib/http";
import { sql } from "@/lib/db";

export async function GET() {
  const session = await requireUser();
  if (session instanceof Response) return session;
  const rows = await sql<{ usd: string }>(
    "select coalesce(sum(usd),0) as usd from sweeps where wallet = $1",
    [session.wallet],
  );
  return json({
    usd: Number(rows[0]?.usd ?? 0),
    text: "I turned my dead bags into card money with DustCard.",
  });
}
