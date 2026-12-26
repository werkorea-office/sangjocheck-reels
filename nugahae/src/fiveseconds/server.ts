import "server-only";
import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";
import { sql } from "@/lib/server/db";
import { allow, clientIp } from "@/lib/server/rateLimit";
import { ADMIN, HTML } from "./pages";

// 파이브세컨즈: 하루 한 번 5초 승부 3판. 표는 모두 fiveseconds 스키마 안에만 만든다.
const BASE = "/nugahae/five";
// 비밀번호를 정하는 한 번짜리 링크의 지문(링크 자체는 여기 적지 않는다). 비밀번호를 잊으면 새 링크를 만들어 이 값을 바꾼다
const SET_LINK = "5517e11686ff9a4597a68e1f8da17ed6c4c55e6dd5101dd21311f73bcdeba3e2";
const SCHEMA = `
create schema if not exists fiveseconds;
create table if not exists fiveseconds.rooms(code text primary key, day text not null);
create table if not exists fiveseconds.members(room text not null, uid text not null, name text not null, seen text not null, primary key(room, uid));
create table if not exists fiveseconds.scores(day text not null, uid text not null, p1 integer not null, p2 integer not null, p3 integer not null, total integer not null, primary key(day, uid));
create table if not exists fiveseconds.corp(day text not null, uid text not null, ckey text not null, cname text not null, size integer not null, total integer not null, primary key(day, uid));
create index if not exists corp_rank on fiveseconds.corp(day, size, ckey);
create table if not exists fiveseconds.events(day text not null, uid text not null, kind text not null, mode text not null, primary key(uid, day, kind, mode));
create table if not exists fiveseconds.settings(k text primary key, v text not null);
`;
let ready: Promise<void> | undefined;
async function prepare() {
  const [t] = await sql`select to_regclass('fiveseconds.settings') is not null as ok`;
  if (!t.ok) await sql.begin(async (tx) => { await tx`select pg_advisory_xact_lock(20261226)`; await tx.unsafe(SCHEMA); });
}
const prepared = () => (ready ??= prepare().catch((e) => { ready = undefined; throw e; }));

const kst = (ago = 0) => new Date(Date.now() + 9 * 36e5 - ago * 864e5).toISOString().slice(0, 10);
const json = (o: unknown, status = 200) => Response.json(o, { status, headers: { "cache-control": "no-store" } });
const bad = (error: string, status = 400) => json({ error }, status);
const clean = (s: unknown, n: number) => (typeof s === "string" ? s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, "").trim().slice(0, n) : "");
const corpKey = (s: string) => s.replace(/\s|\(주\)|㈜|주식회사/g, "").toLowerCase();
const hash = (s: string) => createHash("sha256").update(s).digest();
const UID = /^[a-f0-9]{32}$/, ROOM = /^[a-z2-9]{8}$/, WRONG = "잘못된 요청입니다.";
const newCode = () => Array.from({ length: 8 }, () => "abcdefghjkmnpqrstuvwxyz23456789"[randomInt(31)]).join("");
const ORIGINS = ["https://sangjocheck.co.kr", "https://www.sangjocheck.co.kr", "https://nugahae.vercel.app", ...(process.env.VERCEL ? [] : ["http://localhost:3000"])];

