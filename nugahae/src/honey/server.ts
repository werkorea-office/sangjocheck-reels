import { ico, jar } from "./ui";
import { after } from "next/server";
import "server-only";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { sql } from "@/lib/server/db";
import { allow, clientIp } from "@/lib/server/rateLimit";
import { HUES, NAME, PREFIX, Raw, blank, h, lines, page, shot, won } from "./view";
import { privacy, terms } from "./docs";
import qrcode from "qrcode-generator";
import { LEADS } from "./leads";
import { BULK_SRC, BULK_URL, nameKey, pickAll } from "./bulk";
import { autoMarks, bizOk, ntsState, open, seal, type Mark } from "./check";
import { HOOKS, alive, brief, safeBody, type Cert, type Safe } from "./safe";

// 한 회사, 한 양봉장: 회사 한 곳의 선물과 자격이 확인된 양봉농가 한 곳을 잇는다. 표는 모두 honey 스키마 안에만 만든다.
// 지켜야 할 두 가지
//  1) 농가는 관리자가 양봉농가 등록증을 확인해야만(state = 'on', until 안 지남) 회사에 보이고 일감을 받는다.
//  1-1) 돈이 움직이기 전에 디시전에스가 한 번 더(again), 회사도 직접(coOk) 확인해야 계약 단계로 넘어간다.
//  2) 회사가 보는 화면에는 농가가 받는 값(pay), 봉군 수, 남은 물량, 우리 몫을 절대 내보내지 않는다. 회사 화면은 forCompany()와 forPublic()이 고른 칸만 쓴다.

// 관리자 비밀번호를 정하는 한 번짜리 링크의 지문(링크 자체는 여기 적지 않는다). 잊으면 새 링크를 만들어 이 값을 바꾼다
const SET_LINK = process.env.HONEY_SET_LINK ?? "28c079a1f233162ff4aeeb2efc65e1a985bad99d441036ea23954dbcb154d4d8";
const SCHEMA = `
create schema if not exists honey;
create table if not exists honey.settings(k text primary key, v text not null);
create table if not exists honey.farms(id text primary key, phone text not null unique, pass text not null, owner text not null, name text not null, place text not null, intro text not null default '', flowers text not null default '', photo text not null default '',
  state text not null default 'draft' check (state in ('draft','wait','on','back','off')), regno text not null default '', hives integer not null default 0, moves integer not null default 0, doc text not null default '', note text not null default '', until text not null default '', checked text not null default '', created text not null);
create table if not exists honey.reqs(id text primary key, token text not null unique, company text not null, person text not null, phone text not null, email text not null default '', region text not null default '', due text not null, due_name text not null, season integer not null, kit text not null, count integer not null, grams integer not null, price integer not null, pay integer not null, band text not null default '', want text not null default '', other integer not null default 1, farm_id text,
  state text not null default 'new' check (state in ('new','seek','match','sign','harvest','test','pack','done','cancel')), testno text not null default '', created text not null, moved text not null);
create index if not exists reqs_farm on honey.reqs(farm_id);
create table if not exists honey.offers(req_id text not null references honey.reqs(id) on delete cascade, farm_id text not null references honey.farms(id) on delete cascade, state text not null default 'ask' check (state in ('ask','yes','no')), created text not null, primary key(req_id, farm_id));
create table if not exists honey.logs(id text primary key, req_id text not null references honey.reqs(id) on delete cascade, day text not null, place text not null, note text not null default '', img text not null default '', created text not null);
create table if not exists honey.sessions(token text primary key, who text not null, until bigint not null);
create table if not exists honey.images(key text primary key, secret integer not null default 0, data bytea not null);
create table if not exists honey.bonds(req_id text primary key references honey.reqs(id) on delete cascade, org text not null, no text not null, amount bigint not null, until text not null, img text not null, created text not null);
create table if not exists honey.buyers(id text primary key, phone text not null unique, pass text not null, company text not null, region text not null default '', person text not null, email text not null default '', created text not null);
create table if not exists honey.goods(id text primary key, farm_id text not null, name text not null, grams integer not null, pay integer not null, price integer not null, year integer not null, flower text not null default '', stock integer not null, img text not null default '', state text not null default 'on', created text not null);
create table if not exists honey.orders(id text primary key, token text not null unique, req_id text not null, farm_id text not null, good_id text not null, title text not null, qty integer not null, price integer not null, pay integer not null, ship integer not null, person text not null, phone text not null, addr text not null, state text not null default 'new', track text not null default '', created text not null, moved text not null);
alter table honey.farms add column if not exists purse jsonb not null default '{}';
create table if not exists honey.leads(id text primary key, name text not null, area text not null, city text not null, src text not null, url text not null, state text not null default 'on', created text not null);
alter table honey.farms add column if not exists proof jsonb not null default '{}';
alter table honey.farms add column if not exists page jsonb not null default '{}';
alter table honey.reqs add column if not exists more jsonb not null default '{}';
alter table honey.reqs add column if not exists buyer_id text not null default '';
alter table honey.logs add column if not exists kg integer not null default 0;
`;
let ready: Promise<void> | undefined;
const prepared = () => (ready ??= (async () => {
  const [t] = await sql`select to_regclass('honey.orders') is not null as ok`;
  if (!t.ok) await sql.begin(async (tx) => { await tx`select pg_advisory_xact_lock(20261229)`; await tx.unsafe(SCHEMA); });
})().catch((e) => { ready = undefined; throw e; }));

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Kit = { key: string; name: string; grams: number; price: number; pay: number };
class Stop extends Error {}
const stop = (m: string): never => { throw new Stop(m); };
const kst = (days = 0) => new Date(Date.now() + 9 * 36e5 + days * 864e5).toISOString().slice(0, 10);
const kday = (s: string) => { const [y, m, d] = s.split("-").map(Number); return `${y}년 ${m}월 ${d}일`; };
const id = (n = 12) => randomBytes(n).toString("hex");
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const at = (p: string) => PREFIX + p;
const go = (p: string, cookie?: string) => new Response(null, { status: 303, headers: { location: at(p), "cache-control": "no-store", ...(cookie ? { "set-cookie": cookie } : {}) } });
const mkpass = (p: string) => { const s = id(16); return `${s}:${scryptSync(p, s, 32).toString("hex")}`; };
const passOk = (p: string, v: string) => { const [s, k] = v.split(":"); return !!k && timingSafeEqual(scryptSync(p, s, 32), Buffer.from(k, "hex")); };
const kg = (g: number) => `${(Math.round(g / 100) / 10).toLocaleString("ko-KR")}kg`;
const tel = (p: string) => p.replace(/^(\d{2,3})(\d{3,4})(\d{4})$/, "$1-$2-$3");

/* ---------- 값과 규칙 ---------- */
const KITS: Kit[] = [{ key: "a", name: "한 병 400g", grams: 400, price: 30000, pay: 11000 }, { key: "b", name: "한 병 600g", grams: 600, price: 40000, pay: 19000 }];
// 매출(회사 납부액) 세 번. 비율은 여기 한 곳에서만 정한다(화면, 진행 상황, 관리자, 약관이 모두 따라온다)
const PAYS = [
  { name: "계약금", pct: 30, when: "계약할 때", doc: "계약 체결 시", wit: "꿀 물량 확보", why: "계약한 수량만큼 양봉장이 꿀을 준비해요." },
  { name: "중도금", pct: 40, when: "품질 검사 합격 후", doc: "품질 검사 합격 후", wit: "합격한 꿀만 청구", why: "검사에 불합격하면 대금을 청구하지 않아요." },
  { name: "잔금", pct: 30, when: "포장 완료 후 출고 전", doc: "출고 전", wit: "입금 확인 후 발송", why: "잔금 입금이 확인되면 회사로 발송해요." },
];
const parts = (total: number) => { const a = PAYS.slice(0, -1).map((p) => Math.round((total * p.pct) / 100)); return [...a, total - a.reduce((x, y) => x + y, 0)]; };
// 한국양봉농협 2026년 수매가(한 드럼 288kg, 축산신문 2026-06-25, 07-21). 해마다 새로 발표되면 여기만 고친다
const DRUM = 288, COOP_YEAR = 2026, COOP: [string, number][] = [["아까시꿀 1+등급", 3600000], ["아까시꿀 1등급", 3000000], ["야생화꿀 1+등급", 3100000], ["밤꿀 1+등급", 4500000]];
const COOP_TOP = Math.max(...COOP.map(([, v]) => v)) / DRUM; // 1kg 값. 농가에 드리는 값은 이보다 높아야 저장된다
const NEWS = "https://www.chuksannews.co.kr/news/article.html?no=";
const MIN = 100, MOST = 1000; // 회사가 한 번에 신청하는 세트 수
// 농가 한 곳의 납품 한도는 흉년 생산량(1군당 5.4kg)의 60%다. 20%는 예비 물량으로, 농가가 동의하고 관리자가 연 해(proof.spare)에만 쓴다.
// 나머지 20%는 농가 몫이다. 기업 수에는 제한이 없고, 한도 안이면 여러 기업에 납품한다
const BAD_YEAR = 5.4, SHARE = 60, SPARE = 20;
const part = (hives: number, pct: number) => Math.floor((Math.round(hives * BAD_YEAR * 10) * pct) / 1000);
const most = (grams: number) => Math.min(MOST, Math.floor(600000 / grams));
async function kits(): Promise<Kit[]> { const [r] = await sql`select v from honey.settings where k = 'kits'`; const s = r ? JSON.parse(r.v) : {}; return KITS.map((k) => ({ ...k, ...(s[k.key] ?? {}) })); }
const HOLIDAYS = [["2027-02-07", "2027년 설"], ["2027-09-15", "2027년 추석"], ["2028-01-27", "2028년 설"], ["2028-10-03", "2028년 추석"], ["2029-02-13", "2029년 설"], ["2029-09-22", "2029년 추석"]];
const dues = () => HOLIDAYS.filter(([d]) => d >= kst(60)).slice(0, 2);
const seasonOf = (due: string) => (+due.slice(5, 7) >= 8 ? +due.slice(0, 4) : +due.slice(0, 4) - 1); // 8월 뒤에 받으면 그해 꿀, 그 전이면 지난해 꿀
const FLOW: [string, string, string][] = [["new", "신청 확인", "담당자가 전화로 신청 내용을 확인해요."], ["seek", "양봉장 배정", "자격이 확인된 양봉장에 납품 가능 여부를 확인하고 있어요."], ["match", "양봉장 확정", `계약서와 계약금 ${PAYS[0].pct}%를 안내해 드려요.`], ["sign", "계약 완료", "채밀을 준비하고 있어요."], ["harvest", "채밀 완료", "채밀 날짜와 장소를 등록했어요."], ["test", "품질 검사 합격", `품질 검사에 합격했어요. 중도금 ${PAYS[1].pct}%를 안내해 드려요.`], ["pack", "병입과 포장", `병에 담고 포장하고 있어요. 잔금 ${PAYS[2].pct}% 입금이 확인되면 발송해요.`], ["done", "납품 완료", "기여 확인서를 받으실 수 있어요."]];
const stepOf = (s: string) => FLOW.findIndex(([k]) => k === s);
const LIVE = ["match", "sign", "harvest", "test", "pack", "done"];
const capKg = (f: Row) => part(f.hives, SHARE);
const spareOn = (f: Row, y: number) => ((f.proof?.spare ?? []) as number[]).includes(y);
const roomKg = (f: Row, y: number) => (spareOn(f, y) ? part(f.hives, SHARE + SPARE) : capKg(f)); // 그해 실제로 받을 수 있는 양
const onNow = (f: Row) => f.state === "on" && f.until >= kst();

async function fits(q: typeof sql, f: Row, r: Row, spare = true) {
  const [u] = await q`select coalesce(sum(count * grams), 0)::int g from honey.reqs where farm_id = ${f.id} and season = ${r.season} and state = any(${LIVE})`;
  return onNow(f) && u.g + r.count * r.grams <= (spare ? roomKg(f, r.season) : capKg(f)) * 1000;
}
// 확인된 신청에 농가를 하나씩 묻는다. 고른 농가가 먼저, 그다음은 맡은 일이 적은 농가부터
async function seek(rid: string) {
  await sql.begin(async (t) => {
    const tx = t as unknown as typeof sql;
    const [r] = await tx`select * from honey.reqs where id = ${rid} and state = 'seek' for update`;
    if (!r || (await tx`select 1 from honey.offers where req_id = ${rid} and state = 'ask'`).length) return;
    const fs = await tx`select f.*, (select count(*)::int from honey.reqs x where x.farm_id = f.id and x.season = ${r.season} and x.state = any(${LIVE})) n from honey.farms f where f.state = 'on' and f.until >= ${kst()} and f.id not like 'sample%'
      and not exists (select 1 from honey.offers o where o.req_id = ${rid} and o.farm_id = f.id) order by (f.id = ${r.want}) desc, coalesce(array_position(${nearOf(r.more.hope ?? "")}::text[], split_part(f.place, ' ', 1)), 99), n, f.created`;
    // 기본 한도가 남은 농가에 먼저 묻고, 없을 때만 예비 물량을 연 농가에 묻는다. 회사가 고른 농가는 예비 물량까지 먼저 본다
    for (const spare of [false, true]) for (const f of fs) {
      if (r.want && f.id !== r.want && !r.other) continue;
      if (await fits(tx, f, r, spare || f.id === r.want)) { await tx`insert into honey.offers values (${rid}, ${f.id}, 'ask', ${kst()}) on conflict do nothing`; return; }
    }
  });
}
async function seekAll() { for (const r of await sql`select id from honey.reqs where state = 'seek' order by created, id limit 50`) await seek(r.id); }

// 농가 페이지의 이야기: 어떤 사람이, 한 해를 어떻게, 어떤 마음으로 짓는지. 농가가 쓰거나, 전화로 듣고 관리자가 대신 적는다(농가 동의 필요)
const TALE: [string, string, string][] = [["why", "양봉을 시작한 계기", "예: 아버지께 벌통 열 통을 물려받아 시작했습니다."], ["learn", "양봉을 하며 중요하게 생각하는 점", "예: 벌이 먹을 꿀은 남겨 두고 채밀합니다."], ["word", "꿀을 받는 분들께 전하는 말", "예: 한 해 동안 정성껏 키운 꿀입니다. 맛있게 드세요."]];
const YEAR: [string, string, string, string][] = [["y1", "1~2월", "겨울나기", "벌통의 온도와 먹이를 살피며 벌이 겨울을 나도록 돌봅니다."], ["y2", "3~4월", "봄벌 키우기", "벌을 깨워 먹이를 주고, 채밀철에 맞춰 벌의 수를 늘립니다."], ["y3", "5~6월", "채밀", "아까시, 야생화, 밤꽃이 피는 시기에 맞춰 꿀을 채밀합니다."], ["y4", "7~9월", "벌 건강 관리", "장마와 더위를 관리하고 응애와 말벌을 막습니다."], ["y5", "10~12월", "월동 준비", "겨울 먹이를 채우고 벌통을 보온해 다음 해를 준비합니다."]];
const taleOf = (f: FormData) => Object.fromEntries([...TALE.map(([k]) => [k, 200] as const), ...YEAR.map(([k]) => [k, 120] as const)].map(([k, n]) => [k, clean(f.get(k)).slice(0, n)]));
const taleForm = (g: Row) => h`${TALE.map(([k, n, eg]) => h`<label>${n}<textarea name="${k}" maxlength="200" placeholder="${eg}">${g[k] ?? ""}</textarea></label>`)}<fieldset class="yr"><legend class="lab">우리 양봉장의 1년</legend><p class="sub small">시기마다 하는 일을 한두 문장으로 적어 주세요. 비워 두면 일반적인 양봉 일정이 표시돼요.</p>${YEAR.map(([k, m, n, d]) => h`<label>${m} ${n}<textarea name="${k}" maxlength="120" placeholder="${d}">${g[k] ?? ""}</textarea></label>`)}</fieldset>`;

/* ---------- 회사와 손님에게 내보내도 되는 칸만 고른다 ---------- */
const forPublic = (f: Row) => ({ id: f.id as string, name: f.name as string, place: f.place as string, area: String(f.place).split(" ")[0], intro: f.intro as string, flowers: String(f.flowers).split(/[,·/]/).map((x) => x.trim()).filter(Boolean).slice(0, 6), photo: f.photo as string, moves: !!f.moves, checked: f.checked as string, office: (f.proof?.office ?? "") as string, since: Number(f.page?.since) || 0, best: (f.page?.best ?? "") as string, tale: Object.fromEntries([...TALE, ...YEAR].map(([k]) => [k, String(f.page?.[k] ?? "")])) as Record<string, string>, hive: (f.page?.hive ?? "") as string, work: (f.page?.work ?? "") as string, face: (f.page?.face ?? "") as string, open: f.g === undefined || roomKg(f, f.y) * 1000 - f.g >= MIN * 400, sample: String(f.id).startsWith("sample") });
type Farm = ReturnType<typeof forPublic>;
const forCompany = (r: Row) => ({ token: r.token as string, company: r.company as string, person: r.person as string, dueName: r.due_name as string, due: r.due as string, kit: r.kit as string, count: r.count as number, grams: r.grams as number, price: r.price as number, band: r.band as string, state: r.state as string, testno: r.testno as string, moved: r.moved as string, want: r.want as string, mine: !!r.buyer_id, coOk: (r.more?.coOk ?? "") as string, ask: (r.more?.ask ?? "") as string, reply: (r.more?.reply ?? "") as string, again: (r.more?.again ?? null) as { day: string; how: string } | null, testimg: !!r.more?.testimg, ship: (r.more?.ship ?? null) as { day: string; no: string } | null, got: (r.more?.got ?? "") as string, gotNote: (r.more?.gotNote ?? "") as string });

const SAMPLES: Row[] = [
  { id: "sample1", name: "고정 양봉장 예시", place: "지역 예시", intro: "한곳에 벌통을 두고 아까시꿀과 야생화꿀을 생산합니다.", flowers: "아까시, 야생화", photo: "", moves: 0, checked: "", page: { since: 1998, best: "5월에 채밀한 아까시꿀입니다. 색이 맑고 맛이 부드럽습니다.", why: "부모님의 벌통을 이어받아 양봉을 시작했습니다.", learn: "꿀을 많이 얻는 것보다 벌의 건강을 먼저 생각합니다. 겨울에 먹을 꿀은 벌에게 남겨 둡니다.", word: "한 해 동안 정성껏 키운 꿀입니다. 건강하게 드시기 바랍니다.", y1: "눈이 오면 벌통 입구를 치우고, 벌이 잘 지내는지 소리로 확인합니다.", y2: "산수유가 피면 벌통을 열어 첫 점검을 합니다.", y3: "아까시꽃이 피는 열흘 동안 새벽 4시부터 채밀합니다.", y4: "말벌을 막기 위해 매일 벌통을 돌아봅니다.", y5: "벌통마다 겨울 먹이를 채우고 보온재를 덮습니다." } },
  { id: "sample2", name: "이동 양봉장 예시", place: "지역 예시", intro: "개화 시기에 맞춰 지역을 옮기며 채밀하고, 채밀 날짜와 장소를 기록합니다.", flowers: "아까시, 때죽, 밤", photo: "", moves: 1, checked: "", page: { since: 2011, best: "6월에 채밀한 밤꿀입니다. 색이 진하고 맛이 쌉싸름합니다.", why: "직장 생활을 정리하고 고향으로 돌아와 벌통 스무 통으로 시작했습니다.", learn: "꽃이 피는 곳을 직접 확인하고 옮깁니다. 다른 꿀이 섞이지 않도록 장소마다 따로 채밀합니다.", word: "꽃을 따라 전국을 다니며 모은 꿀입니다. 계절의 맛을 느껴 보시기 바랍니다.", y3: "남쪽에서 북쪽으로 세 곳을 옮기며 채밀합니다." } },
];
// 농가를 받는 지역. 서울은 받지 않는다. 회사에는 농가가 있는 지역만 열어 보인다(openAreas)
const AREAS = ["인천", "경기", "강원", "충북", "충남", "대전", "세종", "전북", "전남광주", "경북", "대구", "경남", "부산", "울산", "제주"];
async function openFarms(): Promise<Farm[]> {
  const y = seasonOf(dues()[0]?.[0] ?? kst(200)), l = await sql`select f.*, ${y}::int y, (select coalesce(sum(x.count * x.grams), 0)::int from honey.reqs x where x.farm_id = f.id and x.season = ${y} and x.state = any(${LIVE})) g from honey.farms f where state = 'on' and until >= ${kst()} order by checked desc, created desc limit 1000`;
  return l.map(forPublic);
}
// 소개 페이지 예시. 농가 목록, 지역, 신청에는 절대 섞지 않는다: 첫 선정 전의 첫 화면과 /farm/sample1, 2 에서만 쓴다
const examples = () => SAMPLES.map(forPublic);
// 회사와 가까운 순서. 추천은 회사 지역, 그다음 이웃 지역 농가부터 묻는다. 서울에는 농가를 받지 않으므로 이웃부터
const NEAR: Record<string, string[]> = { 서울: ["경기", "인천", "강원"], 인천: ["경기", "강원"], 경기: ["인천", "강원", "충북", "충남"], 강원: ["경기", "충북", "경북"], 충북: ["세종", "대전", "충남", "강원", "경북"], 충남: ["대전", "세종", "충북", "전북", "경기"], 대전: ["세종", "충남", "충북"], 세종: ["대전", "충남", "충북"], 전북: ["충남", "전남광주", "대전"], 전남광주: ["전북", "경남"], 경북: ["대구", "충북", "강원", "울산"], 대구: ["경북", "경남"], 경남: ["부산", "울산", "대구", "전남광주"], 부산: ["울산", "경남"], 울산: ["부산", "경남", "경북"], 제주: ["전남광주"] };
const nearOf = (a: string) => (NEAR[a] ? [a, ...NEAR[a]] : []);
const photo = (f: Farm) => h`<div class="ph">${f.photo ? h`<img src="${at(`/img/${f.photo}`)}" alt="${f.name} 사진" loading="lazy">` : f.sample ? shot(f.moves ? "farm-move" : "farm-stay", f.moves ? "벌통을 실은 작은 트럭이 밤꽃 핀 산길 옆에 서 있는 모습" : "아까시 꽃이 핀 산자락에 벌통이 두 줄로 놓인 모습", 1000, 750) : blank}</div>`;
const moveText = (m: boolean) => (m ? "이동 양봉" : "고정 양봉");
// 농민 얼굴: 본인이 올리고 공개에 동의한 사진만. 만든 사진은 예시에도 쓰지 않는다
const face = (f: Farm, cls = "") => (f.face ? h`<img class="face ${cls}" src="${at(`/img/${f.face}`)}" alt="${f.name} 대표" loading="lazy">` : cls === "big" ? h`<svg class="face big" viewBox="0 0 96 96" role="img" aria-label="농민 사진 준비 중"><rect width="96" height="96" fill="#ffe98a"/><circle cx="48" cy="42" r="15" fill="#fff"/><path d="M18 96c0-20 13-31 30-31s30 11 30 31z" fill="#fff"/><path d="M20 35c8-4 14-5 16-15 4-6 20-6 24 0 2 10 8 11 16 15-14 6-42 6-56 0z" fill="#c98a1b"/></svg>` : "");
const openAreas = (l: Farm[]) => AREAS.filter((a) => l.some((f) => f.area === a));
const badge = (f: Farm) => (f.sample ? h`<span class="chip y">예시</span>` : h`<span class="chip y">자격 확인</span>${f.open ? h`<span class="chip">올해 예약 가능</span>` : h`<span class="chip off">올해는 마감</span>`}`);
const card = (f: Farm) => h`<a class="card" href="${at(`/farm/${f.id}`)}"><span class="pho">${photo(f)}${face(f, "on")}</span><b>${f.name}</b><span class="sub small">${f.place}${f.flowers.length ? ` · ${f.flowers.join(", ")}` : ""}</span><span class="chips">${badge(f)}</span></a>`;

