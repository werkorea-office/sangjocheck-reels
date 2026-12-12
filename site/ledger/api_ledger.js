import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureLedger, newToken, cleanRows, allow, clientIp } from "@/lib/ledger";

export const dynamic = "force-dynamic";
const bad = (m, s = 400) => NextResponse.json({ error: m }, { status: s });
const bugoIdOf = (v) => { const m = String(v || "").match(/bugo\/([^/?#\s]+)/); return (m ? m[1] : String(v || "").trim()).slice(0, 80) || null; };

// 상주 전용 조의금 장부 — 관리 링크(토큰)를 가진 사람만 열람·수정
export async function GET(request) {
  await ensureLedger();
  const t = new URL(request.url).searchParams.get("token") || "";
  const [l] = await prisma.$queryRawUnsafe("SELECT bugo_id, title, rows, updated_at FROM bugo_ledger WHERE token=$1", t);
  if (!l) return bad("장부를 찾을 수 없습니다. 관리 링크를 다시 확인해 주세요.", 404);
  const guest = l.bugo_id ? await prisma.$queryRawUnsafe("SELECT id, name, msg, hidden, created_at FROM bugo_guestbook WHERE bugo_id=$1 ORDER BY created_at DESC LIMIT 500", l.bugo_id) : [];
  return NextResponse.json({ ...l, guest });
}
export async function POST(request) {
  await ensureLedger();
  const b = await request.json().catch(() => ({}));
  if (!b.token) {
    if (!(await allow([[`lg:${clientIp(request.headers)}`, 86400, 10]]))) return bad("잠시 후 다시 해 주세요.", 429);
    const token = newToken();
    await prisma.$executeRawUnsafe("INSERT INTO bugo_ledger (token, title) VALUES ($1,$2)", token, String(b.title || "조의금 장부").slice(0, 40));
    return NextResponse.json({ token });
  }
  const [l] = await prisma.$queryRawUnsafe("SELECT bugo_id FROM bugo_ledger WHERE token=$1", String(b.token));
  if (!l) return bad("장부를 찾을 수 없습니다.", 404);
  if (b.rows) await prisma.$executeRawUnsafe("UPDATE bugo_ledger SET rows=$2::jsonb, updated_at=now() WHERE token=$1", b.token, JSON.stringify(cleanRows(b.rows)));
  if (b.title) await prisma.$executeRawUnsafe("UPDATE bugo_ledger SET title=$2 WHERE token=$1", b.token, String(b.title).slice(0, 40));
  if (b.bugo !== undefined && !l.bugo_id) {
    const id = bugoIdOf(b.bugo);
    try { await prisma.$executeRawUnsafe("UPDATE bugo_ledger SET bugo_id=$2 WHERE token=$1", b.token, id); }
    catch { return bad("이 부고장은 이미 다른 장부에 연결되어 있습니다."); }
  }
  if (b.hide && l.bugo_id) await prisma.$executeRawUnsafe("UPDATE bugo_guestbook SET hidden=NOT hidden WHERE id=$1 AND bugo_id=$2", Number(b.hide), l.bugo_id);
  return NextResponse.json({ ok: true });
}
