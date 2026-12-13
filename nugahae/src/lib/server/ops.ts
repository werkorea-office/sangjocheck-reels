import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

export const OPS_COOKIE = "ops";
export function opsToken(): string | null {
  const p = process.env.OPS_PASSWORD;
  return p ? createHash("sha256").update(`woori-ops:${p}`).digest("hex") : null;
}
export function opsOk(v: string | undefined): boolean {
  const t = opsToken();
  if (!t || !v || v.length !== t.length) return false;
  return timingSafeEqual(Buffer.from(v), Buffer.from(t));
}