async function roomView(room: string, uid: string) {
  const r = await sql`select m.uid, m.name, s.total from fiveseconds.members m left join fiveseconds.scores s on s.uid = m.uid and s.day = ${kst()} where m.room = ${room} order by m.seen desc, m.name limit 30`;
  const done = r.filter((x) => x.total != null).length, open = done >= 3;
  return { room, done, open, list: r.map((x) => ({ n: x.name, me: x.uid === uid, done: x.total != null, s: x.total != null && (open || x.uid === uid) ? x.total : null })) };
}
async function corpView(name: string, size: number) {
  const k = corpKey(name);
  const r = await sql`select ckey, max(cname) n, count(*)::int c, avg(total)::float a from fiveseconds.corp where day = ${kst()} and size = ${size} group by ckey order by a desc, c desc`;
  const ranked = r.filter((x) => x.c >= 2), mine = r.find((x) => x.ckey === k), i = ranked.findIndex((x) => x.ckey === k);
  const row = (x: (typeof r)[number], j: number) => ({ r: j + 1, n: x.n, c: x.c, s: Math.round(x.a), me: x.ckey === k });
  const list = ranked.slice(0, 10).map(row);
  if (i >= 10) list.push(row(ranked[i], i));
  return { total: ranked.length, rank: i + 1, mine: mine ? { n: mine.n, c: mine.c, s: Math.round(mine.a) } : null, above: i > 0 ? { n: ranked[i - 1].n, gap: Math.max(1, Math.round(ranked[i - 1].a - ranked[i].a)) } : null, list };
}
// 첫 참여 방식별로 나눠 다음 날·7일째 재방문을 센다. 그날이 아직 안 지난 사람은 분모에서 뺀다
async function stats() {
  const t = kst();
  const modes = await sql`
    with f as (select uid, min(day) d0 from fiveseconds.events where kind = 'play' group by uid),
    c as (select f.uid, f.d0::date d0, min(e.mode) mode from f join fiveseconds.events e on e.uid = f.uid and e.day = f.d0 and e.kind = 'play' group by f.uid, f.d0),
    x as (select c.*, exists(select 1 from fiveseconds.events e where e.uid = c.uid and e.kind = 'play' and e.day = (c.d0 + 1)::text) b1,
      exists(select 1 from fiveseconds.events e where e.uid = c.uid and e.kind = 'play' and e.day = (c.d0 + 7)::text) b7,
      exists(select 1 from fiveseconds.events e where e.uid = c.uid and e.kind = 'share') sh from c)
    select mode, count(*)::int people, count(*) filter (where d0 + 1 < ${t}::date)::int base1, count(*) filter (where b1 and d0 + 1 < ${t}::date)::int back1,
      count(*) filter (where d0 + 7 < ${t}::date)::int base7, count(*) filter (where b7 and d0 + 7 < ${t}::date)::int back7, count(*) filter (where sh)::int shared from x group by mode`;
  const days = await sql`select day, count(distinct uid) filter (where kind = 'visit')::int visit, count(distinct uid) filter (where kind = 'play')::int play, count(distinct uid) filter (where kind = 'share')::int share from fiveseconds.events group by day order by day desc limit 14`;
  return { modes: [...modes], days: [...days] };
}

async function adminRow() {
  const [r] = await sql`select v from fiveseconds.settings where k = 'admin'`;
  if (!r) return null;
  const [link, salt, key] = (r.v as string).split(":");
  return { link, salt, key };
}
async function passOk(pass: string) {
  const a = await adminRow();
  if (a) return timingSafeEqual(scryptSync(pass, a.salt, 32), Buffer.from(a.key, "hex"));
  return !!process.env.OPS_PASSWORD && timingSafeEqual(hash(pass), hash(process.env.OPS_PASSWORD));
}

