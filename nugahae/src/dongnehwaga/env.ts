import "server-only";
import { randomBytes } from "node:crypto";
import { sql } from "@/lib/server/db";
import { clientIp } from "@/lib/server/rateLimit";
import app from "./index.js";
import { cfg } from "./view.js";
import { CITIES } from "./city.js";
import { IMAGES, moveImages, storeOk } from "./store";

// 동네화가는 Cloudflare D1/R2 모양으로 짠 프로그램이다. 여기서 누가해의 Postgres로 이어준다.
// 표는 모두 dongnehwaga 스키마 안에만 만든다(누가해·엄마또 표와 섞이지 않게).
const PREFIX = "/nugahae/dongnehwaga";
cfg.prefix = PREFIX;
cfg.trial = true;
// 시험할 때만: 준비 중인 지역을 가입 받는 상태로 바꿔 본다. 실제로 열 때는 city.js에 적는다
if (process.env.HANJUM_SOON && process.env.HANJUM_SOON !== "all") { const l = process.env.HANJUM_SOON.split(","); Object.assign(cfg, { stage: Object.fromEntries(Object.keys(CITIES).filter((k) => k !== "chungju").map((k) => [k, l.includes(k) ? "soon" : ""])) }); }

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
alter table works add column if not exists kind text not null default 'paint';
alter table works add column if not exists d double precision not null default 0;
create index if not exists works_kind on works(kind);
alter table deals drop constraint if exists deals_work_id_key;
alter table works add column if not exists stock integer not null default 1;
alter table artists add column if not exists real_name text not null default '';
alter table artists add column if not exists addr text not null default '';
alter table artists add column if not exists town text not null default '';
alter table artists add column if not exists home integer not null default 0;
alter table artists add column if not exists code text not null default '';
create table if not exists vouches (id text primary key, artist_id text not null, by_id text not null default '', name text not null, org text not null default '', phone text not null default '', state text not null default 'wait', created text not null);
create index if not exists vouches_artist on vouches(artist_id);
alter table artists add column if not exists founder integer not null default 0;
update artists set founder = 1 where state in ('on', 'off') and until = '9999-12-31' and id not like 'sample%' and (select count(*) from artists x where x.founder = 1) = 0;
create table if not exists cheers (artist_id text not null, work_id text not null default '', who text not null, created text not null, primary key (artist_id, work_id, who));
create index if not exists cheers_work on cheers(work_id);
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'dongnehwaga' and table_name = 'works' and column_name = 'credit') then
    alter table works add column credit integer not null default 0;
    update works set rent = 0 where rent = 1 and id not like 'sample%';
  end if;
end $$;
create table if not exists jobs (id text primary key, what text not null, kind text not null default '', won integer not null, due text not null, note text not null, name text not null, phone text not null, state text not null default 'open', created text not null);
create table if not exists bids (id text primary key, job_id text not null, artist_id text not null, won integer not null, days text not null, note text not null, picked integer not null default 0, created text not null, unique (job_id, artist_id));
create index if not exists bids_artist on bids(artist_id);
create table if not exists visits (artist_id text not null, who text not null, created text not null, primary key (artist_id, who));
alter table artists add column if not exists opened text not null default '';
alter table artists add column if not exists city text not null default 'chungju';
alter table jobs add column if not exists city text not null default 'chungju';
create index if not exists artists_city on artists(city, state);
create table if not exists holds (id text primary key, work_id text not null, artist_id text not null, who text not null, phone text not null, what text not null, until text not null default '', created text not null, unique (work_id, phone));
create index if not exists holds_artist on holds(artist_id);
create table if not exists questions (id text primary key, work_id text not null, artist_id text not null, who text not null, note text not null, answer text not null default '', created text not null);
create index if not exists questions_work on questions(work_id);
create index if not exists questions_artist on questions(artist_id);
alter table works add column if not exists split integer not null default 0;
alter table holds add column if not exists pay integer not null default 0;
create table if not exists walls (id text primary key, img text not null, span integer not null, won integer not null, phone text not null default '', city text not null default 'chungju', created text not null);
create table if not exists hangs (id text primary key, wall_id text not null, artist_id text not null, work_id text not null, x double precision not null, y double precision not null, note text not null default '', created text not null, unique (wall_id, work_id));
create index if not exists hangs_artist on hangs(artist_id);
alter table works add column if not exists story text not null default '';
alter table artists add column if not exists visit integer not null default 0;
alter table artists add column if not exists proof text not null default '';
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'dongnehwaga' and table_name = 'artists' and column_name = 'trust') then
    alter table artists add column trust integer not null default 0;
    update artists set trust = 1 where state in ('on', 'off');
    update artists set state = 'on', until = '9999-12-31' where state = 'wait';
  end if;
