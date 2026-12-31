import { createHmac, timingSafeEqual } from "node:crypto";
import { vibedWebhookSecret } from "./config";

export function verifyVibedSignature(rawBody: string, signature: string | null): boolean {
  const secret = vibedWebhookSecret();
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const left = Buffer.from(expected);
  const right = Buffer.from(signature);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