async function api(req: Request, path: string) {
  if (req.method !== "POST") return bad(WRONG, 405);
  const origin = req.headers.get("origin");
  if (origin && !ORIGINS.includes(origin)) return bad(WRONG, 403);
  const raw = await req.text();
  if (raw.length > 2000) return bad("내용이 너무 깁니다.");
  let b: Record<string, unknown>;
  try { b = JSON.parse(raw); } catch { return bad(WRONG); }
  if (!b || typeof b !== "object") return bad(WRONG);
  await prepared();
  const ip = hash("five" + clientIp(req.headers)).toString("hex").slice(0, 24);
  if (path === "stats" || path === "setpass") {
    if (!(await allow([{ key: `five:${ip}:${path}`, windowSeconds: 3600, max: 10 }]))) return bad("너무 많이 시도했습니다. 한 시간 뒤에 다시 해 주세요.", 429);
    const pass = typeof b.key === "string" ? b.key.slice(0, 200) : "";
    if (path === "setpass") {
      if (hash(String(b.link)).toString("hex") !== SET_LINK || (await adminRow())?.link === SET_LINK) return bad("이미 썼거나 잘못된 링크입니다.", 403);
      if (pass.length !== 8) return bad("비밀번호는 8자리로 정해 주세요.");
      const salt = randomBytes(16).toString("hex"), v = `${SET_LINK}:${salt}:${scryptSync(pass, salt, 32).toString("hex")}`;
      const done = await sql`insert into fiveseconds.settings as x values ('admin', ${v}) on conflict (k) do update set v = excluded.v where split_part(x.v, ':', 1) <> ${SET_LINK} returning 1`;
      if (!done.length) return bad("이미 썼거나 잘못된 링크입니다.", 403);
    } else if (!(await passOk(pass))) return bad("비밀번호가 다릅니다.", 403);
    return json(await stats());
  }
  const uid = b.uid;
  if (typeof uid !== "string" || !UID.test(uid)) return bad(WRONG);
  const mode = b.mode === "c" ? "c" : "f", t = kst();
  const mark = (k: string) => sql`insert into fiveseconds.events values (${t}, ${uid}, ${k}, ${mode}) on conflict do nothing`;
  if (path === "event") {
    if (b.kind !== "visit" && b.kind !== "share") return bad(WRONG);
    await mark(b.kind);
    return json({ ok: 1 });
  }
  if (path === "forget") {
    await sql.begin(async (tx) => { for (const x of ["scores", "members", "corp", "events"]) await tx`delete from ${tx("fiveseconds." + x)} where uid = ${uid}`; });
    return json({ ok: 1 });
  }
  if (path === "room") {
    const name = clean(b.name, 8);
    if (!name) return bad("별명을 적어 주세요.");
    let room = typeof b.room === "string" ? b.room : "";
    if (room) {
      const [r] = ROOM.test(room) ? await sql`select (select count(*)::int from fiveseconds.members where room = ${room}) c, exists(select 1 from fiveseconds.members where room = ${room} and uid = ${uid}) me from fiveseconds.rooms where code = ${room}` : [];
      if (!r) return json({ error: "없는 방이에요. 새 방을 만들어 주세요.", gone: 1 }, 404);
      if (!r.me && r.c >= 30) return bad("이 방은 30명이 꽉 찼어요.");
    } else {
      if (!(await allow([{ key: `five:${ip}:room`, windowSeconds: 3600, max: 60 }]))) return bad("방을 너무 많이 만들었어요. 잠시 뒤에 다시 해 주세요.", 429);
      room = newCode();
      await sql`insert into fiveseconds.rooms values (${room}, ${t})`;
    }
    await sql`insert into fiveseconds.members values (${room}, ${uid}, ${name}, ${t}) on conflict (room, uid) do update set name = excluded.name, seen = excluded.seen`;
    return json(await roomView(room, uid));
  }
  if (path === "score") {
    if (b.day !== t) return json({ error: "날짜가 바뀌었어요. 오늘 문제로 다시 해 주세요.", day: t }, 409);
    const p = b.parts;
    if (!Array.isArray(p) || p.length !== 3 || !p.every((x) => Number.isInteger(x) && x >= 0 && x <= 1000)) return bad("점수가 올바르지 않습니다.");
    await sql`insert into fiveseconds.scores values (${t}, ${uid}, ${p[0]}, ${p[1]}, ${p[2]}, ${p[0] + p[1] + p[2]}) on conflict do nothing`;
    await mark("play");
    const [s] = await sql`select p1, p2, p3 from fiveseconds.scores where day = ${t} and uid = ${uid}`;
    return json({ parts: [s.p1, s.p2, s.p3] });
  }
  if (path === "corp") {
    const name = clean(b.co, 12), size = [0, 1, 2].includes(b.size as number) ? (b.size as number) : 0;
    if (!corpKey(name)) return bad("회사 이름을 적어 주세요.");
    await sql`insert into fiveseconds.corp select ${t}, ${uid}, ${corpKey(name)}, ${name}, ${size}::int, total from fiveseconds.scores where day = ${t} and uid = ${uid} on conflict do nothing`;
    const [m] = await sql`select cname, size from fiveseconds.corp where day = ${t} and uid = ${uid}`;
    return json(await corpView(m?.cname ?? name, m?.size ?? size));
  }
  return bad("없는 주소입니다.", 404);
}

const page = (h: string) => new Response(h, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache", "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "same-origin" } });
export async function handle(req: Request) {
  const p = new URL(req.url).pathname.replace(/^.*?\/five(?=\/|$)/, "") || "/";
  if (p.startsWith("/api/")) {
    try { return await api(req, p.slice(5)); } catch (e) { console.error("fiveseconds", e); return bad("잠시 문제가 생겼어요. 다시 눌러 주세요.", 500); }
  }
  if (p === "/admin") return page(ADMIN);
  if (p === "/" || p === "/c" || /^\/r\/[a-z2-9]{8}$/.test(p)) return page(HTML);
  return new Response(null, { status: 302, headers: { location: BASE } });
}
// 90일이 지난 기록을 지운다(날마다 도는 정리 작업에서 부른다)
export async function cleanup() {
  await prepared();
  const d = kst(90);
  await sql`delete from fiveseconds.scores where day < ${d}`;
  await sql`delete from fiveseconds.corp where day < ${d}`;
  await sql`delete from fiveseconds.events where day < ${d}`;
  await sql`delete from fiveseconds.members where seen < ${d}`;
  await sql`delete from fiveseconds.rooms r where day < ${d} and not exists (select 1 from fiveseconds.members m where m.room = r.code)`;
}
