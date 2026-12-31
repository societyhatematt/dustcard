import { json } from "@/lib/http";
import { leaderboard } from "@/lib/store";

export async function GET() {
  return json({ rows: await leaderboard() });
}
