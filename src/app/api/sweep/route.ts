import { requireUser } from "@/lib/http";
import { handleSweep } from "@/lib/sweep-handler";

export async function POST(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const body = (await request.json().catch(() => ({}))) as {
    signatures?: string[];
    mints?: string[];
  };
  return handleSweep(user, body);
}