/* ---------- 입력 ---------- */
const clean = (s: unknown) => (typeof s === "string" ? s.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, "").trim() : "");
const text = (f: FormData, k: string, what: string, max: number, min = 1) => { const v = clean(f.get(k)); if (v.length < min) stop(`${what} 적어 주세요.`); if (v.length > max) stop(`${what} ${max}자 이내로 입력해 주세요.`); return v; };
const phoneOf = (f: FormData) => { const v = clean(f.get("phone")).replace(/\D/g, ""); if (!/^0\d{8,10}$/.test(v)) stop("전화번호를 다시 확인해 주세요."); return v; };
const int = (f: FormData, k: string, what: string, lo: number, hi: number) => { const n = Number(clean(f.get(k)).replace(/,/g, "")); if (!Number.isInteger(n) || n < lo || n > hi) stop(`${what} ${lo.toLocaleString("ko-KR")}에서 ${hi.toLocaleString("ko-KR")} 사이로 입력해 주세요.`); return n; };
const agree = (f: FormData) => { if (!f.get("agree")) stop("개인정보 이용에 동의해 주세요."); };
async function image(f: FormData, k: string, secret: number, must: string) {
  const v = f.get(k);
  if (!(v instanceof File) || !v.size) { if (must) stop(must); return ""; }
  if (v.size > 4e6) stop("사진이 너무 커요. 다른 사진을 선택해 주세요.");
  const b = Buffer.from(await v.arrayBuffer());
  if (!(b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) stop("사진 파일만 올릴 수 있어요.");
  const key = `${id(16)}.jpg`; await sql`insert into honey.images values (${key}, ${secret}, ${b})`; return key;
}
const drop = async (key: string) => { if (key) await sql`delete from honey.images where key = ${key}`; };
async function limit(k: string, max: number, sec = 3600) { if (!(await allow([{ key: `honey:${sha(k).slice(0, 24)}`, windowSeconds: sec, max }]))) stop("요청이 너무 많아요. 잠시 후 다시 시도해 주세요."); }

/* ---------- 로그인 ---------- */
const COOKIE = "hnyg", TAIL = `Path=${PREFIX}; HttpOnly; Secure; SameSite=Lax`;
async function login(who: string, days: number) { const t = id(24); await sql`insert into honey.sessions values (${sha(t)}, ${who}, ${Date.now() + days * 864e5})`; return `${COOKIE}=${t}; ${TAIL}; Max-Age=${days * 86400}`; }
type C = { url: URL; ip: string; who: string; token: string; farm?: Row; buyer?: Row; form?: FormData };
const role = (c: C) => (c.who === "admin" ? "admin" : c.farm ? "farm" : c.buyer ? "buyer" : "");
const put = (rid: string, v: Row) => sql`update honey.reqs set more = more || ${JSON.stringify(v)}::text::jsonb where id = ${rid}`;
const consent = (what: string) => h`<label class="tick"><input type="checkbox" name="agree" value="1" required><span>${what} <a href="${at("/privacy")}">개인정보 안내</a>를 읽었고 동의합니다.</span></label>`;
const err = (m?: string) => (m ? h`<p class="err" role="alert">${m}</p>` : "");
const val = (c: C, k: string, d: unknown = "") => { const v = c.form?.get(k); return typeof v === "string" ? v : d; };

// 비밀번호를 정하는 칸은 여기 하나만 쓴다: 8자 이상, 두 번 입력, 맞는지 바로 알려 줌(화면), 받을 때 다시 검사(passOf)
const PASS2 = (what = "비밀번호") => h`<div class="pw" data-pw><label>${what}<small>8자 이상으로 입력해 주세요.</small><input name="pass" type="password" required minlength="8" maxlength="72" autocomplete="new-password"></label><p class="chk" data-len>8자 이상</p><label>${what} 다시 입력<input name="pass2" type="password" required minlength="8" maxlength="72" autocomplete="new-password"></label><p class="chk" data-same aria-live="polite">두 비밀번호가 같음</p><label class="tick"><input type="checkbox" data-show><span>입력한 비밀번호 보기</span></label></div>`;
const PASS = PASS2();
const passOf = (f: FormData) => { const p = String(f.get("pass") ?? ""); if (p.length < 8 || p.length > 72) stop("비밀번호는 8자 이상으로 입력해 주세요."); if (p !== String(f.get("pass2") ?? "")) stop("두 비밀번호가 달라요. 다시 입력해 주세요."); return p; };
const saved = (c: C, phone = "") => (c.url.searchParams.get("pw") ? h`<p class="ok"><b>비밀번호가 설정됐어요.</b><br>${phone ? `다음부터 전화번호 ${tel(phone)}와 이 비밀번호로 로그인하세요.` : "다음부터 이 비밀번호로 로그인하세요."}</p>` : "");

/* ---------- 손님 화면 ---------- */
const SEASON = [["1~4월", "양봉장 선택과 계약", "악수하는 회사 직원과 농부"], ["5~6월", "채밀과 기록 등록", "벌집 위에서 바쁘게 움직이는 꿀벌"], ["7~8월", "품질 검사와 포장", "벌집틀을 들어 살펴보는 양봉 농부"], ["9월", "추석 전 납품", "선물 상자에 담긴 꿀병"]];
const FACT = h`<p class="small">과일과 씨앗을 얻는 세계 작물의 약 75%가 벌 같은 꽃가루 매개자의 도움을 받아요. <span class="nw">(유엔식량농업기구)</span></p>`;
async function home(c: C) {
  const all = await openFarms(), gray = await tally(), real = all.length, l = real ? all.slice(0, 3) : examples(), sum = real + total(gray);
  return page({ card: "회사 한 곳과 양봉장 한 곳을 연결하는 국산 꿀 선물 서비스예요.", title: NAME, home: true, wide: true, who: role(c), top: h`<section class="hero main"><div><div class="txt stack"><h1>꿀벌이 사라져도 인류는 살아요.<br>다만, 달콤한 천연 꿀은<br>영영 먹을 수 없어요.</h1><p>올해 임직원 선물은 국산 꿀로 준비하세요.</p></div>${shot("hero-full", "아까시 꽃 아래 나무 탁자에 놓인 꿀 네 병. 연한 노랑부터 짙은 밤색까지 색이 다르다", 1080, 1440)}</div></section>`, body: h`
<nav class="two" aria-label="시작하기"><a href="${at("/start")}"><span class="pic"><img src="/nugahae/images/honey/building.webp" alt=""></span><span class="t"><b>기업 고객</b><span>임직원 선물 신청</span></span></a><a href="${at("/join")}"><span class="pic"><img src="/nugahae/images/honey/hands.webp" alt=""></span><span class="t"><b>양봉농가</b><span>입점 심사 신청</span></span></a></nav>
<section class="stack"><h2>회사 한 곳과 양봉장 한 곳의<br>연간 구매 계약</h2><p>봄에 양봉장을 선택해 계약하고, 그해 생산한 꿀을 명절 선물로 받아요. 회사는 믿을 수 있는 선물을 준비하고, 농가는 안정적인 판로를 확보해요.</p></section>
<section style="margin-top:0!important"><ol class="jars">${SEASON.map(([m, t, a], i) => h`<li><img src="/nugahae/images/honey/step-${i + 1}.webp" alt="${a}" width="600" height="800" loading="lazy"><div><b>${m}</b><span>${t}</span></div></li>`)}</ol><p class="sub small" style="margin-top:14px">선물 상자 사진은 AI로 만든 연출 사진이에요.</p></section>
<section class="mapsec"><div class="stack"><h2>전국 양봉장 <span class="num">${sum.toLocaleString("ko-KR")}</span>곳을<br>조사했어요</h2><p>${real ? h`그중 ${real}곳은 자격을 확인했어요. 나머지는 아직 계약하지 않은 곳이에요.` : "공개된 자료에서 찾은 곳이고, 아직 계약하지 않았어요."}${total(gray) > 200 ? " 꿀을 파는 곳으로 신고된 상호도 섞여 있어요." : ""} 자격이 확인된 양봉장부터 예약을 받아요.</p>${combKey(all)}<a class="btn dark" href="${at("/farms")}">우리 지역 양봉장 보기</a></div>${combMap(all, gray)}</section>
<section class="stack" style="gap:18px"><h2>${real ? "자격이 확인된 양봉장이에요" : "양봉장 소개 페이지 예시"}</h2><div class="cards">${l.map(card)}</div></section>`, end: h`<section class="end"><div><div class="stack" style="gap:20px"><h2>직원에게는 좋은 선물,<br>농가에는 안정적인 판로,<br>자연에는 건강한 생태계.</h2>${FACT}<a class="btn gold" href="${at("/start")}">예상 금액 확인하기</a></div>${shot("gift", "초록색 상자에 담긴 나무 뚜껑 꿀병과 하얀 아까시 꽃", 864, 850, "AI로 만든 연출 사진. 실제 병과 상자는 다를 수 있어요")}</div></section>` });
}
type Lead = { id: string; name: string; area: string; city: string; src: string; url: string; state: string };
// 처음 목록은 한 번만 넣는다. 이미 있는 줄(숨긴 곳 포함)은 건드리지 않는다
let seeded = false;
async function seed() { if (!seeded) { for (const [i, n, a, ci, src, url] of LEADS) await sql`insert into honey.leads values (${i}, ${n}, ${a}, ${ci}, ${src}, ${url}, 'on', ${kst()}) on conflict (id) do nothing`; seeded = true; } }
type Tally = Map<string, number>;
async function tally(): Promise<Tally> { await seed(); return new Map((await sql`select area, count(*)::int n from honey.leads where state = 'on' group by area`).map((x) => [x.area as string, x.n as number])); }
const total = (t: Tally) => [...t.values()].reduce((a, n) => a + n, 0);
async function leadOf(lid: string) { await seed(); return (await sql`select * from honey.leads where id = ${lid} and state = 'on'`)[0] as unknown as Lead | undefined; }
const like = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;
const PER = 60;
// 벌집 지도. 흰 칸은 자료로 찾아 둔 곳, 검은 칸은 자격을 확인한 곳. 예시는 세지 않는다
const COMB: [string, number, number][] = [["인천", 0.5, 0], ["경기", 1.5, 0], ["강원", 2.5, 0], ["충남", 0, 1], ["세종", 1, 1], ["충북", 2, 1], ["경북", 3, 1], ["전북", 0.5, 2], ["대전", 1.5, 2], ["대구", 2.5, 2], ["울산", 3.5, 2], ["전남광주", 1, 3], ["경남", 2, 3], ["부산", 3, 3], ["제주", 0.5, 4]];
const hex = (x: number, y: number, w: number) => [[0, -1.1547], [1, -0.5774], [1, 0.5774], [0, 1.1547], [-1, 0.5774], [-1, -0.5774]].map(([a, b]) => `${(x + (a * w) / 2).toFixed(1)},${(y + (b * w) / 2).toFixed(1)}`).join(" ");
function combMap(all: Farm[], gray: Tally) {
  return h`<nav class="comb" aria-label="지도에서 지역 선택"><svg viewBox="0 0 450 456" role="group">${COMB.map(([a, cx, cy]) => {
    const on = all.filter((f) => !f.sample && f.area === a).length, n = on + (gray.get(a) ?? 0), x = 50 + cx * 100, y = 58 + cy * 86, name = a === "전남광주" ? "전남·광주" : a;
    const cell = h`<polygon points="${hex(x, y, 94)}"/><text x="${x}" y="${n ? y - 8 : y + 7}">${name}</text>${n ? h`<text class="n" x="${x}" y="${y + 24}">${n}</text>` : ""}`;
    return n ? h`<a href="${at(`/farms?area=${encodeURIComponent(a)}`)}" class="${on ? "on" : ""}" aria-label="${name} ${n}곳${on ? `, 자격 확인 ${on}곳` : ""}">${cell}</a>` : h`<g class="no">${cell}</g>`;
  })}</svg></nav>`;
}
const combKey = (all: Farm[]) => h`<p class="key"><span><i></i>조사한 양봉장</span><span><i class="on"></i>자격을 확인한 양봉장${all.some((f) => !f.sample) ? "" : " (첫 선정 전이에요)"}</span></p>`;
const leadCard = (x: Lead) => h`<a class="lead" href="${at(`/lead/${x.id}`)}"><span class="th" aria-hidden="true">${x.name.replace(/[^가-힣0-9]/g, "")[0] ?? "꿀"}</span><b>${x.name}</b><small>${x.city} · 입점 전</small></a>`;
async function leadPage(c: C, lid: string, e?: string) {
  const x = await leadOf(lid); if (!x) return none(); const k = await callNow(), first = !(await openFarms()).some((f) => f.place.startsWith(x.area));
  return page({ card: `${x.area} 양봉장. 아직 입점하지 않은 곳이에요.`, title: x.name, who: role(c), status: e ? 400 : 200, body: h`<div class="stack"><span class="chips"><span class="chip off">입점 전</span></span><h1>${x.name}</h1><p class="sub">${x.area} ${x.area === "세종" ? "" : x.city}</p></div>${err(e)}
<p class="ok"><b>아직 입점하지 않은 양봉장이에요.</b><br>계약하거나 자격을 확인한 곳이 아니에요. 예약은 할 수 없어요.</p>
<section class="gain"><div class="stack" style="gap:6px"><p><b>${x.name} 대표님이신가요?</b></p><h2>${k.shut ? h`다음 모집을<br>먼저 안내받으세요` : first ? h`${x.area}의 첫 번째<br>선정 양봉장에 도전하세요` : h`기업 선물 양봉장에<br>도전하세요`}</h2></div><ol><li>${ico("deal", "k")}<div><b>기업과 연간 계약</b><span>한 번에 ${MIN}~${MOST.toLocaleString("ko-KR")}세트를 납품해요.</span></div></li><li>${ico("won", "k")}<div><b>계약금 30% 선지급</b><span>채밀 전에 판매처가 정해져요.</span></div></li><li>${ico("name", "k")}<div><b>양봉장 이름으로 소개</b><span>전용 페이지와 선정 증서를 제공해요.</span></div></li></ol><p>${k.shut ? "올해 모집은 끝났어요." : h`<b>${k.year}년 모집 ${k.seats}곳 중 ${k.seats - k.taken}곳 남음</b>${k.until ? h`<br>${kday(k.until)} 마감` : ""}`}</p><a class="btn dark" href="${at(`/join?lead=${x.id}`)}">예상 납품 금액 확인하기</a><p class="small">신청비와 수수료는 없어요. <a href="${at("/farm/sample1")}">선정 양봉장 페이지 예시 보기</a></p></section>
${x.src === BULK_SRC ? h`<p>꿀을 병에 담아 파는 곳으로 신고된 상호예요. 벌을 직접 기르는지는 아직 확인하지 않았어요.</p>` : ""}<p>공개된 자료에서 상호와 지역만 표시했어요. <a href="${x.url}" target="_blank" rel="noopener nofollow">${x.src} 보기</a></p>
<details><summary class="sub">이 양봉장을 목록에서 삭제하고 싶어요</summary><form method="post" action="${at(`/lead/${x.id}`)}" data-ask="목록에서 삭제할까요?" class="stack" style="margin-top:12px"><p class="small">누르면 바로 삭제되고, 다시 등록하지 않아요.</p><button class="btn line">목록에서 삭제 요청</button></form></details><a href="${at("/farms")}">전국 양봉장으로 돌아가기</a>` });
}
async function leadPost(c: C, lid: string) { await limit(`lead|${c.ip}`, 10); await sql`update honey.leads set state = 'off' where id = ${lid} and state = 'on'`; return go("/farms"); }
async function adminLead(c: C, lid: string) {
  const f = c.form!, what = clean(f.get("do"));
  if (what === "add") {
    const area = AREAS.find((a) => a === f.get("area")) ?? stop("시·도를 선택해 주세요."), city = area === "세종" ? "세종시" : text(f, "city", "시·군·구를", 12, 2), url = clean(f.get("url")).slice(0, 300), name = text(f, "name", "양봉장 이름을", 24, 2);
    if (!/^https?:\/\/\S+\.\S+/.test(url)) stop("어디에 공개된 곳인지 주소를 입력해 주세요."); if (/google\.|goo\.gl/.test(url)) stop("구글 지도 내용은 옮겨 저장할 수 없어요. 농장 홈페이지나 공공 쇼핑몰 주소를 입력해 주세요.");
    if ((await sql`select 1 from honey.leads where name = ${name} and area = ${area} and city = ${city}`).length) stop("이미 있는 양봉장이거나, 빼 달라고 한 곳이에요.");
    await sql`insert into honey.leads values (${id()}, ${name}, ${area}, ${city}, ${text(f, "src", "자료 이름을", 30, 2)}, ${url}, 'on', ${kst()})`;
  } else if (what === "bulk") {
    let raw: unknown; try { raw = JSON.parse(String(f.get("rows") ?? "")); } catch { stop("파일을 먼저 선택해 주세요."); }
    await seed(); const have = new Set((await sql`select name, area, city from honey.leads`).map((x) => `${nameKey(x.name)}|${x.area}|${x.city}`)), rows = pickAll(raw).filter((x) => !have.has(`${nameKey(x.name)}|${x.area}|${x.city}`)).map((x) => ({ ...x, src: BULK_SRC, url: BULK_URL, state: "on", created: kst() }));
    let n = 0; for (let i = 0; i < rows.length; i += 1000) n += (await sql`insert into honey.leads ${sql(rows.slice(i, i + 1000))} on conflict (id) do nothing`).count;
    return go(`/admin/farms?new=${n}`);
  } else if (what === "off" || what === "on") await sql`update honey.leads set state = ${what} where id = ${lid} and state <> 'join'`;
  return go("/admin/farms");
}
async function farms(c: C) {
  const all = await openFarms(), gray = await tally(), open = openAreas(all), more = AREAS.filter((a) => !open.includes(a) && gray.get(a)), pick = [...open, ...more].find((a) => a === c.url.searchParams.get("area")) ?? "", q = clean(c.url.searchParams.get("q")).slice(0, 20), l = (pick ? all.filter((f) => f.area === pick) : all).filter((f) => !q || (!f.sample && `${f.name} ${f.place}`.includes(q))), on = (x: boolean) => (x ? new Raw('aria-current="page"') : ""), chip = (a: string, k: string) => h`<a href="${at(`/farms?area=${encodeURIComponent(a)}`)}" class="${k}" ${on(a === pick)}>${a}</a>`;
  const whole = !pick && !q, sum = total(gray) + all.filter((f) => !f.sample).length, cond = sql`state = 'on' and (${!pick} or area = ${pick}) and (${!q} or name ilike ${like(q)} or city ilike ${like(q)} or replace(name, ' ', '') ilike ${like(q.replace(/\s/g, ""))})`;
  const n = whole ? 0 : (await sql`select count(*)::int n from honey.leads where ${cond}`)[0].n as number, last = Math.max(1, Math.ceil(n / PER)), p = Math.min(last, Math.max(1, parseInt(c.url.searchParams.get("p") ?? "1") || 1));
  const g = (whole ? await sql`select * from (select *, row_number() over (partition by area order by (src = ${BULK_SRC}), city, name) k from honey.leads where state = 'on') x where k <= 4` : await sql`select * from honey.leads where ${cond} order by area, city, name limit ${PER} offset ${(p - 1) * PER}`) as unknown as Lead[];
  const to = (x: number) => at(`/farms?${new URLSearchParams({ ...(pick ? { area: pick } : {}), ...(q ? { q } : {}), p: String(x) })}`);
  return page({ card: "우리 지역 양봉장을 검색해 보세요.", title: pick ? `${pick} 양봉장` : "전국 양봉장", wide: true, who: role(c), body: h`<div class="stack"><h1>${pick || "전국"} 양봉장</h1><p class="sub">${all.length ? "색이 있는 곳은 자격을 확인한 양봉장이에요. 흑백은 아직 입점하지 않은 곳이에요." : `현재 ${(await callNow()).year}년 양봉장을 선정하고 있어요. 아래는 공개된 자료로 조사한 입점 전 양봉장이에요.`}</p></div>
${whole ? h`<section class="mapsec"><div class="stack"><h2><span class="num">${sum.toLocaleString("ko-KR")}</span>곳을 조사했어요</h2><p>지역을 누르면 그 지역 양봉장만 볼 수 있어요.</p>${combKey(all)}</div>${combMap(all, gray)}</section>` : h`<nav class="areas" aria-label="지역 선택"><a href="${at("/farms")}" ${on(!pick)}>전국</a>${open.map((a) => chip(a, ""))}${more.map((a) => chip(a, "none"))}</nav>`}
<form class="find" action="${at("/farms")}" role="search">${pick ? h`<input type="hidden" name="area" value="${pick}">` : ""}<input name="q" value="${q}" maxlength="20" aria-label="양봉장 찾기" placeholder="양봉장 이름이나 시·군"><button class="btn">찾기</button></form>
${l.length ? h`<div class="cards">${l.map(card)}</div>` : ""}
${g.length ? h`<section class="leads"><h2>입점 전 양봉장${whole ? "" : h` <span class="num">${n.toLocaleString("ko-KR")}</span>곳`}</h2><p class="sub small">공개된 자료에서 상호와 지역만 표시했어요. 계약한 곳이 아니어서 선택할 수 없어요.${total(gray) > 200 ? " 꿀을 파는 곳으로 신고된 상호도 섞여 있어요." : ""}</p>${whole ? AREAS.filter((a) => gray.get(a)).map((a) => h`<h3>${a} <span>${gray.get(a)!.toLocaleString("ko-KR")}</span>${gray.get(a)! > 4 ? h`<a href="${at(`/farms?area=${encodeURIComponent(a)}`)}" aria-label="${a} 양봉장 모두 보기">모두 보기</a>` : ""}</h3><div>${g.filter((x) => x.area === a).map(leadCard)}</div>`) : h`<div>${g.map(leadCard)}</div>`}${last > 1 && !whole ? h`<nav class="pager" aria-label="쪽 넘기기">${p > 1 ? h`<a class="btn line" href="${to(p - 1)}">이전</a>` : ""}<span class="num">${p} / ${last}</span>${p < last ? h`<a class="btn line" href="${to(p + 1)}">다음</a>` : ""}</nav>` : ""}</section>` : q && !l.length ? h`<p class="ok">찾는 양봉장이 아직 없어요. 다른 이름이나 시·군으로 검색해 보세요.</p>` : ""}
<section class="box"><h2>${pick || "우리 지역"} 양봉장 더 보기</h2><p class="sub">이 목록에 없는 양봉장은 네이버 지도에서 확인할 수 있어요.</p><a class="btn line" href="https://map.naver.com/p/search/${encodeURIComponent(`${pick ? `${pick} ` : ""}양봉장`)}" target="_blank" rel="noopener">네이버 지도에서 보기</a></section>
<p class="sub">양봉농가이신가요? <a href="${at("/join")}">입점 심사를 신청해 주세요</a>.</p>` });
}
// 모든 양봉장 페이지는 이 순서 하나로만 그린다: 사진, 이름, 한눈에, 꿀, 이야기, 사진 두 장, 확인, 세트, 예약
async function farmPage(c: C, fid: string) {
  const f = [...(await openFarms()), ...examples()].find((x) => x.id === fid); if (!f) return none();
  const ks = await kits(), wait = h`<span class="sub">준비 중이에요</span>`, year = +kst().slice(0, 4), pic = (k: string, alt: string) => h`<figure>${k ? h`<img src="${at(`/img/${k}`)}" alt="${f.name} ${alt}" loading="lazy">` : blank}<figcaption>${alt}${k ? "" : " 사진 준비 중"}</figcaption></figure>`;
  const marks: Mark[] = [{ ok: f.sample ? null : true, name: "양봉농가 등록증", text: f.sample ? "이름과 등록번호를 확인해요" : `이름과 등록번호를 확인했어요 (${kday(f.checked)})` }, { ok: f.sample ? null : true, name: "관할 관청 확인", text: f.sample ? "시·군·구청에 등록 여부를 확인해요" : `${f.office || "시·군·구청"}에 등록 여부를 확인했어요` }, { ok: f.sample ? null : true, name: "대표자 통화", text: f.sample ? "대표자와 직접 통화해요" : "대표자와 직접 통화했어요" }, { ok: null, name: "계약 전 재확인", text: "현장을 확인하고, 구매 기업의 확인을 받은 뒤 계약해요" }];
  return page({ card: f.sample ? "양봉장 소개 페이지 예시예요." : `${f.place} 양봉장. 자격을 확인했어요.`, title: f.name, who: role(c), body: h`<div class="farm"><div class="top">${photo(f)}</div>
<div class="stack"><div class="who">${face(f, "big")}<div><span class="chips">${badge(f)}</span><h1>${f.name}</h1><p class="sub small">${f.place}${f.since ? ` · ${Math.max(1, year - f.since + 1)}년차 양봉농가` : ""}</p></div></div></div>
<section><h2>어떤 분이 농사를 짓나요?</h2><p>${f.intro ? lines(f.intro) : wait}</p>${f.tale.why ? h`<h3>양봉을 시작한 계기</h3><p>${lines(f.tale.why)}</p>` : ""}${f.face ? "" : h`<p class="sub small">${f.sample ? "이 페이지 위쪽에 농민 사진이 표시돼요." : "농민 사진은 준비 중이에요."}</p>`}</section>
<section><h2>1년 농사는 이렇게 지어요</h2><ol class="season">${YEAR.map(([k, m, n, d], j) => h`<li style="--c:${["#d9dfe3", "#cfe3b4", HUES[0][2], HUES[2][2], HUES[3][2]][j]}"><span class="sub small">${m}</span><b>${n}</b><p class="${f.tale[k] ? "" : "sub"}">${lines(f.tale[k] || d)}</p></li>`)}</ol>${YEAR.every(([k]) => f.tale[k]) ? "" : h`<p class="sub small">회색 글은 일반적인 양봉 일정이에요.</p>`}</section>
<section class="heart"><h2>어떤 마음으로 농사를 짓나요?</h2>${f.tale.word ? h`<blockquote>${lines(f.tale.word)}</blockquote>` : ""}${f.tale.learn ? h`<h3>중요하게 생각하는 점</h3><p>${lines(f.tale.learn)}</p>` : f.tale.word ? "" : wait}${f.sample ? h`<p class="small">사람과 이야기는 화면 예시로 작성했어요.</p>` : ""}</section>
<section><h2>생산하는 꿀</h2>${f.flowers.length ? h`<ul class="fl">${f.flowers.map((x) => { const u = HUES.find(([n]) => x.replace(/꿀|꽃/g, "").startsWith(n) || (n === "아까시" && /아카시/.test(x))); return h`<li><i style="background:${u?.[2] ?? "#e9c46a"}"></i><b>${x}</b><span>${u ? `${u[1]} 무렵` : ""}</span></li>`; })}</ul>` : wait}${f.best ? h`<p>${lines(f.best)}</p>` : ""}</section>
<section><h2>양봉장 둘러보기</h2><div class="pics">${pic(f.hive, "벌통")}${pic(f.work, "채밀 작업")}</div></section>
<section><h2>양봉장 정보</h2><dl class="kv"><dt>지역</dt><dd>${f.place}</dd><dt>양봉 경력</dt><dd>${f.since ? `${Math.max(1, year - f.since + 1)}년차` : wait}</dd><dt>양봉 방식</dt><dd>${f.moves ? "이동 양봉" : "고정 양봉"}</dd><dt>올해 예약</dt><dd>${f.sample ? "예시(예약 불가)" : f.open ? "가능" : "마감"}</dd></dl></section>
<section><h2>${f.sample ? "확인 절차" : "확인 내역"}</h2>${markList(marks)}</section>
<section><h2>선물 세트</h2><ul class="kits">${ks.map((k) => h`<li><span><b>${k.name}</b><small>${MIN}세트부터</small></span><strong class="num">${won(k.price)}</strong></li>`)}</ul></section></div>
<div class="dock"><a class="btn" href="${at(f.sample || !f.open ? "/start" : `/start?farm=${f.id}#ask`)}">${f.sample || !f.open ? "우리 회사 선물 신청하기" : "이 양봉장에 예약하기"}</a></div>` });
}
const WHY = h`<section class="stack"><h2>풍년에도 판로가 부족한<br>국내 양봉농가</h2><p>올해 꿀 생산은 늘었지만, 저가 수입 꿀이 증가하면서 국산 꿀 재고가 쌓이고 있어요.</p>
<ul class="facts"><li><b class="num">90.7%</b><div class="cmp" aria-hidden="true"><span>2025년</span><i style="width:52.4%"></i><span>2026년</span><i class="on" style="width:100%"></i></div><span>2026년 1~11월 베트남산 천연꿀 수입량 증가율(전년 같은 기간 대비)</span></li><li><b>1만 드럼</b><div class="cmp" aria-hidden="true"><span>저장고</span><i style="width:30%"></i><span>보관량</span><i class="on" style="width:100%"></i></div><span>8월 기준 한국양봉농협 보관량. 지하 저장고의 용량은 약 3천 드럼이에요</span></li></ul><p class="sub small">자료: 관세청 수출입무역통계, 한국양봉농협. <a href="https://www.chukkyung.co.kr/news/articleView.html?idxno=84399" target="_blank" rel="noopener">축산경제신문 2026년 12월 기사</a></p>
<p><b>기존 명절 선물 예산으로 도울 수 있어요.</b> 별도의 예산을 마련하지 않아도 돼요.</p></section>
<section class="stack"><h2>국산 꿀 선물의 가치</h2><p>한 번의 구매가 직원과 농가, 자연과 사회에 도움이 돼요.</p><ul class="why"><li>${ico("gift")}<div><span>직원</span><b>생산 정보가 확인되는 선물</b>생산자와 채밀 날짜, 채밀 장소를 확인할 수 있어요.</div></li><li>${ico("won")}<div><span>농가</span><b>안정적인 판로와 소득</b>채밀 전에 판매처가 정해지고, 계약금을 먼저 받을 수 있어요.</div></li><li>${ico("bee")}<div><span>자연</span><b>꿀벌 사육 유지에 기여</b>꿀이 판매되어야 농가가 계속 벌을 기를 수 있어요.</div></li><li>${ico("apple")}<div><span>사회</span><b>먹거리 생산에 기여</b>과일과 씨앗을 얻는 세계 작물의 약 75%가 꽃가루 매개자의 도움을 받아요. <span class="nw">(유엔식량농업기구)</span></div></li></ul></section>
<section class="box"><h2>구매 기업에 제공하는 자료</h2><ul class="marks"><li class="y"><b>생산 기록과 검사 성적서</b><span>채밀 날짜와 장소, 검사 성적서를 진행 화면에서 확인할 수 있어요</span></li><li class="y"><b>기여 확인서</b><span>구매한 양봉장과 수량이 기재된 문서예요. 사내 소식과 사회공헌 자료로 활용할 수 있어요</span></li><li class="y"><b>구매 품의서 양식</b><span>작성된 품의서를 복사해 바로 사용할 수 있어요</span></li></ul></section><a class="btn" href="#ask">예상 금액 확인하기</a>`;
// 회사가 결재에 붙이는 구매 품의서. data-f 와 data-pct 칸은 위 계산기 값으로 채워지고, data-l 줄이 그대로 복사된다
const f_ = (k: string) => h`<span data-f="${k}">-</span>`;
const draftDoc = (bond: boolean) => h`<section class="memo" aria-labelledby="memoh"><div class="stack" style="gap:4px"><h2 id="memoh">구매 품의서 양식</h2><p class="sub">선택한 세트와 금액이 자동으로 입력돼요.</p></div>
<article class="draft"><h3 data-l>구매 품의서(안)</h3><p class="ttl" data-l><b>제목</b> ${f_("due")} 임직원 선물(국산 천연꿀) 구매의 건</p>
<h4 data-l>1. 목적</h4><p data-l>임직원 선물을 국산 천연꿀로 구매하여 복리후생을 도모하고, 수입 꿀 증가와 소비 부진으로 재고 부담을 겪는 국내 양봉농가의 안정적인 판로 확보에 기여하고자 함.</p><p class="nb" data-l>※ 2026년 1~11월 베트남산 천연꿀 수입량, 전년 동기 대비 90.7% 증가(관세청 수출입무역통계)</p>
<h4 data-l>2. 구매 개요</h4><table><tbody><tr data-l><th scope="row">품목</th><td>국산 천연꿀 ${f_("kit")}</td></tr><tr data-l><th scope="row">수량</th><td>${f_("count")}</td></tr><tr data-l><th scope="row">단가</th><td>${f_("price")}</td></tr><tr data-l><th scope="row">예상 금액</th><td><b>${f_("total")}</b></td></tr><tr data-l><th scope="row">납품 기한</th><td>${f_("day")}</td></tr><tr data-l><th scope="row">공급사</th><td>디시전에스</td></tr></tbody></table><p class="nb" data-l>※ 세금과 최종 금액은 견적서 기준</p>
<h4 data-l>3. 대금 지급 조건</h4><table class="pay"><thead><tr data-l><th scope="col">구분</th><th scope="col">비율</th><th scope="col">금액</th></tr></thead><tbody>${PAYS.map((p) => h`<tr data-l><td><b>${p.name}</b><small>${p.doc}</small></td><td>${p.pct}%</td><td data-pct="${p.pct}">-</td></tr>`)}</tbody></table>
<h4 data-l>4. 계약 조건</h4><p class="li" data-l>가. 채밀 일자와 장소를 기록으로 제출받음.</p><p class="li" data-l>나. 품질 검사에 합격한 꿀만 납품받음.</p><p class="li" data-l>다. 흉작 등으로 공급이 어려운 경우, 협의하여 양봉장을 대체하거나 기지급금을 환불받음.</p>${bond ? h`<p class="li" data-l>라. 선지급 대금에 대하여 선금보증보험 증권을 제출받음.</p>` : ""}
<h4 data-l>5. 기대 효과</h4><p class="li" data-l>가. 기존 선물 예산의 범위 안에서 집행 가능.</p><p class="li" data-l>나. 구매량과 양봉장이 기재된 기여 확인서를 발급받아 사회공헌 활동 자료로 활용.</p><p class="li" data-l>다. 생산지, 채밀 일자, 검사 결과가 확인되는 선물로 임직원 신뢰 제고.</p>
<p class="ttl last" data-l>붙임: 견적서 1부. 끝.</p></article><button type="button" class="btn line" data-draft>문서 전체 복사하기</button><p class="sub small">한글, 워드, 전자결재에 붙여 넣어 사용하세요.</p></section>`;
async function safeNow(): Promise<Safe> { const o: Safe = {}; for (const x of await sql`select k, v from honey.settings where k in ('safe_bond', 'safe_pl')`) o[x.k === "safe_bond" ? "bond" : "pl"] = JSON.parse(x.v); return o; }
async function safePage(c: C) { return page({ card: "계약금 보증과 품질 보상 제도를 안내해요.", title: "안심 보장", who: role(c), body: safeBody(await safeNow(), kst(), (k) => at(`/img/${k}`), at("/start")) }); }
// 회사는 열린 지역을 고르고, 그 안의 양봉장 하나를 고른다
// 기본은 회사와 가까운 양봉장 추천, 원하면 직접 고른다
function pickFarm(c: C, fs: Farm[], f: Farm | undefined, note: string) {
  const areas = openAreas(fs), own = !!fs.length && (c.form ? c.form.get("how") === "pick" : !!f), other = !!val(c, "other", c.form ? "" : "1");
  const local = h`<span><b>우리 지역 양봉장 추천받기</b><small>회사 주소와 가까운 양봉장을 추천해 드려요. 확인한 뒤 확정하면 돼요.</small></span>`;
  if (!fs.length) return h`<div class="stack" style="gap:8px"><span class="lab">양봉장 배정</span><div class="ok">${local}<p class="sub small" style="margin-top:6px">${note}</p></div></div>`;
  return h`<fieldset class="fpick how" data-areas="${f?.area ?? (areas.length === 1 ? areas[0] : "")}"><legend class="lab">양봉장 배정</legend><div class="pick"><label><input type="radio" name="how" value="local" ${own ? "" : "checked"}>${local}</label><label><input type="radio" name="how" value="pick" ${own ? "checked" : ""}><span><b>직접 선택하기</b><small>양봉장이 있는 지역에서 고를 수 있어요.</small></span></label></div>
<div class="own"><div class="areas js">${areas.map((a) => h`<button type="button" data-area="${a}" aria-pressed="false">${a}</button>`)}</div><p class="sub" data-hint hidden>지역을 먼저 선택해 주세요.</p>
<div class="pick">${fs.map((x) => h`<label data-in="${x.area}"><input type="radio" name="want" value="${x.id}" ${x.id === f?.id ? "checked" : ""}><span class="th">${photo(x)}</span><span><b>${x.name}</b><small>${x.place}${x.flowers.length ? ` · ${x.flowers.join(", ")}` : ""}</small></span></label>`)}</div>
<label class="tick"><input type="checkbox" name="other" value="1" ${other ? "checked" : ""}><span>선택한 양봉장이 어려운 경우 다른 양봉장으로 배정해도 괜찮아요.</span></label></div></fieldset>`;
}
async function start(c: C, e?: string) {
  const safe = await safeNow();
  const ks = await kits(), want = String(val(c, "want", c.url.searchParams.get("farm") ?? "")), all = await openFarms(), cn = await callNow(), fs = all.filter((x) => x.open), f = fs.find((x) => x.id === want), ds = dues(), kit = val(c, "set", "b"), due = val(c, "due", ds[0]?.[0] ?? "day");
  return page({ card: "세트와 수량을 선택하면 예상 금액을 바로 확인할 수 있어요.", title: "우리 회사 선물 신청", who: role(c), status: e ? 400 : 200, top: e ? undefined : h`<section class="hero say"><div><div class="stack"><p><b>농가와 자연, 사회를 생각하는 소비</b></p><h1>임직원 선물 신청</h1><p>세트와 수량을 선택하면 예상 금액을 확인할 수 있어요.</p></div></div></section>${shot("office", "사무실에서 직원들이 초록색 상자에서 꿀병을 꺼내 보며 웃는 모습", 1248, 620)}`, body: h`${e ? "" : WHY}<div class="stack" id="ask"><h2>우리 회사 선물 신청</h2><p class="sub">신청만으로 계약되지 않아요. 상담과 양봉장 확정 후 계약을 진행해요.</p></div>${err(e)}
<form method="post" action="${at("/start")}" class="stack" style="gap:24px" data-calc>${pickFarm(c, fs, f, all.length ? "올해 예약이 마감됐어요. 예약 가능한 양봉장이 생기면 안내해 드려요." : `${cn.year}년 양봉장을 ${cn.until && !cn.shut ? `${kday(cn.until)}까지 ` : ""}선정하고 있어요. 선정이 끝나면 추천해 드려요.`)}
<fieldset style="border:0;margin:0;padding:0"><legend class="lab">선물 시기</legend><div class="pick">${ds.map(([d, n]) => h`<label><input type="radio" name="due" value="${d}" data-name="${n}" ${due === d ? "checked" : ""}><span>${n} <small>${kday(d)}</small></span></label>`)}<label><input type="radio" name="due" value="day" ${due === "day" ? "checked" : ""}><span>기타(창립기념일 등)</span></label></div><div id="day" style="margin-top:12px"><label>납품 희망일<input type="date" name="day" min="${kst(60)}" max="${kst(600)}" value="${val(c, "day")}"></label></div></fieldset>
<fieldset style="border:0;margin:0;padding:0"><legend class="lab">세트 선택</legend><div class="pick sets">${ks.map((k) => h`<label><input type="radio" name="set" value="${k.key}" data-kit="${k.name}" data-won="${k.price}" data-g="${k.grams}" data-max="${most(k.grams)}" ${kit === k.key ? "checked" : ""}><span class="jw">${jar(1, HUES[1][2], Math.min(1, 0.55 + k.grams / 1300))}</span><span><b>${k.name}</b><small>한 세트 ${won(k.price)}</small></span></label>`)}</div></fieldset>
<div class="cnt" data-min="${MIN}"><label for="count">수량<small data-range>${ks.map((k) => `${k.name}은 ${MIN}~${most(k.grams).toLocaleString("ko-KR")}세트`).join(", ")}</small></label><div><button type="button" data-step="-10" aria-label="10세트 줄이기">−</button><input id="count" name="count" inputmode="numeric" required maxlength="4" value="${val(c, "count", "250")}"><button type="button" data-step="10" aria-label="10세트 늘리기">+</button></div><p class="small" data-note aria-live="polite"></p></div>
<div class="deal">${shot("gift", "초록색 상자에 담긴 나무 뚜껑 꿀병과 하얀 아까시 꽃", 864, 850, "AI로 만든 연출 사진. 실제 병과 상자는 다를 수 있어요")}<div class="sum" aria-live="polite"><span class="sub">예상 금액</span><b class="big num" id="total"></b><span class="num" id="kg"></span><p class="small" style="margin-top:8px">꿀, 병과 상자, 회사 이름 띠지, 검사, 한 곳 배송비가 포함된 금액이에요. 세금과 최종 금액은 견적서로 안내해 드려요.</p></div></div>
<section class="plan" aria-labelledby="planh"><h2 id="planh">대금 지급 일정</h2><p class="sub">계약금, 중도금, 잔금으로 나누어 단계별로 지급해요.</p><ol>${PAYS.map((p, j) => h`<li style="--c:${HUES[j][2]};--w:${p.pct}"><div class="top"><b>${p.name} <i>${p.pct}%</i></b><strong class="num" data-pct="${p.pct}"></strong></div><span class="when">${p.when}</span><em>${p.wit}</em><span>${p.why}</span></li>`)}</ol><p class="bad"><b>흉작으로 납품이 어려운 경우</b> 동의를 받아 다른 양봉장으로 변경하고, 변경이 어려우면 받은 금액을 환불해요.</p></section>
${brief(safe, kst(), at("/safe"))}
${draftDoc(alive(safe.bond, kst()))}
<label>띠지 문구<small>입력하지 않으면 회사 이름만 표시돼요. 나중에 변경할 수 있어요.</small><input name="band" maxlength="30" value="${val(c, "band")}" placeholder="예: 한 해 동안 고마워요"></label>
<label>회사 이름<input name="company" required maxlength="40" autocomplete="organization" value="${val(c, "company", c.buyer?.company)}"></label><div class="row"><label>회사 시·도<select name="sido" required><option value="">선택</option>${Object.keys(NEAR).map((a) => h`<option value="${a}" ${val(c, "sido", (c.buyer?.region ?? "").split(" ")[0]) === a ? "selected" : ""}>${a === "전남광주" ? "전남·광주" : a}</option>`)}</select></label><label>시·군·구<input name="region" required maxlength="20" value="${val(c, "region", (c.buyer?.region ?? "").split(" ").slice(1).join(" "))}" placeholder="예: 충주시"></label></div>
<label>담당자 이름<input name="person" required maxlength="20" autocomplete="name" value="${val(c, "person", c.buyer?.person)}"></label><label>전화번호<input name="phone" type="tel" required maxlength="14" autocomplete="tel" value="${val(c, "phone", c.buyer?.phone)}"></label><label>이메일<small>견적서를 받을 주소예요. (선택)</small><input name="email" type="email" maxlength="80" autocomplete="email" value="${val(c, "email", c.buyer?.email)}"></label>
${consent("선물 상담과 계약을 위한")}<button class="btn">신청하기</button></form>` });
}
async function startPost(c: C) {
  const f = c.form!, ks = await kits(), k = ks.find((x) => x.key === f.get("set")) ?? stop("세트를 선택해 주세요."), count = int(f, "count", "세트 수를", MIN, most(k!.grams));
  let due = clean(f.get("due")), name = dues().find(([d]) => d === due)?.[1] ?? "";
  if (!name) { due = clean(f.get("day")); if (!/^\d{4}-\d{2}-\d{2}$/.test(due) || Number.isNaN(Date.parse(due)) || due < kst(60) || due > kst(600)) stop("납품 희망일은 두 달 이후 날짜로 선택해 주세요."); name = kday(due); }
  const company = text(f, "company", "회사 이름을", 40), sido = Object.keys(NEAR).find((a) => a === f.get("sido")) ?? stop("회사 시·도를 선택해 주세요."), region = `${sido} ${text(f, "region", "시·군·구를", 20)}`, person = text(f, "person", "담당자 이름을", 20), phone = phoneOf(f), email = clean(f.get("email")).slice(0, 80), band = clean(f.get("band")).slice(0, 30), want = clean(f.get("want")).slice(0, 40);
  if (email && !/^\S+@\S+\.\S+$/.test(email)) stop("이메일을 다시 확인해 주세요."); agree(f); await limit(`start|${c.ip}`, 10);
  const fs = (await openFarms()).filter((x) => x.open), own = f.get("how") === "pick"; if (own && !fs.some((x) => x.id === want)) stop(want ? "예약이 마감된 양봉장이에요. 다른 양봉장을 선택해 주세요." : "양봉장을 선택해 주세요.");
  const token = id(16), okWant = own ? want : "", hope = sido;
  await sql`insert into honey.reqs (id, token, company, person, phone, email, region, due, due_name, season, kit, count, grams, price, pay, band, want, other, created, moved, buyer_id, more) values (${id()}, ${token}, ${company}, ${person}, ${phone}, ${email}, ${region}, ${due}, ${name}, ${seasonOf(due)}, ${k!.name}, ${count}, ${k!.grams}, ${k!.price}, ${k!.pay}, ${band}, ${okWant}, ${okWant && !f.get("other") ? 0 : 1}, ${kst()}, ${kst()}, ${c.buyer?.id ?? ""}, ${JSON.stringify({ hope })}::text::jsonb)`;
  await nudge({ token }).catch((e) => console.error("honey nudge", e?.message)); return go(`/r/${token}?new=1`);
}
const byToken = async (t: string) => (/^[0-9a-f]{32}$/.test(t) ? (await sql`select * from honey.reqs where token = ${t}`)[0] : undefined);
async function status(c: C, t: string, e?: string) {
  const row = await byToken(t); if (!row) return none();
  const r = forCompany(row), i = stepOf(r.state), f = row.farm_id && i >= 2 ? forPublic((await sql`select * from honey.farms where id = ${row.farm_id}`)[0]) : null, logs = i >= 3 ? await sql`select day, place, note, img from honey.logs where req_id = ${row.id} order by day, created` : [];
  const [bond] = i >= 2 ? await sql`select org, no, amount::float8 amount, until from honey.bonds where req_id = ${row.id}` : [];
  const proof = row.farm_id && i >= 2 ? (await sql`select checked, proof from honey.farms where id = ${row.farm_id}`)[0] : null, live = r.state !== "cancel";
  const marks: Mark[] = proof ? [
    { ok: true, name: "양봉농가 등록증", text: `이름과 등록번호를 확인했어요. ${proof.checked ? kday(proof.checked) : ""}` },
    { ok: true, name: "관할 관청 확인", text: `${proof.proof?.office || "시·군·구청"}에 등록 여부를 확인했어요` },
    { ok: true, name: "대표자 통화", text: "대표자와 직접 통화했어요" },
    { ok: r.again ? true : null, name: "계약 전 재확인", text: r.again ? `${kday(r.again.day)}, ${r.again.how === "방문" ? "직접 찾아가" : "영상통화로"} 양봉장을 보고 등록을 다시 확인했어요` : "계약금을 받기 전에 현장을 다시 확인해요" },
    { ok: r.testno ? true : null, name: "꿀 검사", text: r.testno ? r.testno : "채밀 후 검사 기관에 의뢰해요" },
  ] : [];
  return page({ title: `${r.company} 선물`, who: role(c), body: h`${c.url.searchParams.get("new") ? h`<p class="ok"><b>신청이 접수됐어요.</b><br>아래에서 비밀번호를 설정하면 로그인해서 언제든 확인할 수 있어요.</p>` : ""}${err(e)}<div class="stack"><h1>${r.company}의<br>${r.dueName} 선물</h1><button type="button" class="btn line mini" data-copy>이 화면 주소 복사</button></div>
${r.state === "cancel" ? h`<p class="err">취소된 신청이에요.</p>` : h`<ol class="track">${FLOW.map(([, n, d], j) => h`<li class="${j < i || r.state === "done" ? "y" : j === i ? "n" : ""}">${n}${j === i ? h`<div class="small" style="font-weight:400">${d}</div>` : ""}</li>`)}</ol>`}
${f ? h`<section class="box"><h2>선정된 양봉장</h2><div class="card">${photo(f)}</div><b>${f.name}</b><p>${f.intro ? lines(f.intro) : ""}</p><p class="sub small">${f.place} · ${moveText(f.moves)}</p></section>` : ""}
${logs.length ? h`<section><h2 style="margin-bottom:10px">채밀 기록</h2><ul class="logs">${logs.map((l) => h`<li><b>${kday(l.day)}, ${l.place}</b>${l.note ? h`<p>${lines(l.note)}</p>` : ""}${l.img ? h`<img src="${at(`/img/${l.img}`)}" alt="${l.place}에서 찍은 사진" loading="lazy">` : ""}</li>`)}</ul></section>` : ""}
${live && marks.length ? h`<section class="box"><h2>양봉장 자격 확인</h2><p class="sub">디시전에스가 확인한 내용이에요.</p>${markList(marks)}${r.reply ? h`<p class="ok"><b>문의 답변</b><br>${lines(r.reply)}</p>` : ""}${r.coOk ? h`<p class="ok"><b>우리 회사 확인 완료</b><br>${kday(r.coOk)}</p>` : r.ask ? h`<p class="ok"><b>문의 내용을 확인하고 있어요.</b><br>${lines(r.ask)}</p>` : ""}${i === 2 && !r.coOk ? h`<div class="stack" id="ok"><h3>구매 기업 확인</h3><p class="small">확인을 완료하면 계약금을 안내해 드려요. 계약서에 기재된 등록번호로 관할 시·군·구청에 직접 문의할 수도 있어요.</p>${r.ask ? "" : h`<form method="post" action="${at(`/r/${t}/ok`)}" class="stack"><label class="tick"><input type="checkbox" name="ok" value="1" required><span>양봉장 소개와 확인 내용을 읽었어요.</span></label><button class="btn">양봉장 확정하기</button></form><details><summary>추가 문의</summary><form method="post" action="${at(`/r/${t}/ask`)}" class="stack" style="margin-top:12px"><label>문의 내용<textarea name="note" required maxlength="200"></textarea></label><button class="btn line">문의 보내기</button></form></details>`}</div>` : ""}</section>` : ""}
${bond ? h`<section class="box"><span class="tag">안심 보장</span><h2>우리 회사 명의로 발급된 증권</h2><dl class="kv num"><dt>기관</dt><dd>${bond.org}</dd><dt>증권번호</dt><dd>${bond.no}</dd><dt>보증 금액</dt><dd>${won(bond.amount)}</dd><dt>기한</dt><dd>${kday(bond.until)}까지</dd></dl><a class="btn line" href="${at(`/r/${t}/bond`)}" target="_blank" rel="noopener">증권 보기</a></section>` : ""}
<section class="sum"><dl class="kv num"><dt>세트</dt><dd>${r.kit} × ${r.count.toLocaleString("ko-KR")}</dd><dt>예상 금액</dt><dd>${won(r.price * r.count)}</dd>${parts(r.price * r.count).map((n, j) => h`<dt>${PAYS[j].name} ${PAYS[j].pct}%</dt><dd>${won(n)}${i >= [3, 6, 7][j] ? h`<br><span class="tag">확인됨</span>` : ""}</dd>`)}<dt>띠지</dt><dd>${r.band || r.company}</dd>${r.testno ? h`<dt>검사 성적서</dt><dd>${r.testno}${r.testimg ? h`<br><a href="${at(`/r/${t}/test`)}" target="_blank" rel="noopener">성적서 보기</a>` : ""}</dd>` : ""}${r.ship ? h`<dt>발송일</dt><dd>${kday(r.ship.day)}${r.ship.no ? h`<br>송장 ${r.ship.no}` : ""}</dd>` : ""}</dl>${i >= 0 && i < 6 ? h`<details><summary>띠지 문구 변경</summary><form method="post" action="${at(`/r/${t}/band`)}" class="stack" style="margin-top:12px"><label>띠지 문구<input name="band" maxlength="30" value="${r.band}"></label><button class="btn line">변경하기</button></form></details>` : ""}</section>
${r.state === "done" ? (r.got ? h`<p class="ok"><b>${r.gotNote ? "문제가 접수됐어요. 확인 후 연락드릴게요." : "납품이 확인됐어요. 감사합니다."}</b>${r.gotNote ? h`<br>${lines(r.gotNote)}` : ""}</p>` : h`<section class="box"><h2>납품 확인</h2><form method="post" action="${at(`/r/${t}/got`)}"><button class="btn">잘 받았어요</button></form><details><summary>문제가 있어요</summary><form method="post" action="${at(`/r/${t}/got`)}" class="stack" style="margin-top:12px"><label>어떤 문제인가요?<textarea name="note" required maxlength="300"></textarea></label><button class="btn line">알리기</button></form></details></section>`) : ""}
${r.state === "done" ? await qrBox(row.id, row.more, (await sql`select state from honey.farms where id = ${row.farm_id}`)[0]?.state === "on") : ""}
${live && !r.mine ? h`<section class="box"><h2>로그인해서 관리하기</h2>${c.buyer ? h`<form method="post" action="${at(`/r/${t}/claim`)}"><button class="btn">우리 회사 계정에 추가</button></form>` : h`<p>비밀번호를 설정하면 다음 신청부터 회사 정보를 다시 입력하지 않아도 돼요.</p><form method="post" action="${at(`/r/${t}/claim`)}" class="stack"><p class="sub small">아이디는 신청하신 전화번호예요.</p>${PASS}<button class="btn">계정 만들기</button></form>`}</section>` : c.buyer && c.buyer.id === row.buyer_id ? h`<a class="btn line" href="${at("/company")}">우리 회사 화면으로</a>` : ""}
${r.state === "done" ? h`<a class="btn" href="${at(`/r/${t}/paper`)}">기여 확인서 보기</a>` : ""}${i >= 0 && i < 3 && r.state !== "cancel" ? h`<form method="post" action="${at(`/r/${t}/cancel`)}" data-ask="신청을 취소할까요?"><button class="btn red">신청 취소하기</button></form>` : ""}` });
}
async function rPost(c: C, t: string, what: string): Promise<Response> {
  const row = await byToken(t); if (!row) return none(); const f = c.form!, i = stepOf(row.state), back = go(`/r/${t}`); await limit(`r|${t}`, 40);
  if (what === "cancel") { await sql`update honey.reqs set state = 'cancel', moved = ${kst()}, more = more - 'acct' where id = ${row.id} and state in ('new','seek','match')`; await seekAll(); return back; }
  if (what === "claim") {
    if (row.buyer_id) stop("이미 계정이 연결된 신청이에요."); let b = c.buyer?.id as string | undefined, cookie: string | undefined;
    if (!b) {
      const pass = passOf(f); b = id();
      const [ok] = await sql`insert into honey.buyers values (${b}, ${row.phone}, ${mkpass(pass)}, ${row.company}, ${row.region}, ${row.person}, ${row.email}, ${kst()}) on conflict (phone) do nothing returning id`;
      if (!ok) stop("이미 가입된 전화번호예요. 로그인한 뒤 이 화면에서 추가해 주세요."); cookie = await login(`b:${b}`, 60);
    }
    await sql`update honey.reqs set buyer_id = ${b} where id = ${row.id} and buyer_id = ''`; return go(cookie ? "/company?pw=1" : "/company", cookie);
  }
  if (row.state === "cancel") stop("취소된 신청이에요.");
  if (what === "band") { if (i >= 6) stop("이미 포장을 시작했어요."); await sql`update honey.reqs set band = ${clean(f.get("band")).slice(0, 30)} where id = ${row.id}`; return back; }
  if (what === "ok" || what === "ask") {
    if (i !== 2 || row.more.coOk) stop("지금은 확인할 것이 없어요.");
    if (what === "ok" && (!f.get("ok") || row.more.ask)) stop("다시 확인하고 있는 내용이 있거나 확인 표시가 빠졌어요.");
    await put(row.id, what === "ok" ? { coOk: kst() } : { ask: text(f, "note", "궁금한 점을", 200, 2), reply: "" }); return back;
  }
  if (what === "got") { if (row.state !== "done" || row.more.got) stop("지금은 등록할 수 없어요."); await put(row.id, { got: kst(), gotNote: clean(f.get("note")).slice(0, 300) }); return back; }
  return none();
}
const markList = (l: Mark[]) => h`<ul class="marks">${l.map((m) => h`<li class="${m.ok ? "y" : m.ok === false ? "x" : ""}"><b>${m.name}</b><span>${m.text}</span></li>`)}</ul>`;

/* ---------- 회사 화면 ---------- */
async function company(c: C, e?: string) {
  const b = c.buyer!, rs = (await sql`select * from honey.reqs where buyer_id = ${b.id} order by (state in ('done','cancel')), due`).map(forCompany);
  const todo = (r: ReturnType<typeof forCompany>) => (r.state === "match" && !r.coOk && !r.ask ? "양봉장을 확인해 주세요" : r.state === "done" && !r.got ? "납품 여부를 확인해 주세요" : ""), jobs = rs.filter(todo), on = rs.filter((r) => !["done", "cancel"].includes(r.state)), old = rs.filter((r) => ["done", "cancel"].includes(r.state));
  const item = (r: ReturnType<typeof forCompany>) => { const i = stepOf(r.state), pay = parts(r.price * r.count), n = i < 3 ? 0 : i < 6 ? 1 : 2; return h`<section class="box"><span class="tag w">${FLOW[i]?.[1] ?? "취소"}</span><h3>${r.dueName} 선물</h3><dl class="kv num"><dt>세트</dt><dd>${r.kit} × ${r.count.toLocaleString("ko-KR")}</dd><dt>예상 금액</dt><dd>${won(r.price * r.count)}</dd>${i >= 0 && i < 7 ? h`<dt>다음 납부 금액</dt><dd>${PAYS[n].name} ${won(pay[n])}<br><span class="sub small" style="font-weight:400">${PAYS[n].when}</span></dd>` : ""}</dl><a class="btn line" href="${at(`/r/${r.token}`)}">자세히 보기</a>${r.state === "done" ? h`<a class="btn line" href="${at(`/r/${r.token}/paper`)}">기여 확인서</a>` : ""}</section>`; };
  return page({ title: "우리 회사", who: "buyer", status: e ? 400 : 200, body: h`<h1>${b.company}</h1>${saved(c, b.phone)}${err(e)}${jobs.length ? h`<section class="todo"><h2>처리할 일</h2>${jobs.map((r) => h`<a href="${at(`/r/${r.token}`)}"><b>${todo(r)}</b><span>${r.dueName} 선물</span></a>`)}</section>` : h`<p class="ok"><b>지금 처리할 일이 없어요.</b><br>진행 상황이 바뀌면 이 화면에 표시돼요.</p>`}
${on.length ? h`<h2>진행 중인 선물</h2>${on.map(item)}` : ""}<a class="btn" href="${at("/start#ask")}">${rs.length ? "다음 선물 신청하기" : "선물 신청하기"}</a>${old.length ? h`<h2>지난 선물</h2>${old.map(item)}` : ""}
<details class="box"><summary><b>회사 정보 변경</b></summary><form method="post" action="${at("/company/edit")}" class="stack" style="gap:18px;margin-top:14px"><label>회사 이름<input name="company" required maxlength="40" value="${b.company}"></label><label>회사 주소(시·군·구)<input name="region" required maxlength="30" value="${b.region}"></label><label>담당자 이름<input name="person" required maxlength="20" value="${b.person}"></label><label>이메일<input name="email" type="email" maxlength="80" value="${b.email}"></label><p class="sub small">다음 신청부터 적용돼요. 진행 중인 선물의 정보 변경은 담당자에게 문의해 주세요.</p><button class="btn line">저장하기</button></form></details>
${passForm("/company/pass")}<form method="post" action="${at("/logout")}"><button class="btn line mini">로그아웃</button></form><details><summary class="sub">계정 삭제</summary><form method="post" action="${at("/company/leave")}" class="stack" style="margin-top:12px" data-ask="계정을 삭제할까요?"><p class="small">로그인 정보만 삭제돼요. 계약과 진행 상황은 유지되며, 신청할 때 받은 주소로 확인할 수 있어요.</p><button class="btn red">삭제하기</button></form></details>` });
}
const passForm = (to: string) => h`<details class="box"><summary><b>비밀번호 변경</b></summary><form method="post" action="${at(to)}" class="stack" style="gap:18px;margin-top:14px"><label>지금 비밀번호<input name="old" type="password" required maxlength="72" autocomplete="current-password"></label>${PASS2("새 비밀번호")}<button class="btn line">변경하기</button></form></details>`;
// 비밀번호를 바꾸면 다른 기기의 로그인은 모두 풀린다
async function newPass(c: C, now: string, save: (v: string) => Promise<unknown>, to: string) {
  await limit(`pw|${c.who}`, 10, 1800); if (!passOk(String(c.form!.get("old") ?? "").slice(0, 200), now)) stop("지금 비밀번호가 달라요."); const p = passOf(c.form!);
  await save(mkpass(p)); await sql`delete from honey.sessions where who = ${c.who} and token <> ${sha(c.token)}`; return go(`${to}?pw=1`);
}
async function companyPost(c: C, what: string): Promise<Response> {
  const f = c.form!, b = c.buyer!;
  if (what === "edit") { const email = clean(f.get("email")).slice(0, 80); if (email && !/^\S+@\S+\.\S+$/.test(email)) stop("이메일을 다시 확인해 주세요."); await sql`update honey.buyers set company = ${text(f, "company", "회사 이름을", 40)}, region = ${text(f, "region", "회사 주소를", 30)}, person = ${text(f, "person", "담당자 이름을", 20)}, email = ${email} where id = ${b.id}`; return go("/company"); }
  if (what === "pass") return newPass(c, b.pass, (v) => sql`update honey.buyers set pass = ${v} where id = ${b.id}`, "/company");
  if (what === "leave") { await sql`update honey.reqs set buyer_id = '' where buyer_id = ${b.id}`; await sql`delete from honey.buyers where id = ${b.id}`; await sql`delete from honey.sessions where who = ${c.who}`; return go("/", `${COOKIE}=; ${TAIL}; Max-Age=0`); }
  return none();
}
async function paper(t: string) {
  const row = await byToken(t); if (!row || row.state !== "done") return none();
  const r = forCompany(row), f = forPublic((await sql`select * from honey.farms where id = ${row.farm_id}`)[0]), logs = await sql`select day, place from honey.logs where req_id = ${row.id} order by day`;
  return page({ title: "기여 확인서", body: h`<article class="paper"><h1>기여 확인서</h1><p><b>${r.company} 귀중</b></p><p>${r.dueName} 선물로<br>국산 꿀 ${kg(r.count * r.grams)}을 구매하여<br>국내 양봉농가의 판로 확보에 기여하였습니다.</p><dl class="kv"><dt>양봉장</dt><dd>${f.name} (${f.place})</dd><dt>채밀 날짜와 장소</dt><dd>${logs.map((l, i) => h`${i ? new Raw("<br>") : ""}${kday(l.day)}, ${l.place}`)}</dd><dt>선물</dt><dd>${r.kit} ${r.count.toLocaleString("ko-KR")}세트</dd><dt>검사</dt><dd>${r.testno}</dd></dl><p>${kday(r.moved)}<br><b>디시전에스</b></p></article><button type="button" class="btn np" data-print>인쇄하거나 PDF로 저장</button>` });
}

/* ---------- 농가 화면 ----------
   농가는 신청하고, 디시전에스가 심사해 해마다 정한 자리만큼만 승인한다. 모집 정원는 설정에서 바꾼다. 자리가 차면 승인도 막히므로 화면의 숫자는 늘 사실이다. */
type Call = { year: number; seats: number; until: string };
async function callNow(): Promise<Call & { taken: number; shut: boolean }> {
  const [x] = await sql`select v from honey.settings where k = 'call'`, y = +kst().slice(0, 4) + (+kst().slice(5, 7) > 9 ? 1 : 0), v: Call = { year: y, seats: 10, until: `${y}-04-30`, ...(x ? JSON.parse(x.v) : {}) };
  const taken = (await sql`select count(*)::int n from honey.farms where state = 'on' and until >= ${kst()} and owner <> ''`)[0].n as number;
  return { ...v, taken, shut: taken >= v.seats || (!!v.until && v.until < kst()) };
}
async function join(c: C, e?: string) {
  const x = await leadOf(String(val(c, "lead", c.url.searchParams.get("lead") ?? "")));
  const k = await callNow();
  const pr = guess(100);
  return page({ card: `${k.year}년 기업 선물 양봉장 ${k.seats}곳을 심사해 선정해요. ${k.until ? `${kday(k.until)} 마감.` : ""}`, title: "농가 입점 신청", status: e ? 400 : 200, body: h`<div class="stack">${x ? h`<p><b>${x.name} 대표님,</b></p>` : ""}<h1>${k.year}년 기업 선물<br>양봉장 ${k.seats}곳을 모집해요</h1><p>기업 한 곳과 연간 계약을 맺고, 내 양봉장 이름으로 명절 선물을 납품해요.</p>
<div class="call"><dl class="kv"><dt>모집</dt><dd>선착순 ${k.seats}곳</dd><dt>승인한 양봉장</dt><dd>${k.taken}곳</dd><dt>신청 마감</dt><dd>${k.until ? kday(k.until) : "정원 마감 시까지"}</dd></dl>${k.seats <= 30 ? h`<div class="seats" role="img" aria-label="${k.seats}곳 가운데 ${k.taken}곳 승인">${Array.from({ length: k.seats }, (_, i) => h`<i class="${i < k.taken ? "on" : ""}"></i>`)}</div>` : ""}<p class="sub small">심사를 통과한 순서대로 승인해요. ${k.until ? "정원이 차면 조기 마감해요." : ""}</p></div>${k.shut ? h`<p class="ok"><b>올해 모집은 끝났어요.</b><br>대기 신청을 하시면 결원이 생기거나 다음 모집이 열릴 때 먼저 심사해 드려요.</p>` : ""}</div>
<section class="hive" data-hive="${JSON.stringify({ kg: BAD_YEAR, share: SHARE, spare: SPARE, min: MIN, top: COOP_TOP, a: COOP[0][1] / DRUM, kits: KITS.map((v) => v.grams) })}"><h2>우리 양봉장은<br>얼마나 납품할 수 있을까요?</h2><label>사육 봉군 수<small>등록증에 적힌 수예요. 꿀벌 한 무리를 1군으로 세요.</small><span class="hin"><input name="hives" form="apply" inputmode="numeric" maxlength="5" value="${val(c, "hives", "100")}"><b>군</b></span></label>
<div data-some><p class="sub">최대 납품 가능 금액</p><p class="huge num">약 <span data-min>${won(pr.min)}</span></p><p class="small" style="margin:6px 0 12px"><b>실제 금액은 기업 신청에 따라 정해져요.</b></p><dl class="kv num"><dt>연간 납품 한도</dt><dd data-kg>${n3(pr.kg)}kg</dd><dt>예비 물량</dt><dd data-spare>${n3(pr.spare)}kg</dd><dt>600g 세트 기준</dt><dd data-set>${pr.set.toLocaleString("ko-KR")}세트</dd><dt>같은 양을 조합에 수매하면</dt><dd data-coop>${won(pr.coop)}</dd></dl></div><p data-few hidden>한 번에 최소 ${MIN}세트(40kg)를 납품해야 해서, 봉군이 13군 이상이면 신청할 수 있어요.</p>
<ul class="dots small"><li>납품 한도는 흉년 생산량(1군당 ${BAD_YEAR}kg)의 ${SHARE}%예요. 한도 안에서 여러 기업에 납품할 수 있어요.</li><li>예비 물량 ${SPARE}%는 주문이 많거나 다른 양봉장이 흉작일 때, 농가가 동의하면 추가로 납품해요.</li><li>조합 최고 수매가로 계산했고, 실제 납품 단가는 이보다 높아요. 등록증을 제출하면 실제 단가로 계산한 금액을 볼 수 있어요.</li></ul><p class="sub small">조합 금액은 ${COOP_YEAR}년 한국양봉농협 ${COOP[0][0]} 수매가 기준이에요.</p><a class="btn dark" href="#apply">${k.shut ? "대기 신청하기" : "입점 심사 신청하기"}</a></section>
<section class="gain"><h2>선정 농가 혜택</h2><ol><li>${ico("up", "k")}<div><b>수매가보다 높은 납품 단가</b><span>${COOP_YEAR}년 한국양봉농협 최고 수매가(밤꿀 1+등급)보다 1kg당 단가가 높아요.</span></div></li><li>${ico("won", "k")}<div><b>계약금 30% 선지급</b><span>계약할 때 30%를 먼저 지급하고, 나머지 70%는 납품 후 7일 이내에 지급해요.</span></div></li><li>${ico("free", "k")}<div><b>신청비와 수수료 무료</b><span>병, 상자, 띠지, 검사비, 배송비도 디시전에스가 부담해요.</span></div></li><li>${ico("deal", "k")}<div><b>영업과 계약 업무 대행</b><span>거래처 발굴, 상담, 견적, 계약, 대금 수금까지 디시전에스가 맡아요.</span></div></li><li>${ico("name", "k")}<div><b>양봉장 이름으로 소개</b><span>다른 농가의 꿀과 섞지 않고, 구매 기업에 양봉장 이름으로 소개해요.</span></div></li></ol></section>
<section class="stack"><h2>선정되면 받는 증서</h2><p>양봉장에 게시하고 판매와 홍보에 활용할 수 있어요.</p><div class="paper award demo" aria-label="선정 증서 예시"><p class="sub">「${NAME}」</p><p class="t">${k.year}<br>선정 양봉장</p><p class="big" data-name>${x?.name ?? "내 양봉장 이름"}</p><p>위 양봉장은 디시전에스의 심사를 통과하여<br>기업 선물 양봉장으로 선정되었습니다.</p><span class="mark">예시</span></div><p class="sub small">심사를 통과한 양봉장에만 발급해요. 국가 인증이나 꿀의 품질 등급은 아니에요.</p></section>
${err(e)}<form id="apply" method="post" action="${at("/join")}" class="stack" style="gap:20px">${x ? h`<input type="hidden" name="lead" value="${x.id}">` : ""}<div class="stack" style="gap:6px"><h2>입점 심사 신청</h2><p>이름, 위치, 전화번호만 입력하면 접수돼요. 서류는 다음 화면이나 나중에 제출할 수 있어요.</p></div><label>대표자 이름<input name="owner" required maxlength="20" autocomplete="name" value="${val(c, "owner")}"></label><label>전화번호<input name="phone" type="tel" required maxlength="14" autocomplete="tel" value="${val(c, "phone", c.buyer?.phone)}"></label><label>양봉장 이름<input name="name" required maxlength="24" value="${val(c, "name", x?.name)}"></label><div class="row"><label>시·도<select name="area" required><option value="">선택</option>${AREAS.map((a) => h`<option ${val(c, "area", x?.area) === a ? "selected" : ""}>${a}</option>`)}</select></label><label>시·군·구<input name="city" required maxlength="12" value="${val(c, "city", x?.city)}" placeholder="예: 충주시"></label></div>${consent("입점 심사를 위한")}<button class="btn">${k.shut ? "대기 신청하기" : "입점 심사 신청하기"}</button><p class="sub small">신청비와 수수료는 없어요. 시·군·구에 등록된 양봉농가만 선정돼요.</p></form><p>이미 신청하셨나요? <a href="${at("/login?as=farm")}">로그인</a></p>
<section class="box"><h2>신청 자격</h2><ul class="marks"><li class="y"><b>등록된 양봉농가</b><span>시·군·구에 양봉농가로 등록되어 있어야 해요</span></li><li class="y"><b>직접 생산한 국산 천연꿀</b><span>사양꿀이나 다른 농가에서 구입한 꿀은 납품할 수 없어요</span></li><li class="y"><b>납품 가능한 생산량</b><span>등록증으로 확인한 봉군 수에 맞춰 납품 한도를 정해요</span></li><li class="y"><b>채밀 기록과 현장 확인</b><span>채밀 날짜와 장소를 기록하고, 계약 전 방문 확인에 협조해야 해요</span></li><li class="y"><b>품질 검사 합격</b><span>납품 전에 품질 검사를 하고, 불합격한 꿀은 납품할 수 없어요</span></li></ul></section>
<section class="box"><h2>${COOP_YEAR}년 한국양봉농협 수매가</h2><p class="sub small">한 드럼(${DRUM}kg) 기준 금액이에요.</p><dl class="kv num">${COOP.map(([n, v]) => h`<dt>${n}</dt><dd>${won(v)}</dd>`)}</dl><p class="sub small">자료: 축산신문 <a href="${NEWS}272285" target="_blank" rel="noopener">6월</a>, <a href="${NEWS}272745" target="_blank" rel="noopener">7월</a> 기사</p><p><b>정확한 납품 단가는 등록증을 제출한 농가에만 공개해요.</b></p></section>
<section class="box"><h2>선정 농가 준수 사항</h2><p>병입, 포장, 발송은 농가에서 진행해요. 채밀 날짜와 장소는 사실대로 기록해야 하며, 허위로 확인되면 승인을 취소해요.</p></section>
<h2>심사 절차</h2>
<ol class="steps"><li><b>1. 신청</b><span>이름과 전화번호를 입력해요.</span></li><li><b>2. 서류 심사</b><span>양봉농가 등록증을 제출하면 시·군·구청에 등록 여부를 확인해요.</span></li><li><b>3. 전화 심사</b><span>대표자와 통화해 봉군 수와 꿀 종류를 확인해요.</span></li><li><b>4. 승인</b><span>심사 결과를 안내해요. 승인되지 않으면 사유도 알려 드려요.</span></li><li><b>5. 기업 연결과 계약</b><span>납품 금액을 확인하고 계약해요. 승인은 1년마다 다시 심사해요.</span></li></ol>
<p class="ok">납품 단가와 봉군 수는 <b>농가 본인만</b> 볼 수 있어요. 구매 기업에는 공개하지 않아요.</p>` });
}
// 선정 공고. 지부나 시청에 보내고 인쇄해 붙일 수 있다. 해, 모집 정원, 마감은 설정을 그대로 따른다
async function notice(c: C) {
  const k = await callNow(), q = qrPath(`${SITE}/join`);
  return page({ card: `기업 선물용 꿀을 납품할 양봉장 ${k.seats}곳을 심사해 선정합니다. ${k.until ? `${kday(k.until)} 마감.` : ""}`, title: `${k.year}년 양봉장 선정 공고`, who: role(c), body: h`<article class="paper note"><p class="sub">디시전에스 「${NAME}」</p><h1>${k.year}년 기업 선물<br>양봉장 선정 공고</h1><p>회사 한 곳과 한 해 계약을 맺고<br>기업 선물용 꿀을 납품할 양봉장을 선정합니다.</p>
<dl class="kv"><dt>선정</dt><dd>선착순 ${k.seats}곳</dd><dt>신청 마감</dt><dd>${k.until ? kday(k.until) : "정원 마감 시까지"}</dd><dt>신청비</dt><dd>없음</dd></dl><p class="sub small">심사를 통과한 순서대로 선정합니다. ${k.until ? "정원이 차면 조기 마감합니다. " : ""}회사와의 계약은 선정된 양봉장부터 맺습니다.</p>
<section><h2>신청 자격</h2><ul><li>시·군·구에 등록된 양봉농가</li><li>국산 천연꿀을 직접 생산하는 농가 (사양꿀 제외)</li><li>채밀 날짜와 장소를 기록하고 공개할 수 있는 농가</li><li>품질 검사와 현장 방문 확인에 협조하는 농가</li></ul></section>
<section><h2>심사 순서</h2><p>신청 → 서류 심사 → 전화 심사 → 승인</p><p class="sub small">승인되지 않은 경우에도 사유를 안내합니다. 승인은 1년마다 다시 심사합니다.</p></section>
<section><h2>선정된 양봉장의 조건</h2><ul><li>${COOP_YEAR}년 한국양봉농협 최고 수매가보다 높은 납품 단가</li><li>계약 시 30%, 납품 후 7일 이내 70% 지급</li><li>수수료 무료 (병, 상자, 띠지, 검사비, 배송비는 디시전에스 부담)</li><li>병입, 포장, 채밀 기록은 농가에서 진행</li></ul></section>
<p class="sub small">선정이 납품 계약을 보장하지는 않습니다. 납품 시기와 수량은 기업의 신청에 따라 달라집니다.</p>
<div class="scan"><svg viewBox="0 0 ${q.n + 8} ${q.n + 8}" role="img" aria-label="신청 화면 QR코드"><path d="${q.d}"/></svg><p><b>휴대전화로 찍어 신청하세요</b></p></div>
<p><b>디시전에스</b><br><span class="sub small">충북 충주시 갱고개로 235-1, 3층</span></p></article><a class="btn np" href="${at("/join")}">${k.shut ? "대기 신청하기" : "입점 심사 신청하기"}</a><button type="button" class="btn line np" data-print>인쇄하거나 PDF로 저장</button>` });
}
// 선정 증서. 승인이 살아 있는 농가 본인만 연다. QR은 사이트의 농가 페이지로 가므로 승인이 끝나면 확인되지 않는다
const farmCert = (f: Row) => { const q = qrPath(`${SITE}/farm/${f.id}`); return page({ title: "선정 증서", who: "farm", body: h`<article class="paper award"><p class="sub">「${NAME}」</p><h1>${f.checked.slice(0, 4)}<br>선정 양봉장</h1><p class="big">${f.name}</p><p>${f.place}</p><p>위 양봉장은 디시전에스의 심사를 통과하여<br>기업 선물 양봉장으로 선정되었습니다.</p><dl class="kv"><dt>심사 항목</dt><dd>양봉농가 등록, 관청 확인, 본인 확인</dd><dt>선정일</dt><dd>${kday(f.checked)}</dd><dt>유효 기간</dt><dd>${kday(f.until)}까지</dd></dl><div class="scan"><svg viewBox="0 0 ${q.n + 8} ${q.n + 8}" role="img" aria-label="선정 확인 QR코드"><path d="${q.d}"/></svg><p class="small">QR코드로 현재 선정 여부를 확인할 수 있어요</p></div><p><b>디시전에스 대표 이덕희</b></p><p class="sub small">디시전에스가 정한 기준에 따른 선정이며, 국가 인증이나 꿀의 품질 등급이 아닙니다.</p></article><button type="button" class="btn np" data-print>인쇄하거나 PDF로 저장</button><a class="btn line np" href="${at("/me")}">내 양봉장으로</a>` }); };
// 신청 화면의 예상 금액. 농가 단가는 쓰지 않는다: 저장할 때 늘 지키는 하한(조합 최고 수매가)으로만 셈해, 회사가 보아도 단가를 알 수 없다
const n3 = (n: number) => n.toLocaleString("ko-KR");
const guess = (hives: number) => { const kg = part(hives, SHARE); return { kg, spare: part(hives, SPARE), set: Math.floor((kg * 1000) / 600), min: Math.floor((kg * COOP_TOP) / 1e4) * 1e4, coop: Math.round((kg * COOP[0][1]) / DRUM / 1e4) * 1e4 }; };
async function joinPost(c: C) {
  const f = c.form!, owner = text(f, "owner", "대표자 이름을", 20, 2), name = text(f, "name", "양봉장 이름을", 24, 2), area = AREAS.find((a) => a === f.get("area")) ?? stop("시·도를 선택해 주세요."), city = text(f, "city", "시·군·구를", 12, 2), place = area === "세종" ? "세종 세종시" : `${area} ${city}`, phone = phoneOf(f), hv = Number(clean(f.get("hives")).replace(/[^0-9]/g, "")), hives = hv >= 10 && hv <= 5000 ? hv : 0;
  if (area !== "세종" && !/^[가-힣]+(시|군|구)$/.test(city)) stop("시·군·구 이름만 입력해 주세요. 예: 충주시"); agree(f); await limit(`join|${c.ip}`, 20);
  // 비밀번호는 서류를 낼 때 정한다. 그 전에 창을 닫은 농가는 같은 번호로 다시 신청하면 이어진다(아직 아무것도 내지 않은 신청만). 이때 먼저 열린 로그인은 끊는다
  const pg = JSON.stringify(f.get("lead") ? { lead: clean(f.get("lead")).slice(0, 40) } : {}), [ok] = await sql`insert into honey.farms as a (id, phone, pass, owner, name, place, created, page, hives) values (${id()}, ${phone}, '', ${owner}, ${name}, ${place}, ${kst()}, ${pg}::text::jsonb, ${hives})
    on conflict (phone) do update set owner = excluded.owner, name = excluded.name, place = excluded.place, page = excluded.page, hives = excluded.hives where a.pass = '' and a.regno = '' and a.state not in ('on', 'off', 'wait') and a.photo = '' and a.intro = '' and not a.page ? 'face' and not a.page ? 'why' returning id`;
  if (!ok) stop("이미 신청한 전화번호예요. 로그인해 주세요."); await sql`delete from honey.sessions where who = ${ok.id}`;
  tell("새 농가가 입점을 신청했어요", `${place}의 양봉장이에요. 관리자 화면에서 연락처를 보고 전화해 서류 제출을 안내해 주세요.`); return go("/me/check?new=1", await login(ok.id, 60));
}
const ROLES = [["company", "회사"], ["farm", "농가"], ["admin", "관리자"]];
function loginPage(c: C, e?: string) {
  const as = String(val(c, "as", c.url.searchParams.get("as") ?? "company")), k = ROLES.find(([x]) => x === as)?.[0] ?? "company";
  return page({ title: "로그인", status: e ? 400 : 200, body: h`<h1>로그인</h1><nav class="tabs" aria-label="회원 유형">${ROLES.map(([x, n]) => h`<a href="${at(`/login?as=${x}`)}" ${x === k ? new Raw('aria-current="page"') : ""}>${n}</a>`)}</nav>${err(e)}
<form method="post" action="${at("/login")}" class="stack" style="gap:20px"><input type="hidden" name="as" value="${k}">${k === "admin" ? "" : h`<label>전화번호<input name="phone" type="tel" required autocomplete="username" value="${val(c, "phone")}"></label>`}<label>비밀번호<input name="pass" type="password" required autocomplete="current-password"></label><button class="btn">로그인</button></form>
${k === "company" ? h`<p>처음이신가요? <a href="${at("/start#ask")}">선물을 신청</a>하시면 바로 계정을 만들 수 있어요.</p>` : k === "farm" ? h`<p>처음이신가요? <a href="${at("/join")}">농가 입점 신청</a></p>` : ""}${k === "admin" ? "" : h`<p class="sub small">비밀번호를 잊으셨다면 담당자에게 문의해 주세요. 본인 확인 후 다시 설정해 드려요.</p>`}` });
}
async function loginPost(c: C) {
  const as = c.form!.get("as"); if (as === "admin") return adminIn(c);
  const p = phoneOf(c.form!), co = as === "company"; await limit(`in|${co}|${p}`, 10, 1800); await limit(`in|${c.ip}`, 60, 1800);
  const [f] = co ? await sql`select id, pass from honey.buyers where phone = ${p}` : await sql`select id, pass from honey.farms where phone = ${p}`;
  if (!f || !passOk(String(c.form!.get("pass") ?? "").slice(0, 200), f.pass)) stop("전화번호나 비밀번호가 달라요.");
  return go(co ? "/company" : "/me", await login(co ? `b:${f.id}` : f.id, 60));
}
const deal = (r: Row) => h`<dl class="kv num"><dt>회사</dt><dd>${r.company}</dd><dt>납품 시기</dt><dd>${r.due_name}</dd><dt>납품 제품</dt><dd>${r.kit} ${r.count.toLocaleString("ko-KR")}개</dd><dt>총 중량</dt><dd>${kg(r.count * r.grams)}</dd><dt>생산 연도</dt><dd>${r.season}년 꿀</dd><dt>병당 단가</dt><dd>${won(r.pay)}</dd></dl><div class="sum"><span class="sub">농가가 받는 금액</span><b class="big num">${won(r.pay * r.count)}</b><span class="small">계약 시 30%, 납품 후 7일 이내 70% 지급<br>병, 상자, 띠지, 검사비, 배송비는 디시전에스 부담<br>같은 양의 ${COOP_YEAR}년 조합 수매가(${COOP[0][0]}) 환산액은 ${won(Math.round((((r.count * r.grams) / 1000) * COOP[0][1]) / DRUM))}이에요.</span></div>`;
// 자격이 확인된 농가 본인에게만 보이는 값 비교. 회사가 볼 수 있는 화면에 넣지 않는다
function worth(ks: Kit[]) {
  const base = COOP[0][1], per = (k: Kit) => (k.pay / k.grams) * 1000;
  return h`<section class="box worth"><h2>조합 수매가와 비교</h2><p class="sub small">${DRUM}kg 기준 금액이에요. 구매 기업에는 공개하지 않아요.</p><ul>${[[`조합 ${COOP[0][0]}`, base, 0], ...ks.map((k) => [`디시전에스 ${k.name}`, Math.round((per(k) * DRUM) / 10000) * 10000, 1])].map(([n, v, me], _i, a) => h`<li><span>${n}</span><b class="num">${won(+v)}</b><i class="${me ? "me" : ""}" style="width:${(+v / Math.max(...a.map((x) => +x[1]))) * 100}%"></i></li>`)}</ul><p>1kg당 조합은 ${won(Math.round(base / DRUM))}, 디시전에스는 ${ks.map((k) => `${k.name} ${won(Math.round(per(k)))}`).join(", ")}이에요.</p><p class="sub small">조합은 드럼 단위로 수매하고, 디시전에스 납품은 병입과 포장 작업이 필요해요. 작업 비용을 함께 고려해 주세요. 직거래 수익이 더 높다면 직거래 판매가 유리할 수 있어요. 조합 수매가는 ${COOP_YEAR}년 발표 기준이에요.</p></section>`;
}
// 농가에는 한 번에 한 가지 일만 보여 준다
function job(r: Row, i: number, need: number, have: number) {
  const m = r.more, say = (t: string) => h`<p class="ok">${t}</p>`, form = (to: string, title: string, body: Raw, btn: string) => h`<form method="post" enctype="multipart/form-data" action="${at(`/me/${to}/${r.id}`)}" class="now"><span>처리할 일</span><h3>${title}</h3>${body}<button class="btn">${btn}</button></form>`;
  const log = () => form("log", "채밀 기록 등록", h`<p class="small">${have ? `지금까지 ${have}kg을 등록했어요. ` : ""}${have < need ? `${need - have}kg이 더 필요해요. ` : ""}채밀 장소가 여러 곳이면 장소별로 등록해 주세요. 채밀량은 구매 기업에 공개하지 않아요.</p><label>채밀 날짜<input type="date" name="day" required max="${kst()}"></label><label>채밀 장소<input name="place" required maxlength="30" placeholder="예: 충북 충주시 앙성면"></label><label>채밀량(kg)<input name="kg" inputmode="numeric" required maxlength="4"></label><label>그날 찍은 사진<small>벌통이나 채밀 작업이 보이는 사진을 올려 주세요.</small><input type="file" name="photo" accept="image/*" required></label><label>한마디<textarea name="note" maxlength="200"></textarea></label>`, "등록하기");
  if (i === 2) return m.ready ? say("계약서를 준비하고 있어요. 현장 확인 일정은 따로 연락드릴게요.") : form("ready", "계약 준비하기", h`<label>입금 은행<input name="bank" required maxlength="20" placeholder="예: 농협"></label><label>계좌번호<small>암호화해 보관하고, 정산이 끝나면 삭제해요.</small><input name="acct" inputmode="numeric" required maxlength="24" autocomplete="off"></label><label>예금주<small>등록증의 대표자와 이름이 같아야 해요.</small><input name="holder" required maxlength="20"></label><label>사업자등록번호<small>선택 항목이에요. 입력하면 국세청에서 확인해요.</small><input name="biz" inputmode="numeric" maxlength="12"></label><label class="tick"><input type="checkbox" name="deal" value="1" required><span>아래 계약 내용의 수량, 금액, 납품 시기를 확인했어요.</span></label><label class="tick"><input type="checkbox" name="show" value="1" required><span>회사가 확인할 수 있게 계약서에 양봉농가 등록번호를 적는 데 동의합니다.</span></label>`, "보내기");
  if (i === 3) return have < need ? log() : h`${say("채밀 기록 등록이 끝났어요. 담당자가 확인하고 있어요.")}`;
  if (i === 4) return m.sample ? say(`${kday(m.sample)}에 검사용 꿀을 발송했어요. 검사 결과를 기다리고 있어요.`) : form("sample", "검사용 꿀 발송", h`<p class="small">발송 주소와 수량은 담당자가 안내해 드려요.</p><label>발송일<input type="date" name="day" required max="${kst()}" value="${kst()}"></label>`, "발송 완료");
  if (i === 5) return say("검사에 합격했어요. 병과 상자를 보내 드릴게요.");
  if (i === 6) return m.ship ? say(`${kday(m.ship.day)}에 발송했어요. 도착하면 안내해 드릴게요.`) : m.go ? form("ship", "제품 발송", h`<label>발송일<input type="date" name="day" required max="${kst()}" value="${kst()}"></label><label>발송 상자 수<input name="boxes" inputmode="numeric" required maxlength="4" value="${r.count}"></label><label>송장번호<small>직접 배송하면 입력하지 않아도 돼요.</small><input name="no" maxlength="30"></label>`, "발송 완료") : say("병에 담고 포장해 주세요. 발송 시기는 이 화면에서 안내해 드려요.");
  return say(m.paid2 ? "정산이 완료됐어요. 감사합니다." : "납품이 완료됐어요. 7일 이내에 잔액을 지급해 드려요.");
}
async function stepPost(c: C, what: string, rid: string): Promise<Response> {
  const f = c.form!, a = c.farm!, [r] = await sql`select * from honey.reqs where id = ${rid} and farm_id = ${a.id}`, m = r?.more; await limit(`step|${a.id}`, 40);
  const need = (ok: boolean) => { if (!r || !ok) stop("지금은 등록할 수 없어요."); }, day = () => { const d = dateOf(f, "day", "발송일을"); if (d > kst() || d < kst(-60)) stop("발송일을 다시 확인해 주세요."); return d; };
  if (what === "ready") {
    need(r?.state === "match" && !m.ready); const bank = text(f, "bank", "은행을", 20, 2), acct = clean(f.get("acct")).replace(/\D/g, ""), holder = text(f, "holder", "예금주를", 20, 2), biz = clean(f.get("biz")).replace(/\D/g, "");
    if (acct.length < 9 || acct.length > 16) stop("계좌번호를 다시 확인해 주세요."); if (holder.replace(/\s/g, "") !== String(a.owner).replace(/\s/g, "")) stop("예금주가 대표자와 같아야 해요."); if (biz && !bizOk(biz)) stop("사업자등록번호를 다시 확인해 주세요."); if (!f.get("deal") || !f.get("show")) stop("두 가지 확인에 모두 표시해 주세요.");
    await put(rid, { ready: kst(), bank, acct: seal(acct), tail: acct.slice(-4), holder, biz, nts: biz ? await ntsState(biz) : "" }); return go("/me");
  }
  if (what === "sample") { need(r?.state === "harvest" && !m.sample); await put(rid, { sample: day() }); return go("/me"); }
  if (what === "ship") { need(r?.state === "pack" && !!m.go && !m.ship); const boxes = int(f, "boxes", "상자 수를", 1, 9999); if (boxes !== r.count) stop(`계약한 상자는 ${r.count}개예요. 다르면 담당자에게 먼저 알려 주세요.`); await put(rid, { ship: { day: day(), boxes, no: clean(f.get("no")).slice(0, 30) } }); return go("/me"); }
  return none();
}
// 등록증을 낸 농가에게만 보이는 실제 예상 납품 금액. 서류를 돌려받았거나 선정되지 않은 농가에는 보이지 않는다
const income = (f: Row, ks: Kit[]) => {
  const kg = capKg(f), l = ks.map((k) => ({ k, n: Math.floor((kg * 1000) / k.grams) })).filter((x) => x.n >= MIN).map((x) => ({ ...x, sum: x.n * x.k.pay })).sort((a, b) => b.sum - a.sum); if (!l.length) return h`<p class="ok">사육 봉군 ${f.hives}군의 납품 한도는 연간 ${kg}kg이에요. 최소 수량은 ${MIN}세트(40kg)예요.</p>`;
  return h`<section class="hive"><h2>우리 양봉장의<br>최대 납품 가능 금액</h2><div><p class="sub">사육 봉군 ${f.hives}군, 연간 ${n3(kg)}kg 기준</p><p class="huge num">${won(l[0].sum)}</p><p class="small" style="margin:6px 0 12px"><b>실제 금액은 기업 신청에 따라 정해져요.</b></p><dl class="kv num">${l.map((x) => h`<dt>${x.k.grams}g ${x.n.toLocaleString("ko-KR")}세트</dt><dd>${won(x.sum)}</dd>`)}<dt>같은 양을 조합에 수매하면</dt><dd>${won(Math.round((kg * COOP[0][1]) / DRUM / 1e4) * 1e4)}</dd><dt>예비 물량</dt><dd>${n3(part(f.hives, SPARE))}kg</dd></dl></div><p class="sub small">납품 한도(흉년 생산량의 ${SHARE}%)를 한 가지 세트로 모두 납품했을 때의 금액이에요. 예비 물량은 디시전에스가 요청하고 농가가 동의할 때만 추가로 납품해요. 선정이 납품 계약을 보장하지는 않아요. 조합 금액은 ${COOP_YEAR}년 한국양봉농협 ${COOP[0][0]} 수매가 기준이에요.</p>${onNow(f) ? "" : h`<p class="small"><b>납품 단가는 외부에 공개하지 말아 주세요.</b></p>`}</section>`;
};
async function me(c: C, e?: string) {
  const f = c.farm!, on = onNow(f), spares = ((f.proof.spare ?? []) as number[]), asks = on ? await sql`select r.* from honey.reqs r join honey.offers o on o.req_id = r.id where o.farm_id = ${f.id} and o.state = 'ask' and r.state = 'seek' order by r.created` : [], mine = await sql`select * from honey.reqs where farm_id = ${f.id} and state = any(${LIVE}) order by (state = 'done'), due`, logs = await sql`select l.* from honey.logs l join honey.reqs r on r.id = l.req_id where r.farm_id = ${f.id} order by l.day`;
  const state = on ? h`<p class="ok"><b>심사를 통과한 양봉장이에요.</b><br>${kday(f.until)}까지 유효해요. 연간 ${n3(capKg(f))}kg까지 여러 기업에 납품할 수 있어요.${spares.length ? h`<br>예비 물량 ${n3(part(f.hives, SPARE))}kg도 납품할 수 있어요. (${spares.join(", ")}년)` : ""}<br><a href="${at("/me/cert")}">선정 증서 보기</a></p>` : f.state === "wait" ? h`<p class="ok"><b>심사하고 있어요.</b><br>서류 확인 후 전화드릴게요. 승인 전에는 구매 기업에 공개되지 않아요.</p>` : f.state === "off" ? h`<p class="err"><b>${f.checked ? "현재 비공개 상태예요." : "이번에는 선정되지 않았어요."}</b><br>${f.note}</p>` : h`${f.state === "back" ? h`<p class="err"><b>서류를 다시 제출해 주세요.</b><br>${f.note}</p>` : f.state === "on" ? h`<p class="err"><b>승인 기간 1년이 지났어요.</b><br>등록증을 다시 제출하면 재심사 후 공개돼요.</p>` : h`<p class="ok"><b>서류 제출이 필요해요.</b><br>등록증을 제출하면 실제 납품 금액을 바로 확인할 수 있어요. 심사를 통과하면 주문을 받을 수 있어요.</p>`}<a class="btn" href="${at("/me/check")}">양봉농가 등록증 제출하기</a>`;
  return page({ title: "내 양봉장", who: "farm", status: e ? 400 : 200, body: h`<h1>${f.name}</h1>${saved(c, f.phone)}${err(e)}${await sendBox(f)}${state}
${asks.map((r) => h`<section class="box"><h2>납품 요청이 있어요</h2>${deal(r)}<div class="row"><form method="post" action="${at(`/me/offer/${r.id}`)}" data-ask="납품 요청을 수락할까요?"><input type="hidden" name="yes" value="1"><button class="btn">수락하기</button></form><form method="post" action="${at(`/me/offer/${r.id}`)}" data-ask="납품 요청을 거절할까요?"><button class="btn line">거절하기</button></form></div></section>`)}
${mine.map((r) => { const l = logs.filter((x) => x.req_id === r.id), i = stepOf(r.state), m = r.more, need = r.count * r.grams / 1000, have = l.reduce((a, x) => a + x.kg, 0); return h`<section class="box"><h2>${r.company}</h2><span class="tag w">${FLOW[i][1]}</span>${job(r, i, need, have)}
<details ${i === 2 && !m.ready ? "open" : ""}><summary><b>계약 내용</b></summary><div class="stack" style="margin-top:12px">${deal(r)}${r.band ? h`<p class="small">띠지: ${r.band}</p>` : ""}</div></details>
${m.ready ? h`<dl class="kv num"><dt>입금 계좌</dt><dd>${m.paid2 ? "정산 완료 후 삭제됨" : h`${m.bank} ···${m.tail}`}</dd><dt>계약금 30%</dt><dd>${m.paid1 ? `${kday(m.paid1)} 지급` : "계약 후 지급"}</dd><dt>잔금 70%</dt><dd>${m.paid2 ? `${kday(m.paid2)} 지급` : "납품 후 7일 이내"}</dd></dl>` : ""}
${l.length ? h`<ul class="logs">${l.map((x) => h`<li><b>${kday(x.day)}, ${x.place}</b> ${x.kg}kg${x.note ? h`<p>${lines(x.note)}</p>` : ""}</li>`)}</ul>` : ""}</section>`; })}
${on && !asks.length && !mine.length ? h`<p class="sub">아직 연결된 기업이 없어요. 납품 요청이 오면 이 화면에 금액과 함께 표시돼요.</p>` : ""}
${on || f.state === "wait" ? h`${income(f, await kits())}${worth(await kits())}` : ""}
${on ? await goodsBox(f) : ""}
<section class="box" id="page"><h2>내 양봉장 페이지</h2>${(() => { const g = f.page, d = [g.face, f.intro, f.flowers, f.photo, g.since, g.best, g.why, g.learn, g.word, YEAR.every(([y]) => g[y]), g.hive, g.work], k = d.filter(Boolean).length; return h`<p class="sub">${k === d.length ? "모든 항목을 입력했어요." : `${d.length}개 항목 중 ${k}개를 입력했어요.`} 기업이 양봉장을 선택할 때 보는 페이지예요. 글쓰기가 어려우면 담당자와 통화할 때 말씀해 주세요. 듣고 대신 작성해 드려요.</p><div class="bar" role="img" aria-label="${d.length}개 항목 중 ${k}개"><i style="width:${(k / d.length) * 100}%"></i></div>${on ? h`<a class="btn line" href="${at(`/farm/${f.id}`)}">내 페이지 보기</a>` : ""}`; })()}<form method="post" enctype="multipart/form-data" action="${at("/me/edit")}" class="stack" style="gap:18px"><div class="stack"><div class="who">${face(forPublic(f), "big")}<label>내 사진<small>${f.page.face ? "등록된 사진이 있어요. 새로 선택하면 변경돼요." : "작업복 차림이면 충분해요. 얼굴 공개가 부담스러우면 뒷모습 사진도 괜찮아요."}</small></label></div><input type="file" name="face" accept="image/*" aria-label="내 사진"><label class="tick"><input type="checkbox" name="faceok" value="1"><span>본인 사진이며, 양봉장 페이지에 공개하는 데 동의해요.</span></label>${f.page.face ? h`<label class="tick"><input type="checkbox" name="faceoff" value="1"><span>내 사진 삭제</span></label>` : ""}</div><label>양봉장 이름<input name="name" required maxlength="24" value="${f.name}"></label><label>대표 소개<small>어떤 분인지 2~3문장으로 작성해 주세요.</small><textarea name="intro" maxlength="300">${f.intro}</textarea></label><label>양봉을 시작한 연도<input name="since" inputmode="numeric" maxlength="4" value="${f.page.since || ""}" placeholder="예: 1998"></label><label>생산하는 꿀<small>쉼표로 구분해 입력해 주세요.</small><input name="flowers" maxlength="40" value="${f.flowers}" placeholder="예: 아까시, 야생화, 밤"></label><label>대표 꿀을 소개해 주세요.<textarea name="best" maxlength="150">${f.page.best ?? ""}</textarea></label>${taleForm(f.page)}${[["photo", "양봉장 사진", f.photo, "양봉장이 넓게 보이는 사진이 좋아요."], ["hive", "벌통 사진", f.page.hive, "벌통이 가까이 보이게 찍어 주세요."], ["work", "채밀 작업 사진", f.page.work, "작업하는 손이나 뒷모습 사진도 괜찮아요."]].map(([k, n, v, t]) => h`<label>${n}<small>${v ? "등록된 사진이 있어요. 새로 선택하면 변경돼요." : t}</small><input type="file" name="${k}" accept="image/*"></label>`)}<button class="btn">저장하기</button></form></section>
${f.pass ? passForm("/me/pass") : ""}<form method="post" action="${at("/logout")}"><button class="btn line mini">로그아웃</button></form><details><summary class="sub">탈퇴하기</summary><form method="post" action="${at("/me/leave")}" class="stack" style="margin-top:12px" data-ask="정말 탈퇴할까요? 되돌릴 수 없어요."><p class="small">가입 정보와 사진이 삭제돼요. 진행 중인 계약이 있으면 완료 후 탈퇴할 수 있어요.</p><button class="btn red">탈퇴하기</button></form></details>` });
}
const check = (c: C, e?: string) => page({ title: "서류 심사", who: "farm", status: e ? 400 : 200, body: h`${saved(c, c.farm!.phone)}${c.url.searchParams.get("new") ? h`<p class="ok"><b>${c.farm!.name}의 신청이 접수됐어요.</b><br>담당자가 전화로 안내해 드려요. <b>등록증을 제출하면 우리 양봉장의 실제 납품 금액을 바로 확인할 수 있어요.</b></p>` : ""}<div class="stack"><h1>서류 심사</h1><p>등록된 양봉농가만 입점할 수 있어요. 서류를 확인하고 관할 관청과 대표자에게 전화로 확인해요.</p></div>${err(e)}<form method="post" enctype="multipart/form-data" action="${at("/me/check")}" class="stack" style="gap:22px"><label>양봉농가 등록번호<small>시·군·구청에서 받은 등록증에 적혀 있어요.</small><input name="regno" required maxlength="40" value="${val(c, "regno", c.farm!.regno)}"></label><label>등록증 사진<small>주민등록번호는 가리고 촬영해 주세요. 확인이 끝나면 사진은 삭제해요.</small><input type="file" name="doc" accept="image/*" required></label><label>사육 봉군 수(군)<small>등록증에 적힌 수를 입력해 주세요. 꿀벌 한 무리를 1군으로 세요. 납품 한도를 정할 때만 사용하고, 구매 기업에는 공개하지 않아요.</small><input name="hives" inputmode="numeric" required maxlength="5" value="${val(c, "hives", c.farm!.hives || "")}"></label><fieldset style="border:0;margin:0;padding:0"><legend class="lab">양봉 방식</legend><div class="pick"><label><input type="radio" name="moves" value="0" required ${!Number(val(c, "moves", c.farm!.moves)) ? "checked" : ""}><span>고정 양봉</span></label><label><input type="radio" name="moves" value="1" ${Number(val(c, "moves", c.farm!.moves)) ? "checked" : ""}><span>이동 양봉</span></label></div></fieldset><label class="tick"><input type="checkbox" name="true" value="1" required><span>직접 생산한 국산 천연꿀만 납품하고, 채밀 장소와 날짜를 사실대로 기록하겠습니다.</span></label>${c.farm!.pass ? "" : h`<div class="stack"><h2>로그인 비밀번호</h2><p class="sub">심사 결과와 납품 단가를 확인할 때 사용해요.</p>${PASS}</div>`}<button class="btn">등록증 제출하고 금액 확인하기</button>${c.farm!.pass ? "" : h`<a href="${at("/me")}">나중에 제출하기</a>`}</form>` });
async function checkPost(c: C) {
  const f = c.form!, a = c.farm!; if (a.state === "wait") stop("이미 심사하고 있어요."); if (a.state === "off") stop("담당자에게 먼저 연락해 주세요.");
  const regno = text(f, "regno", "등록번호를", 40, 3), hives = int(f, "hives", "봉군 수를", 10, 5000), moves = f.get("moves") === "1" ? 1 : 0; if (!f.get("true")) stop("국산 천연꿀 확인 항목에 체크해 주세요."); const pw = a.pass ? a.pass : mkpass(passOf(f));
  await limit(`doc|${a.id}`, 10); const doc = await image(f, "doc", 1, "등록증 사진을 올려 주세요."); await drop(a.doc);
  await sql`update honey.farms set regno = ${regno}, hives = ${hives}, moves = ${moves}, doc = ${doc}, pass = ${pw}, state = 'wait', note = '' where id = ${a.id}`; tell("농가 심사를 해 주세요", `${a.place}의 양봉장이 등록증을 올렸어요. 등록증을 보고 시·군·구청과 본인에게 전화해 주세요.`); return go(a.pass ? "/me" : "/me?pw=1");
}
async function editPost(c: C) {
  const f = c.form!, a = c.farm!, name = text(f, "name", "양봉장 이름을", 24, 2), intro = clean(f.get("intro")).slice(0, 300), flowers = clean(f.get("flowers")).slice(0, 40); await limit(`edit|${a.id}`, 40);
  const since = clean(f.get("since")) ? int(f, "since", "시작한 해를", 1940, +kst().slice(0, 4)) : 0, g: Row = { ...a.page, since, best: clean(f.get("best")).slice(0, 150), ...taleOf(f) };
  const me = f.get("face"), up = me instanceof File && me.size > 0; if (up && !f.get("faceok")) stop("내 사진을 올리시려면 공개해도 괜찮다는 표시를 눌러 주세요.");
  if (!up && f.get("faceoff")) { await drop(g.face ?? ""); g.face = ""; }
  const p = await image(f, "photo", 0, ""); if (p) await drop(a.photo);
  for (const k of ["face", "hive", "work"]) { const x = await image(f, k, 0, ""); if (x) { await drop(g[k] ?? ""); g[k] = x; } }
  await sql`update honey.farms set name = ${name}, intro = ${intro}, flowers = ${flowers}, photo = ${p || a.photo}, page = ${JSON.stringify(g)}::text::jsonb where id = ${a.id}`; return go("/me");
}
async function offerPost(c: C, rid: string) {
  const yes = !!c.form!.get("yes"), fid = c.farm!.id;
  const full = await sql.begin(async (t) => {
    const tx = t as unknown as typeof sql;
    const [f] = await tx`select * from honey.farms where id = ${fid} for update`, [r] = await tx`select r.* from honey.reqs r join honey.offers o on o.req_id = r.id where r.id = ${rid} and r.state = 'seek' and o.farm_id = ${fid} and o.state = 'ask' for update of r`;
    if (!r) stop("이미 처리된 요청이에요.");
    if (yes && !(await fits(tx, f, r))) return true;
    await tx`update honey.offers set state = ${yes ? "yes" : "no"} where req_id = ${rid} and farm_id = ${fid}`;
    if (yes) await tx`update honey.reqs set farm_id = ${fid}, state = 'match', moved = ${kst()} where id = ${rid}`;
    return false;
  });
  if (full) stop("올해 납품 가능한 수량을 초과했어요."); if (!yes) await seek(rid); return go("/me");
}
async function logPost(c: C, rid: string) {
  const f = c.form!, [r] = await sql`select id, season, state from honey.reqs where id = ${rid} and farm_id = ${c.farm!.id} and state = any(${["sign", "harvest", "test", "pack"]})`; if (!r) stop("지금은 등록할 수 없어요.");
  const day = clean(f.get("day")); if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day)) || day > kst() || day < kst(-500)) stop("채밀 날짜를 다시 확인해 주세요.");
  // 약속한 해의 꿀만 적을 수 있다. 묵은 꿀이 새 꿀로 둔갑하는 것을 막는다
  if (+day.slice(0, 4) !== r.season) stop(`이 회사와는 ${r.season}년에 생산한 꿀로 계약했어요. 다른 연도에 생산한 꿀은 등록할 수 없어요.`);
  const place = text(f, "place", "채밀 장소를", 30, 2), kgs = int(f, "kg", "채밀량을", 1, 5000), note = clean(f.get("note")).slice(0, 200); await limit(`log|${c.farm!.id}`, 30); const img = await image(f, "photo", 0, "채밀 작업 사진을 올려 주세요.");
  await sql`insert into honey.logs (id, req_id, day, place, note, img, created, kg) values (${id()}, ${rid}, ${day}, ${place}, ${note}, ${img}, ${new Date().toISOString()}, ${kgs})`; return go("/me");
}
async function leavePost(c: C) {
  const a = c.farm!; if ((await sql`select 1 from honey.reqs where farm_id = ${a.id} and (state = any(${LIVE.slice(0, 5)}) or (state = 'done' and not more ? 'paid2'))`).length) stop("진행 중인 계약이나 정산이 남아 있어요. 완료 후 탈퇴하실 수 있어요.");
  if ((await sql`select 1 from honey.orders where farm_id = ${a.id} and state in ('new','paid','sent')`).length) stop("진행 중인 직원 주문이 있어요. 완료 후 탈퇴하실 수 있어요.");
  for (const g of await sql`delete from honey.goods where farm_id = ${a.id} returning img`) await drop(g.img);
  await drop(a.photo); await drop(a.doc); await drop(a.page.hive ?? ""); await drop(a.page.work ?? ""); await drop(a.page.face ?? "");
  // 납품을 마친 기록이 있으면 회사의 확인서를 위해 양봉장 이름과 지역만 남긴다
  const kept = (await sql`select 1 from honey.reqs where farm_id = ${a.id} union all select 1 from honey.orders where farm_id = ${a.id}`).length;
  if (kept) await sql`update honey.farms set phone = ${"left-" + a.id}, pass = '-', owner = '', intro = '', flowers = '', photo = '', doc = '', regno = '', proof = '{}', page = '{}', purse = '{}', hives = 0, state = 'off', note = '탈퇴' where id = ${a.id}`; else await sql`delete from honey.farms where id = ${a.id}`;
  await sql`delete from honey.sessions where who = ${a.id}`; await seekAll(); return go("/", `${COOKIE}=; ${TAIL}; Max-Age=0`);
}

/* ---------- 관리자 ---------- */
const adminPass = async () => (await sql`select v from honey.settings where k = 'admin'`)[0]?.v as string | undefined;
const linkUsed = async () => (await sql`select v from honey.settings where k = 'link'`)[0]?.v === SET_LINK;
const setPage = (key: string, e?: string) => page({ title: "관리자 비밀번호 정하기", status: e ? 400 : 200, body: h`<div class="stack"><h1>관리자 비밀번호 정하기</h1><p>한 번만 쓸 수 있는 화면이에요. 여기서 정한 비밀번호로 들어가시면 돼요.</p></div>${err(e)}<form method="post" action="${at("/admin/set")}" class="stack" style="gap:20px"><input type="hidden" name="key" value="${key}">${PASS}<button class="btn">정하기</button></form>` });
const sms = (p: string, body: string, label: string) => h`<a class="btn line mini" href="sms:${p}?&body=${new Raw(encodeURIComponent(body))}">${label}</a>`;
const SITE = `https://sangjocheck.co.kr${PREFIX}`;
const TABS = [["", "할 일"], ["reqs", "회사 신청"], ["farms", "농가"], ["shop", "직원 주문"], ["safe", "안심 보장"], ["price", "설정"]];
const tabs = (k: string) => h`<nav class="tabs" aria-label="관리자 화면">${TABS.map(([x, n]) => h`<a href="${at(x ? `/admin/${x}` : "/admin")}" ${x === k ? new Raw('aria-current="page"') : ""}>${n}</a>`)}</nav>`;
// 관리자가 지금 움직여야 하는 신청이면 할 일을, 남을 기다리는 중이면 "" 을 준다
/* ---------- 대표에게 알림 메일 ----------
   받는 주소와 열쇠는 코드가 아니라 설정 표에만 둔다(열쇠는 잠가서). 메일에는 이름, 전화, 주소를 적지 않는다. 메일이 안 가도 손님의 신청은 그대로 끝난다. */
type Post = { to: string; key: string; fail?: string };
const MAIL_API = (process.env.VERCEL ? "" : process.env.MAIL_TEST_URL) || "https://api.resend.com/emails";
async function mailNow(): Promise<Post | null> { const [x] = await sql`select v from honey.settings where k = 'mail'`; return x ? JSON.parse(x.v) : null; }
async function mailSend(to: string, key: string, title: string, body: string) {
  const r = await fetch(MAIL_API, { method: "POST", signal: AbortSignal.timeout(8000), headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ from: `${NAME} <onboarding@resend.dev>`, to: [to], subject: title, text: `${body}\n\n관리자 화면에서 보기\n${SITE}/admin` }) });
  if (!r.ok) throw new Error(`mail ${r.status}`);
}
const tell = (title: string, body: string) => after(async () => {
  try { const m = await mailNow(); if (!m) return; let bad = "";
    try { await mailSend(m.to, open(m.key), title, body); } catch (e) { bad = e instanceof Error ? e.message.slice(0, 40) : "mail"; console.error("honey mail", bad); }
    if (bad ? !m.fail : m.fail) await sql`update honey.settings set v = ${JSON.stringify({ to: m.to, key: m.key, ...(bad ? { fail: kst() } : {}) })} where k = 'mail' and v::jsonb ->> 'key' = ${m.key}`;
  } catch (e) { console.error("honey mail", e instanceof Error ? e.message : ""); }
});
// 회사나 농가가 무언가 하고 난 뒤 대표가 할 일이 새로 생겼을 때만 한 번 알린다
async function nudge(by: { id?: string; token?: string }, quiet = false) {
  const [r] = await sql`select r.*, (select coalesce(sum(l.kg), 0)::int from honey.logs l where l.req_id = r.id) kg from honey.reqs r where r.id = ${by.id ?? ""} or r.token = ${by.token ?? ""}`; if (!r) return;
  const d = duty(r); if (r.more.told === d || (!d && !r.more.told)) return; await put(r.id, { told: d });
  if (d && !quiet) tell(`${r.state === "new" ? "새 신청" : "할 일"}: ${r.company}`, `${d}\n\n${r.company}, ${r.due_name} 선물 ${r.count.toLocaleString("ko-KR")}세트`);
}
const mailForm = (m: Post | null) => h`<h2 id="mail">알림 메일</h2><form method="post" action="${at("/admin/mail")}" class="box"><p>${m ? h`새 신청과 할 일이 생기면 <b>${m.to}</b>로 보내 드려요.` : "새 신청이 오거나 할 일이 생기면 메일로 알려 드려요. 하루 100통까지 무료예요."}</p>${m?.fail ? h`<p class="err">${kday(m.fail)}부터 메일이 가지 않고 있어요. 인증 키를 다시 입력해 주세요.</p>` : ""}${m ? "" : h`<p class="sub small"><a href="https://resend.com/signup" target="_blank" rel="noopener">Resend</a>에 <b>알림 받을 메일 주소 그대로</b> 가입하고, API Keys에서 만든 인증 키(re_로 시작)를 입력해 주세요.</p>`}<label>받을 메일 주소<input name="to" type="email" required maxlength="80" value="${m?.to ?? ""}" autocomplete="email"></label><label>인증 키<small>암호화해 보관하며 다시 표시하지 않아요.</small><input name="key" type="password" required maxlength="120" autocomplete="off" placeholder="re_"></label><button class="btn">저장하고 시험 메일 보내기</button></form>${m ? h`<form method="post" action="${at("/admin/mail")}" data-ask="알림 메일을 끌까요?"><input type="hidden" name="off" value="1"><button class="btn line mini">알림 메일 끄기</button></form>` : ""}`;
const callForm = (k: Call & { taken: number }) => h`<h2>농가 모집</h2><form method="post" action="${at("/admin/call")}" class="box"><p>지금 ${k.seats}곳 가운데 ${k.taken}곳을 승인했어요. 정원이 차면 승인할 수 없어요.</p><div class="row"><label>해<input name="year" inputmode="numeric" required maxlength="4" value="${k.year}"></label><label>모집 정원<input name="seats" inputmode="numeric" required maxlength="3" value="${k.seats}"></label></div><label>신청 마감<small>입력하지 않으면 정원이 찰 때까지 접수해요.</small><input name="until" type="date" value="${k.until}"></label><button class="btn mini">저장</button><p><a href="${at("/notice")}">선정 공고문 보기</a></p></form>`;
async function adminCall(c: C) {
  const f = c.form!, year = int(f, "year", "해를", 2026, 2099), seats = int(f, "seats", "모집 정원을", 1, 500), until = clean(f.get("until")); if (until && !/^\d{4}-\d\d-\d\d$/.test(until)) stop("마감일을 다시 선택해 주세요.");
  await sql`insert into honey.settings values ('call', ${JSON.stringify({ year, seats, until })}) on conflict (k) do update set v = excluded.v`; return go("/admin/price");
}
async function adminMail(c: C) {
  const f = c.form!; if (f.get("off")) { await sql`delete from honey.settings where k = 'mail'`; return go("/admin/price"); }
  const to = clean(f.get("to")).toLowerCase(), key = clean(f.get("key")); if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/.test(to)) stop("메일 주소를 다시 확인해 주세요."); if (!/^re_[A-Za-z0-9_]{10,}$/.test(key)) stop("인증 키는 re_로 시작해요. 전체를 복사해 입력해 주세요.");
  await limit("mail", 20); try { await mailSend(to, key, "알림 메일이 켜졌어요", "이제 새 신청이 오거나 할 일이 생기면 이 주소로 알려 드려요."); } catch (e) { const n = e instanceof Error ? e.message : ""; stop(/401|400/.test(n) ? "인증 키가 올바르지 않아요. Resend에서 새로 만들어 입력해 주세요." : /403/.test(n) ? "이 주소로는 보낼 수 없어요. Resend에 가입한 메일 주소와 같은지 확인해 주세요." : "메일 서버가 응답하지 않아요. 잠시 후 다시 시도해 주세요."); }
  await sql`insert into honey.settings values ('mail', ${JSON.stringify({ to, key: seal(key) })}) on conflict (k) do update set v = excluded.v`; return go("/admin/price?mail=1#mail");
}
function duty(r: Row) {
  const m = r.more, need = r.count * r.grams / 1000;
  if (r.state === "cancel") return ""; if (r.state === "done") return !m.paid2 ? `농가 잔금 70% 지급 (${kday(new Date(Date.parse(r.moved) + 7 * 864e5).toISOString().slice(0, 10))}까지)` : m.gotNote && !m.fixed ? "납품 문제 처리하기" : "";
  if (m.ask) return "회사 문의에 답변하기"; if (r.state === "new") return "회사와 통화하고 신청 확인하기"; if (r.state === "seek") return "";
  if (r.state === "match") return !m.ready ? "" : !m.again ? "양봉장 현장 재확인" : !m.coOk ? "" : "계약서와 계약금 확인하기";
  if (!m.paid1) return "농가 계약금 30% 지급"; if (r.state === "sign") return r.kg >= need ? "채밀 기록 확인하기" : ""; if (r.state === "harvest") return m.sample ? "검사 성적서 올리기" : ""; if (r.state === "test") return "중도금 확인하고 포장 시작하기";
  return !m.go ? "잔금 확인 후 발송 안내" : m.ship ? "도착 확인하기" : "";
}
const waits = (r: Row) => ({ seek: r.asking ? "농가 응답" : "맞는 농가", match: !r.more.ready ? "농가의 계약 준비" : "회사의 양봉장 확인", sign: "농가의 채밀 기록", harvest: "농가가 검사용 꿀 발송", pack: "농가가 꿀 보내기" } as Record<string, string>)[r.state] ?? "";
function work(r: Row) {
  const m = r.more, form = (what: string, body: Raw, btn: string, line = false) => h`<form method="post" enctype="multipart/form-data" action="${at(`/admin/do/${r.id}`)}" class="stack"><input type="hidden" name="do" value="${what}">${body}<button class="btn ${line ? "line " : ""}mini">${btn}</button></form>`, i = stepOf(r.state);
  return h`${m.ask ? h`<p class="err"><b>회사 문의</b><br>${lines(m.ask)}</p>${form("reply", h`<label>확인한 내용으로 답하기<textarea name="note" required maxlength="300"></textarea></label>`, "답변 보내기")}` : ""}
${m.gotNote && !m.fixed ? h`<p class="err"><b>납품 문제</b><br>${lines(m.gotNote)}</p>${form("fixed", h``, "해결했어요")}` : ""}
${i === 2 && m.ready && !m.again ? form("again", h`<b>계약금을 받기 전 2차 확인</b><label class="tick"><input type="checkbox" name="a1" value="1" required><span>시·군·구청에 등록 여부를 다시 확인했어요</span></label><label class="tick"><input type="checkbox" name="a2" value="1" required><span>양봉장과 벌통을 직접 확인했어요</span></label><label class="tick"><input type="checkbox" name="a3" value="1" required><span>이체 화면에 나오는 예금주가 대표자와 같아요</span></label><label>확인 방법<select name="how"><option>방문</option><option>영상통화</option></select></label>`, "2차 확인 마침") : ""}
${i >= 3 && r.state !== "cancel" && !m.paid1 ? form("paid1", h`<p class="small">농가 계약금 30%: <b>${won(Math.round(r.pay * r.count * 0.3))}</b></p>`, "계약금 30% 지급 완료") : ""}
${r.state === "done" && !m.paid2 ? form("paid2", h`<p class="small">농가 잔금 70%: <b>${won(r.pay * r.count - Math.round(r.pay * r.count * 0.3))}</b><br>처리하면 계좌번호가 삭제돼요.</p>`, "잔금 70% 지급 완료") : ""}
${i === 6 && !m.go ? form("go", h``, "잔금 확인, 농가에 발송 안내") : ""}`;
}
async function adminDo(c: C, rid: string): Promise<Response> {
  const f = c.form!, what = clean(f.get("do")), [r] = await sql`select * from honey.reqs where id = ${rid}`, m = r?.more, i = r ? stepOf(r.state) : -1, need = (ok: boolean) => { if (!r || !ok) stop("진행 상태가 변경됐어요. 다시 확인해 주세요."); };
  if (what === "reply") { need(!!m?.ask); await put(rid, { reply: text(f, "note", "답을", 300, 2), ask: "" }); }
  else if (what === "fixed") { need(!!m?.gotNote); await put(rid, { fixed: kst() }); }
  else if (what === "again") { need(i === 2 && !!m.ready); if (!f.get("a1") || !f.get("a2") || !f.get("a3")) stop("세 가지를 모두 확인해야 해요."); await put(rid, { again: { day: kst(), how: f.get("how") === "방문" ? "방문" : "영상통화" } }); }
  else if (what === "paid1") { need(i >= 3 && !m.paid1); await put(rid, { paid1: kst() }); }
  else if (what === "paid2") { need(r?.state === "done" && !!m.paid1 && !m.paid2); await put(rid, { paid2: kst() }); await sql`update honey.reqs set more = more - 'acct' where id = ${rid}`; }
  else if (what === "go") { need(r?.state === "pack" && !m.go); await put(rid, { go: kst() }); }
  else if (what === "bpass") { need(!!r?.buyer_id); const p = String(f.get("pass") ?? ""); if (p.length < 8 || p.length > 72) stop("비밀번호는 8자 이상으로 입력해 주세요."); await sql`update honey.buyers set pass = ${mkpass(p)} where id = ${r.buyer_id}`; await sql`delete from honey.sessions where who = ${"b:" + r.buyer_id}`; }
  else return none();
  return go("/admin");
}
/* ---------- 꿀 추가 구매: 납품을 마친 회사의 직원에게만 열린다 ----------
   농가가 쓰던 병 그대로 판다. 선물 값과 나란히 보이지 않게, 선물 신청 화면에서는 이 화면으로 잇지 않는다.
   농가가 받을 값(pay)을 정하면 직원 값(price)이 정해진다. 택배비는 산 사람이 내고 그대로 농가에 간다. */
const SHIP = 4000, sale = (pay: number) => Math.ceil((pay * 1.2) / 500) * 500;
const heavy = (g: number) => (g >= 1000 ? `${g / 1000}kg` : `${g}g`);
type Bank = { bank: string; no: string; holder: string };
async function bankNow(): Promise<Bank | null> { const [x] = await sql`select v from honey.settings where k = 'bank'`; return x ? JSON.parse(x.v) : null; }
const OSTATE: Record<string, string> = { new: "입금 대기", paid: "배송 준비 중", sent: "보냈어요", done: "보냈어요", cancel: "취소했어요" };
async function shopOf(t: string) {
  if (!/^[0-9a-f]{32}$/.test(t)) return null; const [r] = await sql`select r.id, r.company, r.farm_id, f.name, f.place, f.photo, f.page from honey.reqs r join honey.farms f on f.id = r.farm_id where r.more->>'shop' = ${t} and r.state = 'done' and f.state = 'on'`;
  return r ? { ...r, goods: await sql`select id, name, grams, price, year, flower, stock, img from honey.goods where farm_id = ${r.farm_id} and state = 'on' and stock > 0 order by grams, price` } as Row : null;
}
async function shop(c: C, t: string, e?: string) {
  const s = await shopOf(t), bank = await bankNow(); if (!s) return none(); const gs = bank ? (s.goods as Row[]) : [], pick = String(val(c, "good", gs[0]?.id));
  return page({ title: `${s.name} 꿀 추가 구매`, status: e ? 400 : 200, body: h`<div class="stack"><p class="sub">${s.company} 직원분께</p><h1>임직원 전용<br>꿀 추가 구매</h1><p>선물 꿀을 생산한 <b>${s.name}</b>(${s.place})의 꿀을 추가로 구매할 수 있어요. 농가가 기존 용기에 담아 직접 발송해요.</p></div>${err(e)}
${gs.length ? h`<form method="post" action="${at(`/s/${t}`)}" class="stack" style="gap:22px" data-shop data-ship="${SHIP}"><fieldset class="fpick"><legend class="lab">상품 선택</legend><div class="pick">${gs.map((g) => h`<label><input type="radio" name="good" value="${g.id}" data-won="${g.price}" data-left="${g.stock}" required ${pick === g.id ? "checked" : ""}><span class="th">${g.img ? h`<img src="${at(`/img/${g.img}`)}" alt="" loading="lazy">` : blank}</span><span><b>${g.name} ${heavy(g.grams)}</b><small>${g.year}년산 ${g.flower || "꿀"}</small><b class="num">${won(g.price)}</b>${g.stock <= 10 ? h`<small>${g.stock}병 남았어요</small>` : ""}</span></label>`)}</div></fieldset>
<label>수량<select name="qty">${[1, 2, 3, 4, 5].map((n) => h`<option value="${n}" ${String(val(c, "qty", "1")) === String(n) ? "selected" : ""}>${n}병</option>`)}</select></label><div class="sum" aria-live="polite"><span class="sub">입금하실 금액</span><b class="big num" data-total>-</b><span class="small">택배비 ${won(SHIP)}이 포함된 금액이에요. 수량과 관계없이 한 번만 부과돼요.</span></div>
<label>받는 분 이름<input name="person" required maxlength="20" autocomplete="name" value="${val(c, "person")}"></label><label>전화번호<input name="phone" type="tel" required maxlength="14" autocomplete="tel" value="${val(c, "phone")}"></label><label>배송지 주소<textarea name="addr" required maxlength="150" autocomplete="street-address">${val(c, "addr")}</textarea></label>${consent("꿀을 보내 드리기 위한")}<button class="btn">주문하기</button><p class="sub small">판매자는 디시전에스예요. 수령일부터 7일 이내에 개봉하지 않은 상품은 반품할 수 있어요. 파손되거나 잘못 배송된 상품은 교환해 드려요. <b>돌이 지나지 않은 아기에게는 꿀을 먹이지 마세요.</b></p></form>` : h`<p class="ok"><b>현재 판매 중인 꿀이 없어요.</b><br>농가가 상품을 등록하면 이 화면에 표시돼요.</p>`}` });
}
async function shopPost(c: C, t: string): Promise<Response> {
  const f = c.form!, s = await shopOf(t); if (!s || !(await bankNow())) return none(); const qty = int(f, "qty", "병 수를", 1, 5), person = text(f, "person", "받는 분 이름을", 20, 2), phone = phoneOf(f), addr = text(f, "addr", "주소를", 150, 8); agree(f); await limit(`shop|${c.ip}`, 10);
  const token = id(16), gid = clean(f.get("good"));
  await sql.begin(async (tx) => {
    const [g] = await tx`update honey.goods set stock = stock - ${qty} where id = ${gid} and farm_id = ${s.farm_id} and state = 'on' and stock >= ${qty} returning *`; if (!g) stop("재고가 부족해요. 수량을 줄이거나 다른 상품을 선택해 주세요.");
    await tx`insert into honey.orders values (${id()}, ${token}, ${s.id}, ${s.farm_id}, ${gid}, ${`${g.name} ${heavy(g.grams)} (${g.year}년)`}, ${qty}, ${g.price}, ${g.pay}, ${SHIP}, ${person}, ${phone}, ${addr}, 'new', '', ${kst()}, ${kst()})`;
  });
  tell("직원 주문이 들어왔어요", "입금을 확인해 주세요."); return go(`/o/${token}`);
}
const orderBy = async (t: string) => (/^[0-9a-f]{32}$/.test(t) ? (await sql`select o.*, f.name fname from honey.orders o join honey.farms f on f.id = o.farm_id where o.token = ${t}`)[0] : undefined);
async function orderPage(t: string, e?: string) {
  const o = await orderBy(t), b = await bankNow(); if (!o) return none();
  return page({ title: "꿀 주문", status: e ? 400 : 200, body: h`<div class="stack"><h1>${OSTATE[o.state]}</h1><p class="sub">${o.fname}</p></div>${err(e)}${o.state === "new" && b ? h`<section class="sum"><span class="sub">입금하실 금액</span><b class="big num">${won(o.price * o.qty + o.ship)}</b><span><b>${b.bank} ${b.no}</b><br>${b.holder}</span></section><p>주문자 이름으로 5일 이내에 입금해 주세요. 입금이 확인되면 농가가 발송해요.</p>` : ""}
<section class="box"><dl class="kv num"><dt>꿀</dt><dd>${o.title}</dd><dt>병 수</dt><dd>${o.qty}병</dd><dt>상품 금액</dt><dd>${won(o.price * o.qty)}</dd><dt>택배비</dt><dd>${won(o.ship)}</dd>${o.track ? h`<dt>송장번호</dt><dd>${o.track}</dd>` : ""}</dl></section><button type="button" class="btn line" data-copy>이 화면 주소 복사</button><p class="sub small">주문 상황은 이 주소에서 보실 수 있어요.</p>${o.state === "new" ? h`<form method="post" action="${at(`/o/${t}`)}" data-ask="주문을 취소할까요?"><button class="btn line mini">주문 취소</button></form>` : ""}` });
}
// 입금 전 취소: 병 수를 되돌린다. 두 번 눌러도 한 번만 되돌아간다
async function dropOrder(oid: string) { await sql.begin(async (tx) => { const [o] = await tx`update honey.orders set state = 'cancel', moved = ${kst()} where id = ${oid} and state = 'new' returning good_id, qty`; if (o) await tx`update honey.goods set stock = stock + ${o.qty} where id = ${o.good_id}`; }); }
function qrPath(text: string) { const q = qrcode(0, "M"); q.addData(text); q.make(); const n = q.getModuleCount(); let d = ""; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`; return { n, d }; }
async function qrBox(rid: string, more: Row, farmOn: boolean) {
  if (!farmOn || !(await bankNow())) return ""; let t = more.shop as string | undefined;
  if (!t) { t = id(16); await sql`update honey.reqs set more = more || ${JSON.stringify({ shop: t })}::text::jsonb where id = ${rid} and not more ? 'shop'`; t = (await sql`select more->>'shop' s from honey.reqs where id = ${rid}`)[0].s as string; }
  const link = `${SITE}/s/${t}`, { n, d } = qrPath(link);
  return h`<section class="box"><h2>임직원 추가 구매</h2><p>직원이 이 양봉장의 꿀을 직접 구매할 수 있는 페이지예요. 회사의 별도 업무는 없어요. 사내 게시판에 안내하거나 인쇄해 사용하세요.</p>${new Raw(`<svg class="qr" viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="꿀 추가 구매 화면 QR코드"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#191919"/></svg>`)}<button type="button" class="btn line" data-copy data-text="${link}">직원용 주소 복사</button><a href="${at(`/s/${t}`)}">화면 보기</a></section>`;
}
// 농가 쪽
// 보내야 할 직원 주문은 농가 화면 맨 위에 둔다
async function sendBox(f: Row) {
  const os = await sql`select * from honey.orders where farm_id = ${f.id} and state = 'paid' order by created`;
  return h`${os.map((o) => h`<form method="post" action="${at(`/me/send/${o.id}`)}" class="now" style="background:var(--deep)"><span>처리할 일</span><h3>발송할 상품: ${o.title} ${o.qty}병</h3><p>${o.person} ${tel(o.phone)}<br>${lines(o.addr)}</p><p class="small">정산 금액 <b class="num">${won(o.pay * o.qty + o.ship)}</b> (택배비 포함)</p><label>송장번호<input name="track" required maxlength="30"></label><button class="btn">발송 완료</button></form>`)}`;
}
async function goodsBox(f: Row) {
  const gs = await sql`select * from honey.goods where farm_id = ${f.id} order by created desc`, os = await sql`select * from honey.orders where farm_id = ${f.id} and state = 'sent'`, y = +kst().slice(0, 4), ready = !!f.purse.tail;
  return h`<section class="box" id="goods"><h2>남은 꿀 추가 판매</h2><p>기존 용기 그대로 판매할 수 있어요. 납품받은 기업의 직원에게만 공개돼요.</p>${os.length ? h`<p class="ok">발송한 ${os.length}건은 7일 이내에 정산해 드려요.</p>` : ""}${gs.length ? h`<ul class="logs">${gs.map((g) => h`<li><b>${g.name} ${heavy(g.grams)}</b> ${g.year}년 ${g.flower}<br><span class="num">정산 금액 ${won(g.pay)}, 직원 판매가 ${won(g.price)}</span><form method="post" action="${at(`/me/good/${g.id}`)}" class="row" style="align-items:end;margin-top:8px"><label>남은 병<input name="stock" inputmode="numeric" required maxlength="4" value="${g.state === "on" ? g.stock : 0}"></label><button class="btn line mini">변경하기</button></form></li>`)}</ul>` : ""}
<details ${gs.length ? "" : "open"}><summary><b>상품 등록</b></summary><form method="post" enctype="multipart/form-data" action="${at("/me/goods")}" class="stack" style="gap:18px;margin-top:14px"><label>병 이름<input name="name" required maxlength="20" placeholder="예: 유리병, 플라스틱 꿀병"></label><div class="row"><label>꿀 무게(g)<input name="grams" inputmode="numeric" required maxlength="5" placeholder="예: 2400"></label><label>남은 병<input name="stock" inputmode="numeric" required maxlength="4"></label></div><div class="row"><label>생산 연도<select name="year">${[0, 1, 2].map((n) => h`<option>${y - n}</option>`)}</select></label><label>꽃<input name="flower" maxlength="12" placeholder="예: 아까시꿀"></label></div><label>병당 정산 금액<small>용기 비용을 포함해 입력해 주세요. 직원 판매가는 디시전에스 판매 마진을 더한 금액이에요. 예를 들어 5만 원이면 6만 원에 판매돼요. 택배비 ${won(SHIP)}은 별도로 받아 전액 지급해요.</small><input name="pay" inputmode="numeric" required maxlength="7"></label><label>사진<input type="file" name="photo" accept="image/*"></label>${ready ? h`<p class="sub small">입금 계좌: ${f.purse.bank} ···${f.purse.tail}</p>` : h`<label>입금 은행<input name="bank" required maxlength="20"></label><label>계좌번호<small>암호화해 보관하고, 탈퇴하면 삭제해요.</small><input name="acct" inputmode="numeric" required maxlength="24" autocomplete="off"></label><label>예금주<small>등록증의 대표자와 이름이 같아야 해요.</small><input name="holder" required maxlength="20"></label>`}<label class="tick"><input type="checkbox" name="pure" value="1" required><span>직접 생산한 국산 천연꿀이고, 생산 연도를 사실대로 입력했어요. 사양꿀이 아니에요.</span></label><button class="btn">등록하기</button></form></details></section>`;
}
function acctOf(f: FormData, owner: string) {
  const bank = text(f, "bank", "은행을", 20, 2), acct = clean(f.get("acct")).replace(/\D/g, ""), holder = text(f, "holder", "예금주를", 20, 2);
  if (acct.length < 9 || acct.length > 16) stop("계좌번호를 다시 확인해 주세요."); if (holder.replace(/\s/g, "") !== owner.replace(/\s/g, "")) stop("예금주가 대표자와 같아야 해요.");
  return { bank, acct: seal(acct), tail: acct.slice(-4), holder };
}
async function goodsPost(c: C, what: string, gid: string): Promise<Response> {
  const f = c.form!, a = c.farm!; await limit(`goods|${a.id}`, 60);
  if (what === "good") { const n = int(f, "stock", "남은 병을", 0, 9999); await sql`update honey.goods set stock = ${n}, state = ${n ? "on" : "off"} where id = ${gid} and farm_id = ${a.id}`; return go("/me#goods"); }
  if (what === "send") { const [o] = await sql`update honey.orders set state = 'sent', track = ${text(f, "track", "송장번호를", 30, 4)}, moved = ${kst()} where id = ${gid} and farm_id = ${a.id} and state = 'paid' returning id`; if (!o) stop("지금은 등록할 수 없어요."); return go("/me"); }
  if (!onNow(a)) stop("승인 후 등록할 수 있어요."); if (!f.get("pure")) stop("국산 천연꿀 확인 항목에 체크해 주세요.");
  const y = +kst().slice(0, 4), name = text(f, "name", "병 이름을", 20, 2), grams = int(f, "grams", "꿀 무게를", 100, 20000), stock = int(f, "stock", "남은 병을", 1, 9999), year = int(f, "year", "생산 연도를", y - 2, y), pay = int(f, "pay", "정산 금액을", 3000, 1000000), purse = a.purse.tail ? null : acctOf(f, String(a.owner));
  if ((await sql`select 1 from honey.goods where farm_id = ${a.id}`).length >= 20) stop("상품은 20개까지 등록할 수 있어요.");
  const img = await image(f, "photo", 0, ""); if (purse) await sql`update honey.farms set purse = ${JSON.stringify(purse)}::text::jsonb where id = ${a.id}`;
  await sql`insert into honey.goods values (${id()}, ${a.id}, ${name}, ${grams}, ${pay}, ${sale(pay)}, ${year}, ${clean(f.get("flower")).slice(0, 12)}, ${stock}, ${img}, 'on', ${kst()})`; return go("/me#goods");
}
// 관리자 쪽
const orderDesk = (os: Row[]) => os.map((o) => h`<section class="box"><span class="tag ${o.state === "new" || o.state === "sent" ? "r" : "w"}">직원 주문</span><h3>${o.title} ${o.qty}병</h3>${o.state === "new" ? h`<p class="duty">입금 확인하기</p>` : o.state === "sent" ? h`<p class="duty">농가 정산하기 (${kday(new Date(Date.parse(o.moved) + 7 * 864e5).toISOString().slice(0, 10))}까지)</p>` : h`<p class="sub">${o.state === "paid" ? "농가가 보내기를 기다리고 있어요" : o.state === "done" ? "정산까지 마쳤어요" : "취소했어요"}</p>`}<dl class="kv num"><dt>산 사람</dt><dd>${o.person} <a href="tel:${o.phone}">${tel(o.phone)}</a></dd><dt>입금 금액</dt><dd>${won(o.price * o.qty + o.ship)}</dd><dt>농가</dt><dd>${o.fname}</dd><dt>농가 정산 금액</dt><dd>${won(o.pay * o.qty + o.ship)}</dd>${o.state === "sent" ? h`<dt>농가 계좌</dt><dd>${o.purse.bank} ${open(o.purse.acct) || "열 수 없음. 농가에 물어보세요"}<br>${o.purse.holder}</dd>` : ""}${o.track ? h`<dt>송장</dt><dd>${o.track}</dd>` : ""}<dt>주문한 날</dt><dd>${o.created}</dd></dl>${o.state === "new" || o.state === "sent" ? h`<form method="post" action="${at(`/admin/order/${o.id}`)}"><input type="hidden" name="from" value="${o.state}"><button class="btn mini">${o.state === "new" ? "입금 확인했어요" : "농가에 정산했어요"}</button></form>` : ""}${o.state === "new" ? h`<form method="post" action="${at(`/admin/order/${o.id}`)}" data-ask="주문을 취소할까요?"><input type="hidden" name="from" value="drop"><button class="btn red mini">취소</button></form>` : ""}</section>`);
const ordersOf = (all: boolean) => sql`select o.*, f.name fname, f.purse from honey.orders o join honey.farms f on f.id = o.farm_id where ${all} or o.state in ('new','sent') order by (o.state in ('new','sent')) desc, o.created desc limit 300`;
async function adminOrder(c: C, oid: string) {
  const from = clean(c.form!.get("from")); if (from === "drop") { await dropOrder(oid); return go("/admin/shop"); }
  const to = from === "new" ? "paid" : from === "sent" ? "done" : stop("넘길 수 없는 단계예요."), [o] = await sql`update honey.orders set state = ${to}, moved = ${kst()} where id = ${oid} and state = ${from} returning id`; if (!o) stop("진행 상태가 변경됐어요. 다시 확인해 주세요."); return go("/admin/shop");
}
async function adminBank(c: C) {
  const f = c.form!; if (f.get("off")) { await sql`delete from honey.settings where k = 'bank'`; return go("/admin/shop"); }
  const b: Bank = { bank: text(f, "bank", "은행을", 20, 2), no: text(f, "no", "계좌번호를", 24, 9), holder: text(f, "holder", "예금주를", 20, 2) }; if (!/^[\d-]+$/.test(b.no)) stop("계좌번호는 숫자와 -만 입력해 주세요."); if (!f.get("safe")) stop("구매안전서비스 확인에 체크해 주세요.");
  await sql`insert into honey.settings values ('bank', ${JSON.stringify(b)}) on conflict (k) do update set v = excluded.v`; return go("/admin/shop");
}
const bankForm = (b: Bank | null) => h`<section class="box"><span class="tag ${b ? "" : "w"}">${b ? "직원 주문 받는 중" : "아직 닫혀 있음"}</span><h2>입금받을 계좌</h2><p class="sub small">계좌를 넣어야 직원용 화면이 열려요. 주문한 사람에게만 보여요.</p>${b ? h`<p class="num"><b>${b.bank} ${b.no}</b> ${b.holder}</p>` : ""}<form method="post" action="${at("/admin/bank")}" class="stack" style="gap:16px"><label>은행<input name="bank" required maxlength="20"></label><label>계좌번호<input name="no" required maxlength="24" inputmode="numeric" autocomplete="off"></label><label>예금주<input name="holder" required maxlength="20"></label><label class="tick"><input type="checkbox" name="safe" value="1" required><span>선입금 판매에 필요한 구매안전서비스(은행 에스크로 등)를 확인했어요.</span></label><button class="btn mini">저장하고 열기</button></form>${b ? h`<form method="post" action="${at("/admin/bank")}" data-ask="직원 주문을 닫을까요?"><input type="hidden" name="off" value="1"><button class="btn red mini">닫기</button></form>` : ""}</section>`;
function leadDesk(gs: Lead[], n: number, q: string, fresh: string | null) {
  return h`<h2>입점 전 양봉장</h2><p class="sub">공개 화면에 흑백으로 나와요. 통화해서 싫다고 하시면 숨겨 주세요.</p>${fresh ? h`<p class="ok"><b>${(+fresh || 0).toLocaleString("ko-KR")}곳을 새로 넣었어요.</b>${+fresh ? "" : " 이미 있거나 양봉장으로 보이는 이름이 없었어요."}</p>` : ""}
<section class="box"><h3>정부 자료로 한꺼번에 넣기</h3><p>행정안전부 인허가 자료에서 양봉장으로 보이는 상호만 골라 넣어요. 서울, 문 닫은 곳, 사람 이름으로 된 상호, 전에 빼 달라고 한 곳은 넣지 않아요.</p><a class="btn line" href="${BULK_URL}" target="_blank" rel="noopener">1. 식품소분업 자료 받으러 가기</a><p class="sub small">열린 화면에서 파란 "바로가기" 단추를 누르면 받아져요.</p><form method="post" action="${at("/admin/lead")}" class="stack" style="gap:14px"><input type="hidden" name="do" value="bulk"><input type="hidden" name="rows"><label>2. 받은 CSV 파일 고르기<input type="file" multiple data-bulk></label><p class="sub small" data-say role="status">파일은 이 기기 안에서만 읽어요. 상호와 시·군·구만 보내요.</p><button class="btn" disabled>3. 양봉장 넣기</button></form></section>
<form class="find" action="${at("/admin/farms")}" role="search"><input name="q" value="${q}" maxlength="20" aria-label="입점 전 양봉장 찾기" placeholder="이름이나 시·군"><button class="btn">찾기</button></form><p class="sub small">${n.toLocaleString("ko-KR")}곳 가운데 ${gs.length}곳을 보여 드려요.</p><section class="box"><ul class="logs">${gs.map((x) => h`<li><b>${x.name}</b> ${x.area} ${x.city} <span class="tag ${x.state === "on" ? "" : "w"}">${x.state === "on" ? "흑백으로 보임" : x.state === "join" ? "함께함" : "숨김"}</span><br><a class="small" href="${x.url}" target="_blank" rel="noopener">${x.src}</a>${x.state === "join" ? "" : h`<form method="post" action="${at(`/admin/lead/${x.id}`)}" style="margin-top:8px" ${x.state === "off" ? new Raw('data-ask="농가가 빼 달라고 한 곳일 수 있어요. 올려도 된다고 하셨나요?"') : ""}><input type="hidden" name="do" value="${x.state === "on" ? "off" : "on"}"><button class="btn line mini">${x.state === "on" ? "숨기기" : "다시 보이기"}</button></form>`}</li>`)}</ul></section>
<details class="box"><summary><b>입점 전 양봉장 더하기</b></summary><form method="post" action="${at("/admin/lead")}" class="stack" style="gap:18px;margin-top:14px"><input type="hidden" name="do" value="add"><label>양봉장 이름<small>상호만 입력해 주세요. 사람 이름은 입력하지 마세요.</small><input name="name" required maxlength="24"></label><div class="row"><label>시·도<select name="area" required><option value="">선택</option>${AREAS.map((a) => h`<option>${a}</option>`)}</select></label><label>시·군·구<input name="city" maxlength="12"></label></div><label>어디에 공개되어 있나요?<input name="src" required maxlength="30" placeholder="예: 농장 홈페이지"></label><label>그 주소<small>구글 지도 주소는 쓸 수 없어요.</small><input name="url" type="url" required maxlength="300"></label><button class="btn">더하기</button></form></details>`;
}
async function admin(e?: string, tab = "", c?: C) {
  const fq = clean(c?.url.searchParams.get("q")).slice(0, 20); if (tab === "farms") await seed();
  const gs = (tab === "farms" ? await sql`select * from honey.leads where ${!fq} or name ilike ${like(fq)} or city ilike ${like(fq)} order by created desc, area, city, name limit 40` : []) as unknown as Lead[], gn = tab === "farms" ? (await sql`select count(*)::int n from honey.leads where ${!fq} or name ilike ${like(fq)} or city ilike ${like(fq)}`)[0].n as number : 0, os = tab === "" || tab === "shop" ? await ordersOf(tab === "shop") : [], todo = os.filter((o) => o.state === "new" || o.state === "sent").length;
  const fs = await sql`select f.*, (select count(*)::int from honey.farms x where x.id <> f.id and x.regno <> '' and replace(x.regno, ' ', '') = replace(f.regno, ' ', '')) twins from honey.farms f where owner <> '' order by (state = 'wait') desc, created desc limit 300`, rs = await sql`select r.*, f.name fname, f.phone fphone, (select b.no from honey.bonds b where b.req_id = r.id) bondno, (select count(*)::int from honey.logs l where l.req_id = r.id) logs, (select coalesce(sum(l.kg), 0)::int from honey.logs l where l.req_id = r.id) kg, f.hives fhives, f.regno fregno, (select x.name from honey.offers o join honey.farms x on x.id = o.farm_id where o.req_id = r.id and o.state = 'ask') asking, (select x.phone from honey.offers o join honey.farms x on x.id = o.farm_id where o.req_id = r.id and o.state = 'ask') aphone from honey.reqs r left join honey.farms f on f.id = r.farm_id order by (r.state in ('done','cancel')), r.created desc limit 300`, ks = await kits();
  const live = rs.filter((r) => LIVE.includes(r.state)), sum = (k: string) => live.reduce((a, r) => a + r[k] * r.count, 0), wait = fs.filter((f) => f.state === "wait");
  const next: Record<string, string> = { new: "회사 확인함, 양봉장 찾기", match: "계약과 계약금 확인함", sign: "채밀 완료로 넘기기", harvest: "검사 통과로 넘기기", test: "중도금 확인함, 포장 시작", pack: "납품까지 마침" };
  const ready = (r: Row) => (r.state === "match" ? r.more.ready && r.more.again && r.more.coOk : r.state === "sign" ? r.kg * 1000 >= r.count * r.grams : r.state === "harvest" ? r.more.sample : r.state === "pack" ? r.more.go && r.more.ship : true), busy = rs.filter(duty), shownR = tab === "reqs" ? rs : tab === "" ? busy : [], shownF = tab === "farms" ? fs : tab === "" ? wait : [];
  return page({ title: "관리자", who: "admin", wide: true, status: e ? 400 : 200, body: h`<h1>관리자</h1>${tabs(tab)}${c ? saved(c) : ""}${err(e)}${tab === "" ? h`<p class="ok"><b>${busy.length + wait.length + todo ? `처리할 일이 ${busy.length + wait.length + todo}가지 있어요.` : "지금 처리할 일이 없어요."}</b></p>` : ""}${tab !== "reqs" ? "" : h`<section class="sum"><dl class="kv num"><dt>확인할 농가</dt><dd>${wait.length}곳</dd><dt>확인할 회사 신청</dt><dd>${rs.filter((r) => r.state === "new").length}건</dd><dt>진행 중인 계약</dt><dd>${live.length}건</dd><dt>매출(회사 납부액)</dt><dd>${won(sum("price"))}</dd><dt>농가 지급액</dt><dd>${won(sum("pay"))}</dd><dt>차액 (병, 상자, 검사, 배송, 세금 공제 전)</dt><dd>${won(sum("price") - sum("pay"))}</dd></dl></section>`}
${tab === "reqs" && !rs.length ? h`<p class="sub">아직 없어요.</p>` : ""}${shownR.map((r) => h`<section class="box"><span class="tag ${r.state === "new" ? "r" : "w"}">${FLOW[stepOf(r.state)]?.[1] ?? "취소"}</span><h3>${r.company} <span class="sub small">${r.region}</span></h3>${duty(r) ? h`<p class="duty">${duty(r)}</p>` : waits(r) && r.state !== "cancel" ? h`<p class="sub">${waits(r)}를 기다리고 있어요</p>` : ""}<dl class="kv num"><dt>담당자</dt><dd>${r.person} <a href="tel:${r.phone}">${tel(r.phone)}</a>${r.more.hope ? h`<br>가까운 지역부터 추천: ${nearOf(r.more.hope).join(", ")}` : ""}${r.email ? h`<br>${r.email}` : ""}</dd><dt>선물</dt><dd>${r.due_name}, ${r.kit} × ${r.count}</dd><dt>회사 금액</dt><dd>${won(r.price * r.count)}</dd><dt>농가 금액</dt><dd>${won(r.pay * r.count)}</dd>${r.fname ? h`<dt>양봉장</dt><dd>${r.fname} ${/^0/.test(r.fphone) ? h`<a href="tel:${r.fphone}">${tel(r.fphone)}</a>` : ""}</dd>` : r.state === "seek" ? h`<dt>묻는 중</dt><dd>${r.asking ?? "맞는 농가 없음"}</dd>` : ""}${r.more.ready ? h`<dt>농가 계좌</dt><dd>${r.more.paid2 ? "정산이 끝나 지움" : h`${r.more.bank} ${open(r.more.acct) || "열 수 없음. 농가에 다시 물어보세요"}<br>${r.more.holder}`}</dd><dt>사업자</dt><dd>${r.more.biz ? h`${r.more.biz}<br><span class="${r.more.nts === "계속사업자" ? "tag" : "tag r"}">${r.more.nts || "국세청 확인 전. 홈택스에서 확인"}</span>` : "없음"}</dd>` : ""}<dt>2차 확인</dt><dd>${r.more.again ? `${r.more.again.day} ${r.more.again.how}` : "-"}</dd><dt>회사 확인</dt><dd>${r.more.coOk || "-"}</dd><dt>채밀 기록</dt><dd>${r.logs}건, ${r.kg}kg / ${kg(r.count * r.grams)}${r.kg && r.fhives ? h`<br><span class="sub small">1군당 ${Math.round(r.kg / r.fhives * 10) / 10}kg</span>` : ""}</dd>${r.testno ? h`<dt>검사</dt><dd>${r.testno}</dd>` : ""}</dl><div class="row">${r.aphone ? sms(r.aphone, `[${NAME}] 납품 요청이 있어요. 금액을 확인하고 수락 여부를 선택해 주세요. ${SITE}/me`, "농가에 문자로 알리기") : ""}${!["cancel"].includes(r.state) ? sms(r.phone, `[${NAME}] ${r.company} 선물 진행 상황이에요. ${SITE}/r/${r.token}`, "회사에 문자로 알리기") : ""}</div>${work(r)}${LIVE.includes(r.state) && r.state !== "done" ? h`<details><summary><b>${r.bondno ? `회사 증권 올림 (${r.bondno})` : "이 회사의 선금보증 증권 올리기"}</b></summary><form method="post" enctype="multipart/form-data" action="${at(`/admin/bond/${r.id}`)}" class="stack" style="margin-top:12px"><p class="sub small">이 회사만 볼 수 있어요. 회사 진행 화면에 바로 보여요.</p><label>기관<input name="org" required maxlength="40" value="SGI서울보증"></label><label>증권번호<input name="no" required maxlength="40"></label><label>보증 금액<input name="amount" inputmode="numeric" required value="${parts(r.price * r.count)[0]}"></label><label>끝나는 날<input type="date" name="until" required></label><label>증권 사진<input type="file" name="photo" accept="image/*" required></label><button class="btn line mini">등록하기</button></form></details>` : ""}${next[r.state] && ready(r) ? h`<form method="post" enctype="multipart/form-data" action="${at(`/admin/req/${r.id}`)}" class="stack"><input type="hidden" name="from" value="${r.state}">${r.state === "harvest" ? h`<label>검사 기관과 성적서 번호<input name="testno" required maxlength="60"></label><label>성적서 사진<small>회사도 봐요. 농가 주소와 전화번호는 가려 주세요.</small><input type="file" name="photo" accept="image/*" required></label>` : ""}<button class="btn mini">${next[r.state]}</button></form>` : ""}${["match", "sign"].includes(r.state) ? h`<details><summary class="sub small">흉작 등으로 양봉장 교체하기</summary><form method="post" action="${at(`/admin/req/${r.id}`)}" class="stack" style="margin-top:10px" data-ask="이 양봉장 대신 다른 양봉장을 찾을까요?"><input type="hidden" name="from" value="${r.state}"><input type="hidden" name="swap" value="1"><p class="sub small">다른 양봉장에 다시 납품 요청을 보내요. 지금 양봉장의 계좌와 채밀 기록은 삭제돼요.</p><label class="tick"><input type="checkbox" name="yes" value="1" required><span>회사에 알리고 교체에 동의받았어요</span></label><label class="tick"><input type="checkbox" name="back" value="1" required><span>농가에 계약금을 지급하지 않았거나, 지급한 계약금을 돌려받았어요</span></label><button class="btn line mini">다른 양봉장 찾기</button></form></details>` : ""}${!["done", "cancel"].includes(r.state) ? h`<form method="post" action="${at(`/admin/req/${r.id}`)}" data-ask="이 신청을 취소할까요?"><input type="hidden" name="from" value="${r.state}"><input type="hidden" name="cancel" value="1"><button class="btn red mini">취소</button></form>` : ""}${r.buyer_id ? h`<details><summary class="sub small">회사 비밀번호 새로 정해 주기</summary><form method="post" action="${at(`/admin/do/${r.id}`)}" class="stack" style="margin-top:10px" data-ask="담당자와 통화하셨나요?"><input type="hidden" name="do" value="bpass"><label>새 비밀번호<input name="pass" required minlength="8" maxlength="72" autocomplete="off"></label><button class="btn line mini">변경하기</button></form></details>` : ""}</section>`)}
${tab === "farms" && !fs.length ? h`<p class="sub">아직 없어요.</p>` : ""}${shownF.map((f) => h`<section class="box"><span class="tag ${f.state === "wait" ? "r" : onNow(f) ? "" : "w"}">${f.state === "wait" ? "심사할 곳" : onNow(f) ? `승인 (${f.until}까지)` : f.state === "on" ? "확인 기간 지남" : f.state === "back" ? "다시 올리기 기다림" : f.state === "off" ? "숨김" : "서류 안 올림"}</span><h3>${f.name} <span class="sub small">${f.place}</span></h3><dl class="kv num"><dt>대표자</dt><dd>${f.owner} <a href="tel:${f.phone}">${tel(f.phone)}</a></dd><dt>등록번호</dt><dd>${f.regno || "-"}</dd><dt>사육 봉군</dt><dd>${f.hives}군, ${f.moves ? "이동" : "고정"}</dd><dt>납품 한도</dt><dd>${n3(capKg(f))}kg</dd><dt>예비 물량</dt><dd>${n3(part(f.hives, SPARE))}kg${f.proof.spare?.length ? h`<br><span class="tag">${f.proof.spare.join(", ")}년 열림</span>` : " (닫힘)"}</dd>${f.proof.office ? h`<dt>관청 확인</dt><dd>${f.checked}<br>${f.proof.office}</dd>` : ""}</dl>${f.regno ? h`<b>자동 확인 결과</b>${markList(autoMarks(f as unknown as Parameters<typeof autoMarks>[0]))}` : ""}${f.doc ? h`<a class="btn line mini" href="${at(`/img/${f.doc}`)}" target="_blank" rel="noopener">등록증 사진 보기</a>` : ""}
${f.state === "wait" ? h`<form method="post" action="${at(`/admin/farm/${f.id}`)}" class="stack"><b>세 가지를 모두 확인해야 승인돼요</b><label class="tick"><input type="checkbox" name="c1" value="1" required><span>등록증의 이름과 번호가 적은 것과 같아요</span></label><label class="tick"><input type="checkbox" name="c2" value="1" required><span>시·군·구청에 문의해 등록 여부를 확인했어요</span></label><label>어느 관청 어느 부서에 물으셨나요?<small>회사에도 보여요. 직원 이름은 적지 마세요.</small><input name="office" required maxlength="40" placeholder="예: 충주시청 축산과"></label><label class="tick"><input type="checkbox" name="c3" value="1" required><span>본인과 통화했어요</span></label><button class="btn mini" name="do" value="ok">입점 승인</button></form><form method="post" action="${at(`/admin/farm/${f.id}`)}" class="stack"><label>반려 사유<input name="note" required maxlength="100" placeholder="예: 사진이 흐려 번호가 안 보여요"></label><button class="btn red mini" name="do" value="back">다시 올려 달라고 하기</button></form><form method="post" action="${at(`/admin/farm/${f.id}`)}" class="stack" data-ask="이번에는 선정하지 않을까요? 농가에 사유가 표시돼요."><label>미선정 사유<small>농가에 그대로 표시돼요. 정중하게 작성해 주세요.</small><input name="note" required maxlength="100" placeholder="예: 올해 모집 인원이 마감되었습니다"></label><button class="btn red mini" name="do" value="off">이번에는 선정하지 않기</button></form>` : ""}${onNow(f) ? h`<form method="post" action="${at(`/admin/farm/${f.id}`)}" class="stack"><label>비공개 사유<input name="note" required maxlength="100"></label><button class="btn red mini" name="do" value="off">회사에 안 보이게 하기</button></form><details><summary><b>예비 물량 열기</b></summary><form method="post" action="${at(`/admin/farm/${f.id}`)}" class="stack" style="margin-top:12px"><input type="hidden" name="do" value="spare"><p class="sub small">주문이 많거나 다른 양봉장이 흉작일 때 ${n3(part(f.hives, SPARE))}kg을 더 맡겨요. 기본 한도가 남은 양봉장에 먼저 묻고, 없을 때만 사용해요.</p><label>어느 해 꿀인가요?<select name="year">${spareYears().map((y) => h`<option value="${y}">${y}년</option>`)}</select></label><label class="tick"><input type="checkbox" name="yes" value="1" required><span>농가와 통화해 추가 납품에 동의받았어요</span></label><button class="btn line mini">예비 물량 열기</button></form>${f.proof.spare?.length ? h`<form method="post" action="${at(`/admin/farm/${f.id}`)}" style="margin-top:10px"><button class="btn red mini" name="do" value="unspare">예비 물량 닫기</button></form>` : ""}</details>` : ""}${f.state === "off" ? h`<form method="post" action="${at(`/admin/farm/${f.id}`)}"><button class="btn line mini" name="do" value="draft">등록증부터 다시 받기</button></form>` : ""}<details><summary>농가 이야기 대신 작성</summary><form method="post" action="${at(`/admin/farm/${f.id}`)}" class="stack" style="margin-top:12px"><input type="hidden" name="do" value="tale"><p class="sub small">통화하며 들은 내용을 적어 주세요. 농가 페이지에 공개되고, 농가가 직접 고칠 수 있어요.</p><label>대표 소개<textarea name="intro" maxlength="300">${f.intro}</textarea></label>${taleForm(f.page)}<label class="tick"><input type="checkbox" name="yes" value="1" required><span>이 내용을 공개해도 된다고 농가에 확인받았어요</span></label><button class="btn line">저장하기</button></form></details><details><summary class="sub small">비밀번호 새로 정해 주기</summary><form method="post" action="${at(`/admin/farm/${f.id}`)}" class="stack" style="margin-top:10px" data-ask="본인과 통화하셨나요?"><label>새 비밀번호<input name="pass" required minlength="8" maxlength="72" autocomplete="off"></label><button class="btn line mini" name="do" value="pass">변경하기</button></form></details></section>`)}
${orderDesk(os)}${tab === "shop" ? h`${os.length ? "" : h`<p class="sub">아직 주문이 없어요.</p>`}${bankForm(await bankNow())}` : ""}${tab === "farms" ? leadDesk(gs, gn, fq, c?.url.searchParams.get("new") ?? null) : ""}${tab !== "price" ? "" : h`<h2>세트 가격</h2><form method="post" action="${at("/admin/price")}" class="box">${ks.map((k) => h`<h3>${k.name}</h3><div class="row"><label>기업 판매가<input name="price_${k.key}" inputmode="numeric" value="${k.price}"></label><label>농가 단가<input name="pay_${k.key}" inputmode="numeric" value="${k.pay}"></label></div>`)}<p class="sub small">변경한 가격은 이후 신청부터 적용돼요. 이미 접수된 신청은 신청 당시 가격이 유지돼요.</p><button class="btn mini">저장</button></form>${callForm(await callNow())}${mailForm(await mailNow())}${passForm("/admin/pass")}<form method="post" action="${at("/logout")}"><button class="btn line mini">로그아웃</button></form>`}` });
}
const spareYears = () => { const y = +kst().slice(0, 4); return [y, y + 1, y - 1]; };
// 계약한 농가가 흉작이면 회사 동의를 받아 다른 농가를 다시 찾는다. 전 농가의 계좌와 채밀 기록은 지우고, 회사의 신청 내용과 증권은 그대로 둔다
async function swapFarm(f: FormData, r: Row) {
  if (!["match", "sign"].includes(r.state)) stop("품질 검사 전까지만 양봉장을 교체할 수 있어요."); if (!f.get("yes") || !f.get("back")) stop("두 가지를 모두 확인해야 교체할 수 있어요.");
  const imgs = await sql.begin(async (t) => {
    const tx = t as unknown as typeof sql, [x] = await tx`update honey.reqs set state = 'seek', farm_id = null, want = '', other = 1, moved = ${kst()}, more = ${JSON.stringify({ hope: r.more.hope ?? "", swap: kst() })}::text::jsonb where id = ${r.id} and state = ${r.state} and farm_id = ${r.farm_id} returning id`;
    if (!x) stop("진행 상태가 변경됐어요. 다시 확인해 주세요.");
    await tx`insert into honey.offers values (${r.id}, ${r.farm_id}, 'no', ${kst()}) on conflict (req_id, farm_id) do update set state = 'no'`; // 같은 농가에 다시 묻지 않는다
    return tx`delete from honey.logs where req_id = ${r.id} returning img`;
  });
  for (const g of imgs) if (g.img) await drop(g.img);
  await seek(r.id); return go("/admin/reqs");
}
async function adminReq(c: C, rid: string) {
  const f = c.form!, from = clean(f.get("from")), [r] = await sql`select r.*, (select coalesce(sum(l.kg), 0)::int from honey.logs l where l.req_id = r.id) kg from honey.reqs r where id = ${rid}`;
  if (!r || r.state !== from) stop("진행 상태가 변경됐어요. 다시 확인해 주세요.");
  if (f.get("cancel")) { if (["done", "cancel"].includes(from)) stop("취소할 수 없어요."); await sql`update honey.reqs set state = 'cancel', moved = ${kst()}, more = more - 'acct' where id = ${rid} and state = ${from}`; await seekAll(); return go("/admin"); }
  if (f.get("swap")) return swapFarm(f, r);
  if (from === "seek" || stepOf(from) < 0 || from === "done") stop("넘길 수 없는 단계예요.");
  // 공개 화면에 "선금보증보험 가입 완료"를 걸어 둔 동안에는, 그 회사의 증권 없이 계약금을 받을 수 없다
  if (from === "match" && alive((await safeNow()).bond, kst()) && !(await sql`select 1 from honey.bonds where req_id = ${rid}`).length) stop("이 회사의 선금보증 증권을 먼저 올려 주세요. 증권이 나간 뒤에 계약금을 받아요.");
  const m = r.more;
  if (from === "match") { if (!m.ready) stop("농가가 계약 준비를 마쳐야 넘길 수 있어요."); if (!m.again) stop("양봉장 2차 확인을 마쳐야 넘길 수 있어요."); if (!m.coOk) stop("회사가 양봉장을 확인해야 넘길 수 있어요."); }
  if (from === "sign" && r.kg * 1000 < r.count * r.grams) stop("농가가 계약한 양만큼 채밀 날짜와 장소를 등록해야 넘길 수 있어요.");
  if (from === "harvest" && !m.sample) stop("농가가 검사할 꿀을 보내야 넘길 수 있어요.");
  if (from === "pack" && !(m.go && m.ship)) stop("농가가 꿀을 보내야 넘길 수 있어요.");
  const no = from === "harvest" ? text(f, "testno", "검사 기관과 성적서 번호를", 60, 2) : r.testno, to = FLOW[stepOf(from) + 1][0];
  if (from === "harvest") await put(rid, { testimg: await image(f, "photo", 1, "성적서 사진을 올려 주세요.") });
  await sql`update honey.reqs set state = ${to}, testno = ${no}, moved = ${kst()} where id = ${rid} and state = ${from}`; if (to === "seek") await seek(rid); return go("/admin");
}
async function adminFarm(c: C, fid: string) {
  const f = c.form!, what = clean(f.get("do")), [a] = await sql`select * from honey.farms where id = ${fid} and owner <> ''`; if (!a) stop("없는 농가예요.");
  if (what === "ok") { if (a.state !== "wait") stop("확인을 기다리는 농가가 아니에요."); if (!f.get("c1") || !f.get("c2") || !f.get("c3")) stop("세 가지를 모두 확인해야 승인돼요."); const k = await callNow(); if (k.taken >= k.seats && a.until < kst()) stop(`올해 ${k.seats}곳 정원이 모두 찼어요. 추가로 승인하려면 설정에서 모집 정원을 늘려 주세요.`); const office = text(f, "office", "물어본 관청을", 40, 3); await sql`update honey.farms set state = 'on', doc = '', note = '', checked = ${kst()}, until = ${kst(365)}, proof = ${JSON.stringify({ office })}::text::jsonb where id = ${fid}`; if (a.page.lead) await sql`update honey.leads set state = 'join' where id = ${a.page.lead}`; await drop(a.doc); await seekAll(); }
  else if (what === "back") { if (a.state !== "wait") stop("확인을 기다리는 농가가 아니에요."); await sql`update honey.farms set state = 'back', doc = '', note = ${text(f, "note", "사유를", 100)} where id = ${fid}`; await drop(a.doc); }
  else if (what === "off") { await sql`update honey.farms set state = 'off', doc = '', note = ${text(f, "note", "사유를", 100)} where id = ${fid}`; await drop(a.doc); const l = await sql`update honey.offers set state = 'no' where farm_id = ${fid} and state = 'ask' returning req_id`; for (const o of l) await seek(o.req_id); }
  else if (what === "draft") { if (a.state !== "off") stop("숨긴 농가가 아니에요."); await sql`update honey.farms set state = 'draft', note = '' where id = ${fid}`; }
  else if (what === "spare") { if (!onNow(a)) stop("승인된 양봉장만 예비 물량을 열 수 있어요."); if (!f.get("yes")) stop("추가 납품에 동의하는지 농가에 먼저 확인해 주세요."); const y = Number(f.get("year")); if (!spareYears().includes(y)) stop("어느 해 꿀인지 선택해 주세요."); await sql`update honey.farms set proof = proof || ${JSON.stringify({ spare: [...new Set([...(a.proof.spare ?? []), y])].sort() })}::text::jsonb where id = ${fid}`; await seekAll(); }
  else if (what === "unspare") await sql`update honey.farms set proof = proof - 'spare' where id = ${fid}`;
  else if (what === "tale") { if (!f.get("yes")) stop("공개해도 되는지 농가에 먼저 확인해 주세요."); await sql`update honey.farms set intro = ${clean(f.get("intro")).slice(0, 300)}, page = page || ${JSON.stringify(taleOf(f))}::text::jsonb where id = ${fid}`; }
  else if (what === "pass") { const p = String(f.get("pass") ?? ""); if (p.length < 8) stop("비밀번호는 8자 이상으로 입력해 주세요."); await sql`update honey.farms set pass = ${mkpass(p)} where id = ${fid}`; await sql`delete from honey.sessions where who = ${fid}`; }
  return go("/admin");
}
async function adminSafe(c: C, e?: string) {
  const s = await safeNow();
  return page({ title: "안심 보장 관리", who: "admin", status: e ? 400 : 200, body: h`<div class="stack"><h1>관리자</h1>${tabs("safe")}<h2>안심 보장 관리</h2><p>증권을 올리면 <a href="${at("/safe")}">공개 화면</a>이 "가입 완료"로 바뀌어요. 끝나는 날이 지나면 자동으로 "가입 준비 중"으로 돌아가요.</p></div>${err(e)}${HOOKS.map((k) => { const x = s[k.key]; return h`<section class="box"><span class="tag ${alive(x, kst()) ? "" : "w"}">${alive(x, kst()) ? `공개 중 (${x.until}까지)` : x ? "기간이 아니라 안 보임" : "아직 없음"}</span><h2>${k.name}</h2>${k.key === "bond" ? h`<p class="sub small">계약마다 새로 나오는 증권이에요. 여기에는 회사 이름을 가린 견본 하나를 올리고, 각 회사의 증권은 관리자 화면의 그 회사 칸에 올려요.</p>` : ""}<form method="post" enctype="multipart/form-data" action="${at("/admin/safe")}" class="stack" style="gap:16px"><input type="hidden" name="key" value="${k.key}"><label>기관<input name="org" required maxlength="40" value="${x?.org}" placeholder="예: SGI서울보증"></label><label>증권번호<small>모두에게 보여요. 뒷자리는 *로 가려 주세요.</small><input name="no" required maxlength="40" value="${x?.no}"></label><label>보장 금액<input name="amount" inputmode="numeric" required value="${x?.amount}"></label><div class="row"><label>시작<input type="date" name="from" required value="${x?.from}"></label><label>끝<input type="date" name="until" required value="${x?.until}"></label></div><label>증권 사진<small>PDF라면 화면을 캡처해 올려 주세요.</small><input type="file" name="photo" accept="image/*" required></label><label class="tick"><input type="checkbox" name="masked" value="1" required><span>주민등록번호, 개인 주소, 다른 회사 이름을 가렸어요</span></label><button class="btn">올리고 공개하기</button></form>${x ? h`<form method="post" action="${at("/admin/safe")}" data-ask="공개 화면에서 내릴까요?"><input type="hidden" name="key" value="${k.key}"><input type="hidden" name="off" value="1"><button class="btn red mini">내리기</button></form>` : ""}</section>`; })}` });
}
const dateOf = (f: FormData, k: string, what: string) => { const v = clean(f.get(k)); if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) stop(`${what} 확인해 주세요.`); return v; };
async function adminSafePost(c: C) {
  const f = c.form!, k = HOOKS.find((x) => x.key === f.get("key"))?.key ?? stop("어떤 증권인지 알 수 없어요."), key = `safe_${k}`, old = (await safeNow())[k as "bond" | "pl"];
  if (f.get("off")) { await sql`delete from honey.settings where k = ${key}`; await drop(old?.img ?? ""); return go("/admin/safe"); }
  const org = text(f, "org", "기관을", 40, 2), no = text(f, "no", "증권번호를", 40, 3), amount = int(f, "amount", "보장 금액을", 10000, 100000000000), from = dateOf(f, "from", "시작하는 날을"), until = dateOf(f, "until", "끝나는 날을");
  if (until < from || until < kst()) stop("끝나는 날이 이미 지났거나 시작보다 빨라요."); if (!f.get("masked")) stop("개인정보와 다른 회사 이름을 가렸는지 확인해 주세요.");
  const v: Cert = { org, no, amount, from, until, img: await image(f, "photo", 0, "증권 사진을 올려 주세요.") };
  await sql`insert into honey.settings values (${key}, ${JSON.stringify(v)}) on conflict (k) do update set v = excluded.v`; await drop(old?.img ?? ""); return go("/admin/safe");
}
async function adminBond(c: C, rid: string) {
  const f = c.form!, [r] = await sql`select r.id, b.img from honey.reqs r left join honey.bonds b on b.req_id = r.id where r.id = ${rid} and r.state = any(${LIVE})`; if (!r) stop("양봉장이 확정된 뒤에 올릴 수 있어요.");
  const org = text(f, "org", "기관을", 40, 2), no = text(f, "no", "증권번호를", 40, 3), amount = int(f, "amount", "보증 금액을", 10000, 1000000000), until = dateOf(f, "until", "끝나는 날을"), key = await image(f, "photo", 1, "증권 사진을 올려 주세요.");
  await sql`insert into honey.bonds values (${rid}, ${org}, ${no}, ${amount}, ${until}, ${key}, ${kst()}) on conflict (req_id) do update set org = excluded.org, no = excluded.no, amount = excluded.amount, until = excluded.until, img = excluded.img`; await drop(r.img ?? ""); return go("/admin");
}
async function adminPrice(c: C) {
  const o: Record<string, { price: number; pay: number }> = {};
  for (const k of KITS) { const price = int(c.form!, `price_${k.key}`, "기업 판매가를", 1000, 1000000), pay = int(c.form!, `pay_${k.key}`, "농가 단가를", 1000, 1000000); if (pay >= price) stop("농가 단가는 기업 판매가보다 낮아야 해요."); if ((pay / k.grams) * 1000 <= COOP_TOP) stop(`농가 단가가 조합 수매가보다 낮아요. ${k.name}은 ${won(Math.floor((COOP_TOP * k.grams) / 1000) + 1)} 이상이어야 해요.`); o[k.key] = { price, pay }; }
  await sql`insert into honey.settings values ('kits', ${JSON.stringify(o)}) on conflict (k) do update set v = excluded.v`; return go("/admin");
}
async function setPost(c: C) {
  await limit(`set|${c.ip}`, 10); const key = clean(c.form!.get("key"));
  if (sha(key) !== SET_LINK || (await linkUsed())) return none(); let p = ""; try { p = passOf(c.form!); } catch (e) { if (e instanceof Stop) return setPage(key, e.message); throw e; }
  await sql.begin(async (tx) => { for (const [k, v] of [["admin", mkpass(p)], ["link", SET_LINK]]) await tx`insert into honey.settings values (${k}, ${v}) on conflict (k) do update set v = excluded.v`; await tx`delete from honey.sessions where who = 'admin'`; });
  return go("/admin/price?pw=1", await login("admin", 30));
}
async function adminIn(c: C) { await limit(`admin|${c.ip}`, 10, 1800); const v = await adminPass(); if (!v || !passOk(String(c.form!.get("pass") ?? "").slice(0, 200), v)) stop("비밀번호가 달라요."); return go("/admin", await login("admin", 30)); }

/* ---------- 길잡이 ---------- */
const none = () => page({ title: "페이지를 찾을 수 없음", status: 404, body: h`<h1>페이지를 찾을 수 없어요</h1><a class="btn line" href="${at("") || "/"}">처음으로</a>` });
async function img(c: C, key: string) {
  const [r] = /^[0-9a-f]{32}\.jpg$/.test(key) ? await sql`select secret, data from honey.images where key = ${key}` : []; if (!r || (r.secret && c.who !== "admin")) return none();
  return new Response(new Uint8Array(r.data), { headers: { "content-type": "image/jpeg", "x-content-type-options": "nosniff", "cache-control": r.secret ? "private, no-store" : "public, max-age=31536000, immutable" } });
}
const ORIGINS = ["https://sangjocheck.co.kr", "https://www.sangjocheck.co.kr", "https://nugahae.vercel.app", ...(process.env.VERCEL ? [] : ["http://localhost:3000"])];

async function route(req: Request): Promise<Response> {
  const url = new URL(req.url), p = url.pathname.replace(/^.*?\/honey(?=\/|$)/, "").replace(/\/$/, ""), s = p.split("/").slice(1), post = req.method === "POST";
  await prepared();
  const token = /(?:^|; )hnyg=([0-9a-f]{48})/.exec(req.headers.get("cookie") ?? "")?.[1] ?? "", who = token ? ((await sql`select who from honey.sessions where token = ${sha(token)} and until > ${Date.now()}`)[0]?.who ?? "") : "";
  const c: C = { url, ip: clientIp(req.headers), who, token, farm: who && who !== "admin" && !who.startsWith("b:") ? (await sql`select * from honey.farms where id = ${who}`)[0] : undefined, buyer: who.startsWith("b:") ? (await sql`select * from honey.buyers where id = ${who.slice(2)}`)[0] : undefined };
  if (post) {
    if (!ORIGINS.includes(req.headers.get("origin") ?? "")) return none();
    if (+(req.headers.get("content-length") ?? 0) > 45e5) return page({ title: "사진이 커요", status: 413, body: h`<h1>사진이 너무 커요</h1><p>다른 사진을 선택해 주세요.</p>` });
    try { c.form = await req.formData(); } catch { return none(); }
    const again = (f: (m: string) => Response | Promise<Response>, g: () => Promise<Response>) => g().catch((e) => { if (e instanceof Stop) return f(e.message); throw e; });
    const oops = (m: string) => page({ title: "확인해 주세요", status: 400, body: h`<h1>확인해 주세요</h1>${err(m)}` });
    if (p === "/start") return again((m) => start(c, m), () => startPost(c));
    if (s[0] === "r" && s[2]) return again(async (m) => status(c, s[1], m), () => rPost(c, s[1], s[2]));
    if (s[0] === "s" && s[1]) return again((m) => shop(c, s[1], m), () => shopPost(c, s[1]));
    if (s[0] === "o" && s[1]) return again((m) => orderPage(s[1], m), async () => { const o = await orderBy(s[1]); if (o) await dropOrder(o.id); return go(`/o/${s[1]}`); });
    if (s[0] === "company") return c.buyer ? again((m) => company(c, m), () => companyPost(c, s[1])) : go("/login");
    if (p === "/join") return again((m) => join(c, m), () => joinPost(c));
    if (s[0] === "lead" && s[1]) return again((m) => leadPage(c, s[1], m), () => leadPost(c, s[1]));
    if (p === "/login") return again((m) => loginPage(c, m), () => loginPost(c));
    if (p === "/logout") { await sql`delete from honey.sessions where token = ${sha(token)}`; return go("/", `${COOKIE}=; ${TAIL}; Max-Age=0`); }
    if (p === "/admin/set") return again(oops, () => setPost(c));
    if (s[0] === "me") {
      if (!c.farm) return go("/login?as=farm"); const mine = (m: string) => me(c, m);
      if (p === "/me/check") return again((m) => check(c, m), () => checkPost(c));
      if (p === "/me/edit") return again(mine, () => editPost(c));
      if (p === "/me/leave") return again(mine, () => leavePost(c));
      if (s[1] === "offer") return again(mine, () => offerPost(c, s[2]));
      if (s[1] === "log") return again(mine, () => logPost(c, s[2]));
      if (["goods", "good", "send"].includes(s[1])) return again(mine, () => goodsPost(c, s[1], s[2] ?? ""));
      if (p === "/me/pass") return again(mine, () => newPass(c, c.farm!.pass, (v) => sql`update honey.farms set pass = ${v} where id = ${c.farm!.id}`, "/me"));
      if (s[2]) return again(mine, () => stepPost(c, s[1], s[2]));
    }
    if (s[0] === "admin") {
      if (who !== "admin") return go("/admin");
      if (s[1] === "do") return again((m) => admin(m), () => adminDo(c, s[2]));
      if (s[1] === "req") return again((m) => admin(m), () => adminReq(c, s[2]));
      if (s[1] === "farm") return again((m) => admin(m), () => adminFarm(c, s[2]));
      if (s[1] === "lead") return again((m) => admin(m, "farms"), () => adminLead(c, s[2] ?? ""));
      if (s[1] === "safe") return again((m) => adminSafe(c, m), () => adminSafePost(c));
      if (s[1] === "bond") return again((m) => admin(m), () => adminBond(c, s[2]));
      if (s[1] === "price") return again((m) => admin(m, "price"), () => adminPrice(c));
      if (s[1] === "call") return again((m) => admin(m, "price"), () => adminCall(c));
      if (s[1] === "mail") return again((m) => admin(m, "price"), () => adminMail(c));
      if (s[1] === "bank") return again((m) => admin(m, "shop"), () => adminBank(c));
      if (s[1] === "order") return again((m) => admin(m, "shop"), () => adminOrder(c, s[2]));
      if (s[1] === "pass") return again((m) => admin(m, "price"), async () => newPass(c, (await adminPass()) ?? ":", (v) => sql`update honey.settings set v = ${v} where k = 'admin'`, "/admin/price"));
    }
    return none();
  }
  if (p === "") return home(c);
  if (p === "/start") return start(c);
  if (p === "/farms") return farms(c);
  if (s[0] === "lead" && s[1]) return leadPage(c, s[1]);
  if (p === "/safe") return safePage(c); if (p === "/notice") return notice(c);
  if (p === "/me/cert") return !c.farm ? go("/login?as=farm") : onNow(c.farm) ? farmCert(c.farm) : go("/me");
  if (s[0] === "s" && s[1] && !s[2]) return shop(c, s[1]);
  if (s[0] === "o" && s[1]) return orderPage(s[1]);
  if (p === "/admin/safe") return who === "admin" ? adminSafe(c) : go("/login?as=admin");
  if (s[0] === "farm" && s[1]) return farmPage(c, s[1]);
  if (s[0] === "r" && s[2] === "paper") return paper(s[1]);
  if (s[0] === "r" && s[2] === "bond") { const q = await byToken(s[1]), [b] = q ? await sql`select img from honey.bonds where req_id = ${q.id}` : []; return b ? img({ ...c, who: "admin" }, b.img) : none(); }
  if (s[0] === "r" && s[2] === "test") { const q = await byToken(s[1]); return q?.more.testimg ? img({ ...c, who: "admin" }, q.more.testimg) : none(); }
  if (s[0] === "r" && s[1] && !s[2]) return status(c, s[1]);
  if (p === "/company") return c.buyer ? company(c) : go("/login");
  if (p === "/join") return c.farm ? go("/me") : join(c);
  if (p === "/login") return c.farm ? go("/me") : c.buyer ? go("/company") : who === "admin" ? go("/admin") : loginPage(c);
  if (p === "/me" || p === "/me/check") return !c.farm ? go("/login?as=farm") : p === "/me" ? me(c) : c.farm.state === "wait" ? go("/me") : check(c);
  if (p === "/admin/set") { const k = url.searchParams.get("key") ?? ""; return sha(k) === SET_LINK && !(await linkUsed()) ? setPage(k) : none(); }
  if (s[0] === "admin" && (!s[1] || ["reqs", "farms", "price", "shop"].includes(s[1]))) return who === "admin" ? admin(undefined, s[1] ?? "", c) : go("/login?as=admin");
  if (s[0] === "img" && s[1]) return img(c, s[1]);
  if (p === "/terms") return terms(PAYS.map((x) => `${x.when} ${x.name} ${x.pct}%`).join(", ")); if (p === "/privacy") return privacy();
  return none();
}
async function followUp(path: string) {
  const s = path.split("/").filter(Boolean), i = s.indexOf("honey"), [a, b, d] = s.slice(i + 1); try { if (a === "r" && b) await nudge({ token: b }); else if (a === "me" && d) await nudge({ id: d }); else if (a === "admin" && d) await nudge({ id: d }, true); } catch (e) { console.error("honey nudge", e instanceof Error ? e.message : ""); }
}
export async function handle(req: Request) {
  try { const x = await route(req); if (req.method === "POST" && x.status === 303) await followUp(new URL(req.url).pathname); return x; } catch (e) { console.error("honey", e); return page({ title: "잠시 문제가 생겼어요", status: 500, body: h`<h1>잠시 문제가 생겼어요</h1><p>잠시 후 다시 시도해 주세요.</p>` }); }
}
// 날마다 도는 정리: 지난 로그인, 짝이 안 된 채 1년 지난 신청, 취소된 지 6개월 지난 신청
export async function cleanup() {
  await prepared();
  await sql`delete from honey.sessions where until < ${Date.now()}`;
  for (const o of await sql`select id from honey.orders where state = 'new' and created < ${kst(-6)}`) await dropOrder(o.id);
  await sql`delete from honey.orders where (state = 'cancel' and moved < ${kst(-183)}) or created < ${kst(-1827)}`;
  await sql`delete from honey.images where key in (select b.img from honey.bonds b join honey.reqs r on r.id = b.req_id where r.state = 'cancel' and r.moved < ${kst(-183)})`;
  await sql`delete from honey.images where key in (select more->>'testimg' from honey.reqs where state = 'cancel' and moved < ${kst(-183)})`;
  await sql`delete from honey.images where key in (select l.img from honey.logs l join honey.reqs r on r.id = l.req_id where (r.state = 'cancel' and r.moved < ${kst(-183)}))`;
  await sql`delete from honey.reqs where (state = 'cancel' and moved < ${kst(-183)}) or (state in ('new','seek') and created < ${kst(-365)})`;
}
