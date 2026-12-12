import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureLedger, allow, clientIp } from "@/lib/ledger";

export const dynamic = "force-dynamic";
const bad = (m, s = 400) => NextResponse.json({ error: m }, { status: s });

// 부고장 방명록 — 가입 없이 이름과 한마디만
export async function GET(request) {
  await ensureLedger();
  const id = String(new URL(request.url).searchParams.get("id") || "").slice(0, 80);
  if (!id) return bad("부고를 찾을 수 없습니다.");
  const rows = await prisma.$queryRawUnsafe("SELECT id, name, msg, created_at FROM bugo_guestbook WHERE bugo_id=$1 AND hidden=false ORDER BY created_at DESC LIMIT 300", id);
  return NextResponse.json({ rows });
}
export async function POST(request) {
  await ensureLedger();
  const b = await request.json().catch(() => ({}));
  const id = String(b.id || "").slice(0, 80);
  const name = String(b.name || "").replace(/\s+/g, " ").trim().slice(0, 20);
  const msg = String(b.msg || "").replace(/\s+/g, " ").trim().slice(0, 200);
  if (!id || !name || !msg) return bad("이름과 한마디를 적어 주세요.");
  if (/https?:|www\.|\.com|\.kr|\d{3,4}-?\d{4}/i.test(name + msg)) return bad("링크나 전화번호는 남길 수 없습니다.");
  const ip = clientIp(request.headers);
  if (!(await allow([[`gb:${ip}:${id}`, 86400, 5], [`gb:${ip}`, 86400, 30]]))) return bad("잠시 후 다시 남겨 주세요.", 429);
  await prisma.$executeRawUnsafe("INSERT INTO bugo_guestbook (bugo_id, name, msg) VALUES ($1,$2,$3)", id, name, msg);
  return NextResponse.json({ ok: true });
}
