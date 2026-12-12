import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureLedger, newToken, cleanRows, allow, clientIp } from "@/lib/ledger";

export const dynamic = "force-dynamic";
const bad = (m, s = 400) => NextResponse.json({ error: m }, { status: s });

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
    let bugoId = null;
    if (b.bugoId) {
      // 부고장 발행자(수정 토큰 보유자)만 그 부고장의 방명록을 장부에 연결할 수 있다
      const [p] = await prisma.$queryRawUnsafe("SELECT id FROM bugo_publications WHERE id=$1 AND edit_token=$2", String(b.bugoId).slice(0, 40), String(b.bugoToken || "").slice(0, 60));
      if (!p) return bad("부고장 확인에 실패했습니다.", 403);
      const [ex] = await prisma.$queryRawUnsafe("SELECT token FROM bugo_ledger WHERE bugo_id=$1", p.id);
      if (ex) return NextResponse.json({ token: ex.token });
      bugoId = p.id;
    }
    const token = newToken();
    await prisma.$executeRawUnsafe("INSERT INTO bugo_ledger (token, title, bugo_id) VALUES ($1,$2,$3)", token, String(b.title || "조의금 장부").slice(0, 40), bugoId);
    return NextResponse.json({ token });
  }
  const [l] = await prisma.$queryRawUnsafe("SELECT bugo_id FROM bugo_ledger WHERE token=$1", String(b.token));
  if (!l) return bad("장부를 찾을 수 없습니다.", 404);
  if (b.rows) await prisma.$executeRawUnsafe("UPDATE bugo_ledger SET rows=$2::jsonb, updated_at=now() WHERE token=$1", b.token, JSON.stringify(cleanRows(b.rows)));
  if (b.title) await prisma.$executeRawUnsafe("UPDATE bugo_ledger SET title=$2 WHERE token=$1", b.token, String(b.title).slice(0, 40));
  if (b.hide && l.bugo_id) await prisma.$executeRawUnsafe("UPDATE bugo_guestbook SET hidden=NOT hidden WHERE id=$1 AND bugo_id=$2", Number(b.hide), l.bugo_id);
  return NextResponse.json({ ok: true });
}
