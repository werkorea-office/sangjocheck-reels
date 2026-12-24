import "server-only";
import { randomBytes } from "node:crypto";
import { sql } from "@/lib/server/db";
import { clientIp } from "@/lib/server/rateLimit";
import app from "./index.js";
import { cfg } from "./view.js";

// 동네화가는 Cloudflare D1/R2 모양으로 짠 프로그램이다. 여기서 누가해의 Postgres로 이어준다.
// 표는 모두 dongnehwaga 스키마 안에만 만든다(누가해·엄마또 표와 섞이지 않게).
const PREFIX = "/nugahae/dongnehwaga";
cfg.prefix = PREFIX;
cfg.trial = true;

const SCHEMA = `
create schema if not exists dongnehwaga;
set local search_path to dongnehwaga;
create table if not exists artists (id text primary key, phone text not null unique, pass text not null, name text not null, plan integer not null check (plan in (6, 10)), intro text not null default '', photo text not null default '', show_phone integer not null default 0, state text not null default 'draft' check (state in ('draft', 'wait', 'on', 'off')), until text, created text not null);
create table if not exists works (id text primary key, artist_id text not null references artists(id) on delete cascade, title text not null, size text not null, material text not null default '', won integer not null, img text not null, state text not null default 'on' check (state in ('on', 'sold')), created text not null);
create index if not exists works_artist on works(artist_id);
create table if not exists asks (id text primary key, kind text not null check (kind in ('buy', 'shop')), work_id text, artist_id text, what text not null, name text not null default '', phone text not null, done integer not null default 0, created text not null);
create index if not exists asks_artist on asks(artist_id);
create table if not exists deals (id text primary key, work_id text not null unique, title text not null, size text not null, artist text not null, seller text not null, won integer not null, img text not null, sold_on text not null, created text not null);
create table if not exists sessions (token text primary key, who text not null, until integer not null);
create table if not exists tries (k text primary key, n integer not null, until integer not null);
create table if not exists images (key text primary key, type text not null, data bytea not null);
create table if not exists settings (k text primary key, v text not null);
alter table works add column if not exists rent integer not null default 0;
alter table asks add column if not exists seen integer not null default 0;
alter table works add column if not exists w double precision not null default 0;
alter table works add column if not exists h double precision not null default 0;
alter table works add column if not exists ho integer not null default -1;
create index if not exists works_ho on works(ho);
update works set ho = substring(size from '([0-9]{1,3}) *호')::int where ho = -1 and size ~ '[0-9]{1,3} *호';
`;

type Param = string | number | null;
const translate = (q: string) => {
  let n = 0;
  return q.replace(/\?(\d+)?/g, (_, i) => `$${i ?? ++n}`).replace(/\b(FROM|JOIN|INTO|UPDATE) (artists|works|asks|deals|sessions|tries)\b/g, "$1 dongnehwaga.$2");
};
class Statement {
  constructor(readonly q: string, readonly args: Param[] = []) {}
  bind(...args: Param[]) { return new Statement(this.q, args); }
  async all() { return { results: [...(await sql.unsafe(this.q, this.args))] }; }
  async first() { return (await sql.unsafe(this.q, this.args))[0] ?? null; }
  async run() { await sql.unsafe(this.q, this.args); }
}
const DB = {
  prepare: (q: string) => new Statement(translate(q)),
  batch: (list: Statement[]) => sql.begin(async (tx) => { const out = []; for (const s of list) out.push({ results: [...(await tx.unsafe(s.q, s.args))] }); return out; }),
};
const IMAGES = {
  async put(key: string, data: Uint8Array, o: { httpMetadata: { contentType: string } }) { await sql`insert into dongnehwaga.images values (${key}, ${o.httpMetadata.contentType}, ${Buffer.from(data)})`; },
  async get(key: string) { const [r] = await sql`select type, data from dongnehwaga.images where key = ${key}`; return r ? { body: new Uint8Array(r.data), httpMetadata: { contentType: r.type as string } } : null; },
  async delete(key: string) { await sql`delete from dongnehwaga.images where key = ${key}`; },
};

let ready: Promise<string> | undefined;
async function prepare() {
  // 마지막에 더한 칸이 없으면 처음이거나 예전 모양이다. 모든 문장이 "없으면 만들기"라 다시 돌려도 자료는 그대로다
  const [t] = await sql`select 1 as ok from information_schema.columns where table_schema = 'dongnehwaga' and table_name = 'works' and column_name = 'ho'`;
  if (!t) await sql.begin(async (tx) => { await tx`select pg_advisory_xact_lock(20261224)`; await tx.unsafe(SCHEMA); });
  await sql`insert into dongnehwaga.settings values ('pepper', ${randomBytes(24).toString("hex")}) on conflict do nothing`;
  const [p] = await sql`select v from dongnehwaga.settings where k = 'pepper'`;
  return p.v as string;
}
const pepper = () => (ready ??= prepare().catch((e) => { ready = undefined; throw e; }));

const ORIGINS = ["https://sangjocheck.co.kr", "https://www.sangjocheck.co.kr", "https://nugahae.vercel.app", ...(process.env.NODE_ENV === "production" && process.env.VERCEL ? [] : ["http://localhost:3000"])];

export async function handle(req: Request) {
  try {
    const env = { DB, IMAGES, ORIGINS, PEPPER: await pepper(), ADMIN_PASSWORD: process.env.OPS_PASSWORD, IP: clientIp(req.headers), BASE: `https://sangjocheck.co.kr${PREFIX}` };
    return (await app.fetch(req, env, undefined)) as Response;
  } catch (e) {
    console.error("dongnehwaga", e);
    return new Response("잠시 문제가 생겼습니다. 조금 뒤에 다시 열어주세요.", { status: 500, headers: { "content-type": "text/plain;charset=utf-8" } });
  }
}
export async function cleanup() {
  await pepper();
  await app.scheduled(undefined, { DB });
}
