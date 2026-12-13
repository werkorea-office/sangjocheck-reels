import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { randomBytes } from "crypto";
import { allow, clientIp } from "@/lib/ledger";

// 팀으로 함께 내는 부의금 — 참여자 이름과 인원만 모아 1인당 금액을 계산한다. 돈은 받거나 보내지 않는다
export const dynamic = "force-dynamic";
const bad = (m, s = 400) => NextResponse.json({ error: m }, { status: s });
const tok = (n) => randomBytes(n).toString("base64url");
const money = (v) => { const n = Math.round(Number(String(v ?? "").replace(/[^\d]/g, "")) || 0); return n > 0 && n <= 100000000 ? n : null; };
const txt = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
let ready = false;
async function ensure() {
  if (ready) return;
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS team_pool (token TEXT PRIMARY KEY, admin_key TEXT NOT NULL, title TEXT, per INT, target INT, holder TEXT, created_at TIMESTAMPTZ DEFAULT now())`);
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS team_pool_member (id SERIAL PRIMARY KEY, token TEXT NOT NULL, name TEXT NOT NULL, member_key TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT now())`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS team_pool_member_token ON team_pool_member (token)`);
  ready = true;
}
export async function GET(request) {
  await ensure();
  const t = new URL(request.url).searchParams.get("token") || "";
  const [p] = await prisma.$queryRawUnsafe("SELECT title, per, target, holder, created_at FROM team_pool WHERE token=$1", t);
  if (!p) return bad("모으기 링크를 찾을 수 없습니다.", 404);
  const members = await prisma.$queryRawUnsafe("SELECT id, name FROM team_pool_member WHERE token=$1 ORDER BY id LIMIT 300", t);
  return NextResponse.json({ ...p, members });
}
export async function POST(request) {
  await ensure();
  const b = await request.json().catch(() => ({}));
  const ip = clientIp(request.headers);
  if (b.action === "create") {
    if (!(await allow([[`tp:${ip}`, 86400, 20]]))) return bad("잠시 후 다시 해 주세요.", 429);
    const token = tok(9), key = tok(12);
    await prisma.$executeRawUnsafe("INSERT INTO team_pool (token, admin_key, title, per, target, holder) VALUES ($1,$2,$3,$4,$5,$6)", token, key, txt(b.title, 40) || "부의금 함께 내기", money(b.per), money(b.target), txt(b.holder, 20) || null);
    return NextResponse.json({ token, key });
  }
  const token = txt(b.token, 40);
  const [p] = await prisma.$queryRawUnsafe("SELECT admin_key FROM team_pool WHERE token=$1", token);
  if (!p) return bad("모으기 링크를 찾을 수 없습니다.", 404);
  if (b.action === "join") {
    const name = txt(b.name, 20);
    if (!name) return bad("이름을 적어 주세요.");
    if (/https?:|www\.|\d{3,4}-?\d{4}/i.test(name)) return bad("이름만 적어 주세요.");
    if (!(await allow([[`tpj:${ip}:${token}`, 86400, 15]]))) return bad("잠시 후 다시 해 주세요.", 429);
    const [{ c }] = await prisma.$queryRawUnsafe("SELECT COUNT(*)::int c FROM team_pool_member WHERE token=$1", token);
    if (c >= 300) return bad("참여 인원이 가득 찼습니다.");
    const key = tok(9);
    const [r] = await prisma.$queryRawUnsafe("INSERT INTO team_pool_member (token, name, member_key) VALUES ($1,$2,$3) RETURNING id", token, name, key);
    return NextResponse.json({ id: r.id, key });
  }
  if (b.action === "leave") {
    await prisma.$executeRawUnsafe("DELETE FROM team_pool_member WHERE id=$1 AND token=$2 AND (member_key=$3 OR $4)", Number(b.id), token, txt(b.key, 40), txt(b.admin, 40) === p.admin_key);
    return NextResponse.json({ ok: true });
  }
  if (b.action === "edit") {
    if (txt(b.admin, 40) !== p.admin_key) return bad("만든 사람만 바꿀 수 있습니다.", 403);
    await prisma.$executeRawUnsafe("UPDATE team_pool SET title=$2, per=$3, target=$4, holder=$5 WHERE token=$1", token, txt(b.title, 40) || "부의금 함께 내기", money(b.per), money(b.target), txt(b.holder, 20) || null);
    return NextResponse.json({ ok: true });
  }
  return bad("잘못된 요청입니다.");
}