end $$;
create table if not exists reports (artist_id text not null, who text not null, note text not null, created text not null, primary key (artist_id, who));
alter table artists add column if not exists free text not null default '';
alter table artists add column if not exists asked text not null default '';
create table if not exists spaces (id text primary key, name text not null, place text not null, phone text not null, plan integer not null, img text not null default '', by_id text not null default '', artist_id text not null default '', state text not null default 'new', created text not null);
alter table holds add column if not exists way text not null default '';
alter table holds add column if not exists place text not null default '';
alter table holds add column if not exists name text not null default '';
alter table artists add column if not exists post integer not null default 0;
alter table holds add column if not exists due text not null default '';
create table if not exists trials (id text primary key, work_id text not null, artist_id text not null, state text not null default 'ask', created text not null);
create index if not exists trials_work on trials(work_id);
update artists set code = md5(random()::text || id) where code = '';
alter table works add column if not exists place text not null default '';
update works set ho = substring(size from '([0-9]{1,3}) *호')::int where ho = -1 and size ~ '[0-9]{1,3} *호';
alter table works add column if not exists city text not null default '';
alter table works add column if not exists live integer not null default 0;
alter table works add column if not exists likes integer not null default 0;
create or replace function work_place() returns trigger language plpgsql set search_path = dongnehwaga as $fn$ begin select a.city, case when a.state = 'on' then 1 else 0 end into new.city, new.live from artists a where a.id = new.artist_id; new.city = coalesce(new.city, ''); new.live = coalesce(new.live, 0); return new; end $fn$;
create or replace function artist_place() returns trigger language plpgsql set search_path = dongnehwaga as $fn$ begin update works set city = new.city, live = case when new.state = 'on' then 1 else 0 end where artist_id = new.id; return null; end $fn$;
create or replace function work_likes() returns trigger language plpgsql set search_path = dongnehwaga as $fn$ begin if tg_op = 'INSERT' then if new.work_id <> '' then update works set likes = likes + 1 where id = new.work_id; end if; else if old.work_id <> '' then update works set likes = greatest(0, likes - 1) where id = old.work_id; end if; end if; return null; end $fn$;
drop trigger if exists work_place on works;
create trigger work_place before insert or update of artist_id on works for each row execute function work_place();
drop trigger if exists artist_place on artists;
create trigger artist_place after update of city, state on artists for each row when (old.city is distinct from new.city or old.state is distinct from new.state) execute function artist_place();
drop trigger if exists work_likes on cheers;
create trigger work_likes after insert or delete on cheers for each row execute function work_likes();
update works w set city = a.city, live = case when a.state = 'on' then 1 else 0 end from artists a where a.id = w.artist_id and (w.city <> a.city or w.live <> case when a.state = 'on' then 1 else 0 end);
update works w set likes = (select count(*) from cheers h where h.work_id = w.id);
create index if not exists works_near on works(city, state, created desc) where live = 1;
create index if not exists works_new on works(created desc) where live = 1 and state = 'on';
create index if not exists works_liked on works(likes desc) where live = 1 and likes > 0;
create index if not exists artists_name on artists(name) where state = 'on';
`;

type Param = string | number | null;
const translate = (q: string) => {
  let n = 0;
  return q.replace(/\?(\d+)?/g, (_, i) => `$${i ?? ++n}`).replace(/\b(FROM|JOIN|INTO|UPDATE) (artists|works|asks|deals|sessions|tries|vouches|cheers|jobs|bids|visits|holds|questions|walls|hangs|trials|reports|spaces|settings)\b/g, "$1 dongnehwaga.$2");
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

// 견본(시험 운영에서만 보임). [그림 파일, 제목, 재료, 가로, 세로, 호, 그림값, 빌려주는 값, 작가]
const SAMPLE_ARTISTS: [string, number, string][] = [["견본 작가 가", 10, "호수와 하늘을 그립니다.\\n같은 자리를 계절마다 다시 찾아갑니다."], ["견본 작가 나", 10, "우리 동네의 밤과 겨울을 그립니다."], ["견본 작가 다", 6, "일을 마친 저녁마다 꽃과 정물을 그립니다."], ["견본 작가 라", 10, "흙을 빚어 매일 쓰는 그릇을 만듭니다."], ["견본 작가 마", 6, "이른 새벽과 늦은 밤을 흑백으로 담습니다."], ["견본 작가 바", 6, "한글을 붓으로 씁니다."], ["견본 작가 사", 10, "나무와 천, 돌로 오래 두고 볼 것을 만듭니다."]];
const SAMPLE_WORKS: [string, string, string, number, number, number, number, number, number][] = [
  ["dusk", "해 질 무렵 호수", "캔버스에 유채", 90.9, 72.7, 30, 380, 19, 0], ["dawn", "새벽 물안개", "캔버스에 유채", 72.7, 60.6, 20, 250, 13, 0],
  ["autumn", "가을이 비친 물", "캔버스에 유채", 116.8, 91, 50, 600, 30, 0], ["moon", "달밤의 돛단배", "캔버스에 유채", 65.1, 53, 15, 180, 10, 1],
  ["snow", "눈 온 다음 날", "캔버스에 유채", 162.2, 130.3, 100, 1200, 55, 1], ["night", "불 켜진 우리 동네", "캔버스에 아크릴", 31.8, 40.9, 6, 70, 5, 1],
  ["vase", "파란 꽃병", "캔버스에 유채", 37.9, 45.5, 8, 90, 6, 2], ["apples", "사과 셋", "캔버스에 유채", 24.2, 33.4, 4, 45, 4, 2],
  ["field", "유채밭 길", "캔버스에 아크릴", 45.5, 53, 10, 120, 8, 2], ["abstract", "색 놀이", "캔버스에 아크릴", 91, 116.8, 50, 550, 28, 2],
];
// [사진 파일, 종류, 제목, 재료, 크기 글, 가로, 세로(높이), 호, 값, 빌려주는 값, 몇 점, 작가]
const SAMPLE_MORE: [string, string, string, string, string, number, number, number, number, number, number, number][] = [
  ["jar", "pottery", "달항아리", "백자", "가로 38, 앞뒤 38, 높이 40cm", 38, 40, -2, 180, 10, 1, 3], ["cups", "pottery", "청자 찻잔", "청자", "가로 9, 앞뒤 9, 높이 5.5cm", 9, 5.5, -2, 4, 0, 8, 3],
  ["mist", "photo", "안개 낀 호수", "흑백 사진", "72.7 × 60.6cm (20호)", 72.7, 60.6, 20, 60, 6, 1, 4], ["quiet", "photo", "고요한 밤", "흑백 사진", "90.9 × 72.7cm (30호)", 90.9, 72.7, 30, 80, 8, 1, 4],
  ["spring", "letter", "봄", "한지에 먹", "37.9 × 45.5cm (8호)", 37.9, 45.5, 8, 30, 4, 1, 5], ["water", "letter", "물처럼 흐르다", "한지에 먹", "60.6 × 50cm (12호)", 60.6, 50, 12, 45, 5, 1, 5],
  ["bowl", "craft", "느티나무 그릇", "느티나무", "가로 28, 앞뒤 28, 높이 8cm", 28, 8, -2, 12, 0, 5, 6], ["patch", "craft", "조각보", "모시, 손바느질", "가로 60, 높이 60cm", 60, 60, -2, 35, 3, 1, 6],
  ["stone", "statue", "엄마와 아이", "화강암", "가로 30, 앞뒤 22, 높이 42cm", 30, 42, -2, 220, 12, 1, 6],
];
async function samples() {
  if (process.env.DONGNEHWAGA_NO_SAMPLE) return;
  const TOWNS = ["종민동", "연수동", "성내동", "엄정면", "호암동", "칠금동", "앙성면"];
  await sql.begin(async (tx) => {
    for (const [i, [name, plan, intro]] of SAMPLE_ARTISTS.entries())
      await tx`insert into dongnehwaga.artists (id, phone, pass, name, plan, town, intro, state, until, created) values (${"samplea" + i}, ${"sample" + i}, '-', ${name}, ${plan}, ${TOWNS[i]}, ${intro.replace("\\n", "\n")}, 'on', '9999-12-31', '2026-01-01') on conflict (id) do update set town = excluded.town`;
    for (const [i, [img, title, material, w, h, ho, won, rent, a]] of SAMPLE_WORKS.entries())
      await tx`insert into dongnehwaga.works (id, artist_id, title, size, w, h, ho, material, won, rent, img, created) values (${"sample" + img}, ${"samplea" + a}, ${title}, ${`${w} × ${h}cm (${ho}호)`}, ${w}, ${h}, ${ho}, ${material}, ${won}, ${rent}, ${`sample${img}.jpeg`}, ${`2026-01-${20 - i}`}) on conflict (id) do nothing`;
    // 종류가 골고루 섞여 보이도록 그림 사이사이에 끼운다
    for (const [i, [img, kind, title, material, size, w, h, ho, won, rent, stock, a]] of SAMPLE_MORE.entries())
      await tx`insert into dongnehwaga.works (id, artist_id, kind, title, size, w, h, ho, material, won, rent, stock, place, img, created) values (${"sample" + img}, ${"samplea" + a}, ${kind}, ${title}, ${size}, ${w}, ${h}, ${ho}, ${material}, ${won}, ${rent}, ${stock}, ${img === "jar" || img === "mist" ? "연수동 견본 카페" : ""}, ${`sample${img}.jpeg`}, ${`2026-01-${20 - [0, 4, 1, 6, 2, 7, 3, 8, 5][i]}T12`}) on conflict (id) do update set rent = excluded.rent, place = excluded.place`;
    await tx`update dongnehwaga.artists set post = 1 where id like 'sample%' and post = 0`;
    await tx`update dongnehwaga.artists set visit = 1, trust = 1 where id like 'sample%' and trust = 0`;
    await tx`update dongnehwaga.works set split = 1 where id like 'sample%' and stock = 1 and split = 0`;
  });
}

let ready: Promise<string> | undefined;
async function prepare() {
  // 마지막에 더한 칸이 없으면 처음이거나 예전 모양이다. 모든 문장이 "없으면 만들기"라 다시 돌려도 자료는 그대로다
  const [t] = await sql`select 1 as ok from information_schema.columns where table_schema = 'dongnehwaga' and table_name = 'works' and column_name = 'likes'`;
  if (!t) await sql.begin(async (tx) => { await tx`select pg_advisory_xact_lock(20261224)`; await tx.unsafe(SCHEMA); });
  await sql`insert into dongnehwaga.settings values ('pepper', ${randomBytes(24).toString("hex")}) on conflict do nothing`;
  await samples();
  const [p] = await sql`select v from dongnehwaga.settings where k = 'pepper'`;
  return p.v as string;
}
const pepper = () => (ready ??= prepare().catch((e) => { ready = undefined; throw e; }));

const ORIGINS = ["https://sangjocheck.co.kr", "https://www.sangjocheck.co.kr", "https://nugahae.vercel.app", ...(process.env.NODE_ENV === "production" && process.env.VERCEL ? [] : ["http://localhost:3000"])];

// 전용 주소. next.config.ts가 hanjum.kr로 들어온 요청을 /nugahae/hanjum 으로 넘긴다.
// (2026-12-25 켬) HANJUM_LIVE를 켜면 옛 주소(하위 주소)로 온 사람을 전용 주소의 같은 화면으로 보낸다(도메인이 열린 것을 확인한 뒤에만 켠다)
const HANJUM = process.env.HANJUM_BASE ?? "https://hanjum.kr";
const HANJUM_LIVE = true;

// 사진 창고 점검(1분에 한 번만 실제로 본다)
let seen = { at: 0, v: "" };
async function health() { if (Date.now() - seen.at > 60_000) { await pepper(); seen = { at: Date.now(), v: `store ${await storeOk()} / left ${(await sql`select count(*)::int n from dongnehwaga.images`)[0].n}` }; } return new Response(seen.v, { headers: { "cache-control": "no-store" } }); }
export async function handle(req: Request, own = false) {
  if (own && new URL(req.url).pathname.endsWith("/health")) return health();
  if (!own && HANJUM_LIVE) {
    const u = new URL(req.url);
    return new Response(null, { status: req.method === "GET" || req.method === "HEAD" ? 308 : 303, headers: { location: HANJUM + (u.pathname.replace(/^.*?\/dongnehwaga(?=\/|$)/, "") || "/") + u.search } });
  }
  try {
    const env = { DB, IMAGES, PREFIX: own ? "" : PREFIX, MOUNT: own ? "/hanjum" : PREFIX, ORIGINS: own ? [HANJUM] : ORIGINS, PEPPER: await pepper(), ADMIN_PASSWORD: process.env.OPS_PASSWORD, IP: clientIp(req.headers), BASE: own ? HANJUM : `https://sangjocheck.co.kr${PREFIX}` };
    return (await app.fetch(req, env, undefined)) as Response;
  } catch (e) {
    console.error("dongnehwaga", e);
    return new Response("잠시 문제가 생겼습니다. 조금 뒤에 다시 열어주세요.", { status: 500, headers: { "content-type": "text/plain;charset=utf-8" } });
  }
}
export async function cleanup() {
  await pepper();
  await app.scheduled(undefined, { DB, IMAGES });
  await moveImages();
}
