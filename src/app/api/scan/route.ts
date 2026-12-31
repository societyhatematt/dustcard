import { fail, json, requireUser } from "@/lib/http";
import { scanWallet } from "@/lib/scan";

export async function GET() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  try {
    const scan = await scanWallet(user.wallet, user.demo);
    return json(scan);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Scan failed.", 502, "SCAN_FAILED");
  }
}
