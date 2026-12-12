import { prisma } from "@/lib/prisma";
import { randomBytes } from "crypto";

// 부고 방명록 + 상주 전용 조의금 장부. 돈은 받거나 보내지 않고 기록만 한다.
let ready = false;
export async function ensureLedger() {
  if (ready) return;
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS bugo_guestbook (id SERIAL PRIMARY KEY, bugo_id TEXT NOT NULL, name TEXT NOT NULL, msg TEXT NOT NULL, hidden BOOLEAN DEFAULT false, created_at TIMESTAMPTZ DEFAULT now())`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS bugo_guestbook_bugo ON bugo_guestbook (bugo_id, created_at)`);
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS bugo_ledger (token TEXT PRIMARY KEY, bugo_id TEXT, title TEXT, rows JSONB NOT NULL DEFAULT '[]', updated_at TIMESTAMPTZ DEFAULT now(), created_at TIMESTAMPTZ DEFAULT now())`);
  await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS bugo_ledger_bugo ON bugo_ledger (bugo_id) WHERE bugo_id IS NOT NULL`);
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS rate_limits (key TEXT NOT NULL, window_start TIMESTAMPTZ NOT NULL, count INT NOT NULL DEFAULT 0, PRIMARY KEY (key, window_start))`);
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS ai_usage_daily (day DATE PRIMARY KEY, count INT NOT NULL DEFAULT 0)`);
  ready = true;
}
export const newToken = () => randomBytes(12).toString("base64url");

// 한도 하나라도 넘으면 false
export async function allow(limits) {
  for (const [key, sec, max] of limits) {
    const [r] = await prisma.$queryRawUnsafe(
      `INSERT INTO rate_limits (key, window_start, count) VALUES ($1, to_timestamp(floor(extract(epoch from now()) / $2) * $2), 1)
       ON CONFLICT (key, window_start) DO UPDATE SET count = rate_limits.count + 1 RETURNING count`, key, sec);
    if (r.count > max) return false;
  }
  return true;
}
// 하루 전체 AI 사용 한도
export async function aiDaily(max) {
  const r = await prisma.$queryRawUnsafe(
    `INSERT INTO ai_usage_daily (day, count) VALUES ((now() AT TIME ZONE 'Asia/Seoul')::date, 1)
     ON CONFLICT (day) DO UPDATE SET count = ai_usage_daily.count + 1 WHERE ai_usage_daily.count < $1 RETURNING count`, max);
  return r.length > 0;
}
export const clientIp = (h) => (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "unknown").trim();

const s = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
export function cleanRows(rows) {
  return (Array.isArray(rows) ? rows : []).slice(0, 2000).map((r) => {
    const a = Math.round(Number(String(r?.amount ?? "").replace(/[^\d]/g, "")) || 0);
    return { name: s(r?.name, 20), relation: s(r?.relation, 30), amount: a > 0 && a < 100000000 ? a : 0, memo: s(r?.memo, 60), uncertain: !!r?.uncertain };
  }).filter((r) => r.name || r.amount);
}
