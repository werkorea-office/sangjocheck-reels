import "server-only";
import { sql } from "./db";

export interface Limit {
  key: string; // 예: "ip:1.2.3.4:create" / "dev:uuid:create"
  windowSeconds: number;
  max: number;
}

/** 모든 한도를 통과하면 true. 하나라도 넘으면 false */
export async function allow(limits: Limit[]): Promise<boolean> {
  for (const l of limits) {
    const [row] = await sql<{ ok: boolean }[]>`select hit_rate_limit(${l.key}, ${l.windowSeconds}, ${l.max}) as ok`;
    if (!row?.ok) return false;
  }
  return true;
}

export function clientIp(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for");
  return (fwd?.split(",")[0] ?? headers.get("x-real-ip") ?? "unknown").trim();
}
