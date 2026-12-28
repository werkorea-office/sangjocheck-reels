import "server-only";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { sql } from "@/lib/server/db";
import { allow, clientIp } from "@/lib/server/rateLimit";
import { HUES, NAME, PREFIX, Raw, blank, h, lines, page, shot, won } from "./view";
import { privacy, terms } from "./docs";
import { HOOKS, alive, brief, safeBody, type Cert, type Safe } from "./safe";

// 한 회사, 한 양봉장: 회사 한 곳의 선물과 자격이 확인된 양봉농가 한 곳을 잇는다. 표는 모두 honey 스키마 안에만 만든다.
// 지켜야 할 두 가지
//  1) 농가는 관리자가 양봉농가 등록증을 확인해야만(state = 'on', until 안 지남) 회사에 보이고 일감을 받는다.
//  2) 회사가 보는 화면에는 농가가 받는 값(pay), 벌통 수, 계약 수, 우리 몫을 절대 내보내지 않는다. 회사 화면은 forCompany()와 forPublic()이 고른 칸만 쓴다.

// 관리자 비밀번호를 정하는 한 번짜리 링크의 지문(링크 자체는 여기 적지 않는다). 잊으면 새 링크를 만들어 이 값을 바꾼다
const SET_LINK = process.env.HONEY_SET_LINK ?? "186665f3f5467e7250095c14d2a2d7df27842ec4cd378a4edf38362b1e6d91e3";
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
`;
let ready: Promise<void> | undefined;
const prepared = () => (ready ??= (async () => {
  const [t] = await sql`select to_regclass('honey.bonds') is not null as ok`;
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
// 회사가 내는 돈 세 번. 비율은 여기 한 곳에서만 정한다(화면, 진행 상황, 관리자, 약관이 모두 따라온다)
const PAYS = [
  { name: "계약금", pct: 30, when: "계약할 때", doc: "계약 체결 시", wit: "봄을 찜하는 값", why: "이때부터 양봉장이 우리 회사 꿀을 따로 챙깁니다." },
  { name: "중도금", pct: 40, when: "꿀이 검사에 통과한 뒤", doc: "품질 검사 합격 후", wit: "꿀의 합격 축하금", why: "시험은 꿀이 봅니다. 떨어지면 청구하지 않습니다." },
  { name: "잔금", pct: 30, when: "포장을 마치고 보내기 전", doc: "출고 전", wit: "꿀단지 출발 신호", why: "입금이 확인되면 회사로 출발합니다." },
];
const parts = (total: number) => { const a = PAYS.slice(0, -1).map((p) => Math.round((total * p.pct) / 100)); return [...a, total - a.reduce((x, y) => x + y, 0)]; };
const MIN = 100, MAX = 1000, HARVEST_LOW = 3.2; // 흉년(통당 5.4kg)에도 납품할 수 있게 통당 3.2kg까지만 맡긴다
const FARM_KG = 300, FARM_DEALS = 2;
async function kits(): Promise<Kit[]> { const [r] = await sql`select v from honey.settings where k = 'kits'`; const s = r ? JSON.parse(r.v) : {}; return KITS.map((k) => ({ ...k, ...(s[k.key] ?? {}) })); }
const HOLIDAYS = [["2027-02-07", "2027년 설"], ["2027-09-15", "2027년 추석"], ["2028-01-27", "2028년 설"], ["2028-10-03", "2028년 추석"], ["2029-02-13", "2029년 설"], ["2029-09-22", "2029년 추석"]];
const dues = () => HOLIDAYS.filter(([d]) => d >= kst(60)).slice(0, 2);
const seasonOf = (due: string) => (+due.slice(5, 7) >= 8 ? +due.slice(0, 4) : +due.slice(0, 4) - 1); // 8월 뒤에 받으면 그해 꿀, 그 전이면 지난해 꿀
const FLOW: [string, string, string][] = [["new", "신청 확인", "담당자가 전화로 신청 내용을 확인합니다."], ["seek", "양봉장 찾기", "자격이 확인된 양봉장에 뜻을 묻고 있습니다."], ["match", "짝이 정해짐", `계약서와 계약금 ${PAYS[0].pct}%를 안내해 드립니다.`], ["sign", "계약 완료", "꿀 뜨는 날을 기다립니다."], ["harvest", "채밀 완료", "날짜와 장소를 기록했습니다."], ["test", "검사 통과", `꿀이 합격했습니다. 중도금 ${PAYS[1].pct}%를 안내해 드립니다.`], ["pack", "담고 포장", `회사 이름 띠지를 두르고 있습니다. 잔금 ${PAYS[2].pct}%가 확인되면 출발합니다.`], ["done", "납품 완료", "기여 확인서를 받으실 수 있습니다."]];
const stepOf = (s: string) => FLOW.findIndex(([k]) => k === s);
const LIVE = ["match", "sign", "harvest", "test", "pack", "done"];
const capKg = (f: Row) => Math.min(FARM_KG, Math.floor(f.hives * HARVEST_LOW));
const onNow = (f: Row) => f.state === "on" && f.until >= kst();

async function fits(q: typeof sql, f: Row, r: Row) {
  const [u] = await q`select count(*)::int n, coalesce(sum(count * grams), 0)::int g from honey.reqs where farm_id = ${f.id} and season = ${r.season} and state = any(${LIVE})`;
  return onNow(f) && u.n < FARM_DEALS && u.g + r.count * r.grams <= capKg(f) * 1000;
}
// 확인된 신청에 농가를 하나씩 묻는다. 고른 농가가 먼저, 그다음은 맡은 일이 적은 농가부터
async function seek(rid: string) {
  await sql.begin(async (t) => {
    const tx = t as unknown as typeof sql;
    const [r] = await tx`select * from honey.reqs where id = ${rid} and state = 'seek' for update`;
    if (!r || (await tx`select 1 from honey.offers where req_id = ${rid} and state = 'ask'`).length) return;
    const fs = await tx`select f.*, (select count(*)::int from honey.reqs x where x.farm_id = f.id and x.season = ${r.season} and x.state = any(${LIVE})) n from honey.farms f where f.state = 'on' and f.until >= ${kst()} and f.id not like 'sample%'
      and not exists (select 1 from honey.offers o where o.req_id = ${rid} and o.farm_id = f.id) order by (f.id = ${r.want}) desc, n, f.created`;
    for (const f of fs) {
      if (r.want && f.id !== r.want && !r.other) continue;
      if (await fits(tx, f, r)) { await tx`insert into honey.offers values (${rid}, ${f.id}, 'ask', ${kst()}) on conflict do nothing`; return; }
    }
  });
}
async function seekAll() { for (const r of await sql`select id from honey.reqs where state = 'seek' order by created, id limit 50`) await seek(r.id); }

/* ---------- 회사와 손님에게 내보내도 되는 칸만 고른다 ---------- */
const forPublic = (f: Row) => ({ id: f.id as string, name: f.name as string, place: f.place as string, intro: f.intro as string, flowers: f.flowers as string, photo: f.photo as string, moves: !!f.moves, checked: f.checked as string, sample: String(f.id).startsWith("sample") });
type Farm = ReturnType<typeof forPublic>;
const forCompany = (r: Row) => ({ token: r.token as string, company: r.company as string, person: r.person as string, dueName: r.due_name as string, due: r.due as string, kit: r.kit as string, count: r.count as number, grams: r.grams as number, price: r.price as number, band: r.band as string, state: r.state as string, testno: r.testno as string, moved: r.moved as string, want: r.want as string });

const SAMPLES: Row[] = [
  { id: "sample1", name: "견본 양봉장 가", place: "충북", intro: "한자리에서 봄을 기다립니다. 아까시가 피는 열흘을 위해 한 해를 준비합니다.", flowers: "아까시, 야생화", photo: "", moves: 0, checked: "" },
  { id: "sample2", name: "견본 양봉장 나", place: "전북", intro: "꽃을 따라 남쪽에서 북쪽으로 올라갑니다. 뜬 곳마다 날짜와 장소를 적습니다.", flowers: "아까시, 때죽, 밤", photo: "", moves: 1, checked: "" },
];
async function openFarms(): Promise<Farm[]> {
  const l = await sql`select * from honey.farms where state = 'on' and until >= ${kst()} order by checked desc, created desc limit 200`;
  return (l.length ? [...l] : SAMPLES).map(forPublic);
}
const photo = (f: Farm) => h`<div class="ph">${f.photo ? h`<img src="${at(`/img/${f.photo}`)}" alt="${f.name} 사진" loading="lazy">` : f.sample ? shot(f.moves ? "farm-move" : "farm-stay", f.moves ? "벌통을 실은 작은 트럭이 밤꽃 핀 산길 옆에 서 있는 모습" : "아까시 꽃이 핀 산자락에 벌통이 두 줄로 놓인 모습", 1000, 750) : blank}</div>`;
const moveText = (m: boolean) => (m ? "꽃을 따라 옮겨 다니는 양봉장" : "한자리에서 뜨는 양봉장");
const card = (f: Farm) => h`<a class="card" href="${at(`/farm/${f.id}`)}">${photo(f)}<b>${f.name}</b><span class="sub small">${f.place} · ${f.flowers || "꽃 정보 준비 중"}</span><br>${f.sample ? h`<span class="tag w">화면 견본</span>` : h`<span class="tag">자격 확인 완료</span>`}</a>`;

/* ---------- 입력 ---------- */
const clean = (s: unknown) => (typeof s === "string" ? s.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, "").trim() : "");
const text = (f: FormData, k: string, what: string, max: number, min = 1) => { const v = clean(f.get(k)); if (v.length < min) stop(`${what} 적어 주세요.`); if (v.length > max) stop(`${what} ${max}자 안으로 적어 주세요.`); return v; };
const phoneOf = (f: FormData) => { const v = clean(f.get("phone")).replace(/\D/g, ""); if (!/^0\d{8,10}$/.test(v)) stop("전화번호를 다시 확인해 주세요."); return v; };
const int = (f: FormData, k: string, what: string, lo: number, hi: number) => { const n = Number(clean(f.get(k)).replace(/,/g, "")); if (!Number.isInteger(n) || n < lo || n > hi) stop(`${what} ${lo.toLocaleString("ko-KR")}에서 ${hi.toLocaleString("ko-KR")} 사이로 적어 주세요.`); return n; };
const agree = (f: FormData) => { if (!f.get("agree")) stop("개인정보 이용에 동의해 주세요."); };
async function image(f: FormData, k: string, secret: number, must: string) {
  const v = f.get(k);
  if (!(v instanceof File) || !v.size) { if (must) stop(must); return ""; }
  if (v.size > 4e6) stop("사진이 너무 큽니다. 다른 사진을 골라 주세요.");
  const b = Buffer.from(await v.arrayBuffer());
  if (!(b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) stop("사진 파일만 올릴 수 있습니다.");
  const key = `${id(16)}.jpg`; await sql`insert into honey.images values (${key}, ${secret}, ${b})`; return key;
}
const drop = async (key: string) => { if (key) await sql`delete from honey.images where key = ${key}`; };
async function limit(k: string, max: number, sec = 3600) { if (!(await allow([{ key: `honey:${sha(k).slice(0, 24)}`, windowSeconds: sec, max }]))) stop("너무 많이 시도했습니다. 잠시 뒤에 다시 해 주세요."); }

/* ---------- 로그인 ---------- */
const COOKIE = "hnyg", TAIL = `Path=${PREFIX}; HttpOnly; Secure; SameSite=Lax`;
async function login(who: string, days: number) { const t = id(24); await sql`insert into honey.sessions values (${sha(t)}, ${who}, ${Date.now() + days * 864e5})`; return `${COOKIE}=${t}; ${TAIL}; Max-Age=${days * 86400}`; }
type C = { url: URL; ip: string; who: string; token: string; farm?: Row; form?: FormData };
const consent = (what: string) => h`<label class="tick"><input type="checkbox" name="agree" value="1" required><span>${what} <a href="${at("/privacy")}">개인정보 안내</a>를 읽었고 동의합니다.</span></label>`;
const err = (m?: string) => (m ? h`<p class="err" role="alert">${m}</p>` : "");
const val = (c: C, k: string, d: unknown = "") => { const v = c.form?.get(k); return typeof v === "string" ? v : d; };

/* ---------- 손님 화면 ---------- */
const SEASON = [["1~4월", "양봉장을 정하고 계약합니다"], ["5~6월", "꿀을 뜨고 날짜와 장소를 알립니다"], ["7~8월", "검사에 통과한 꿀만 담습니다"], ["9월", "추석 전에 회사로 보냅니다"]];
const FACT = h`<p class="small">과일과 씨앗을 얻는 세계 작물의 약 75%가 벌 같은 꽃가루 매개자의 도움을 받습니다. <span class="nw">(유엔식량농업기구)</span></p>`;
async function home(c: C) {
  const l = (await openFarms()).slice(0, 3);
  return page({ title: NAME, home: true, wide: true, who: c.farm ? "farm" : "", top: h`<section class="hero main"><div><div class="txt stack"><h1>꿀벌이 사라져도 인류는 삽니다.<br>다만, 과일이 귀해집니다.</h1><p>올해 선물은 우리 회사의 양봉장에서.</p></div>${shot("hero-full", "아까시 꽃 아래 나무 탁자에 놓인 꿀 네 병. 연한 노랑부터 짙은 밤색까지 색이 다르다", 1080, 1440)}</div></section>`, body: h`
<nav class="two" aria-label="시작하기"><a href="${at("/start")}"><b>회사예요</b><span>선물할 꿀을 양봉장에 예약합니다</span></a><a href="${at("/join")}"><b>양봉농가예요</b><span>꿀을 뜨기 전에 팔 곳을 정합니다</span></a></nav>
<section class="stack"><h2>회사 한 곳과 양봉장 한 곳이<br>한 해를 약속합니다</h2><p>명절마다 비슷한 선물 대신, 봄에 양봉장을 정하고 그해 뜬 꿀을 우리 회사 이름으로 받습니다. 어차피 쓸 선물 예산이 한 농가의 판로가 됩니다.</p></section>
<section style="margin-top:0!important"><ol class="season">${SEASON.map(([m, t], i) => h`<li style="--c:${HUES[i][2]}"><b>${m}</b><span>${t}</span></li>`)}</ol></section>
<section class="stack" style="gap:18px;margin-top:18px"><h2>자격이 확인된 양봉장만 들어옵니다</h2><div class="cards">${l.map(card)}</div><a class="btn line" href="${at("/farms")}">양봉장 모두 보기</a></section>`, end: h`<section class="end"><div><div class="stack" style="gap:20px"><h2>직원에게는 꿀을,<br>농가에는 내년을,<br>식탁에는 과일을.</h2>${FACT}<a class="btn gold" href="${at("/start")}">우리 회사 선물 계산해 보기</a></div>${shot("gift", "초록색 상자에 담긴 나무 뚜껑 꿀병과 하얀 아까시 꽃", 864, 850, "AI로 만든 연출 사진. 실제 병과 상자는 다를 수 있습니다")}</div></section>` });
}
async function farms(c: C) { const l = await openFarms(); return page({ title: "양봉장 보기", wide: true, who: c.farm ? "farm" : "", body: h`<div class="stack"><h1>양봉장 보기</h1><p class="sub">양봉농가 등록증과 연락처를 확인한 곳만 보입니다.${l[0]?.sample ? " 지금은 화면 견본입니다. 첫 양봉장을 확인하고 있습니다." : ""}</p></div><div class="cards">${l.map(card)}</div>` }); }
async function farmPage(c: C, fid: string) {
  const f = (await openFarms()).find((x) => x.id === fid); if (!f) return none();
  return page({ title: f.name, who: c.farm ? "farm" : "", body: h`<div class="card">${photo(f)}</div><div class="stack">${f.sample ? h`<span class="tag w">화면 견본</span>` : h`<span class="tag">자격 확인 완료 · ${kday(f.checked)}</span>`}<h1>${f.name}</h1><p>${f.intro ? lines(f.intro) : "소개를 준비하고 있습니다."}</p></div><dl class="kv"><dt>지역</dt><dd>${f.place}</dd><dt>꿀 뜨는 방법</dt><dd>${moveText(f.moves)}</dd><dt>뜨는 꿀</dt><dd>${f.flowers || "준비 중"}</dd></dl>${f.sample ? h`<p class="sub">견본이라 고를 수 없습니다. 선물 신청은 먼저 하실 수 있습니다.</p><a class="btn" href="${at("/start")}">선물 신청하기</a>` : h`<a class="btn" href="${at(`/start?farm=${f.id}`)}">이 양봉장에 예약하기</a><p class="sub small">양봉장마다 한 해에 맡는 양이 정해져 있습니다. 다 찼을 때는 다른 양봉장을 소개해 드립니다.</p>`}` });
}
const WHY = h`<section class="stack"><h2>햄과 참치에게는 미안하지만</h2><p>선물 예산은 그대로 두고, 가는 곳만 바꿔 보세요. 한 번 쓰는 돈에 고마워할 곳이 넷이나 생깁니다.</p><ul class="why"><li style="--c:${HUES[0][2]}"><span>직원에게</span><b>“이거 우리 회사 양봉장 꿀이야.”</b>집에 가서 할 말이 생기는 선물입니다.</li><li style="--c:${HUES[1][2]}"><span>농가에</span><b>팔 걱정은 덜고, 벌 걱정만 합니다.</b>꿀을 뜨기 전에 팔 곳이 정해집니다.</li><li style="--c:${HUES[2][2]}"><span>자연에</span><b>벌통 곁에 사람이 남습니다.</b>양봉이 이어져야 꿀벌을 돌볼 사람도 있습니다.</li><li style="--c:${HUES[3][2]}"><span>인류에</span><b>거창한 건 아니고, 과일은 계속 먹자는 이야기입니다.</b>과일과 씨앗을 얻는 세계 작물의 약 75%가 꽃가루 매개자의 도움을 받습니다. <span class="nw">(유엔식량농업기구)</span></li></ul></section><a class="btn" href="#ask">우리 회사 선물 계산하기</a>`;
// 회사가 결재에 붙이는 구매 품의서. data-f 와 data-pct 칸은 위 계산기 값으로 채워지고, data-l 줄이 그대로 복사된다
const f_ = (k: string) => h`<span data-f="${k}">-</span>`;
const draftDoc = (bond: boolean) => h`<section class="memo" aria-labelledby="memoh"><div class="stack" style="gap:4px"><h2 id="memoh">결재 문서, 써 두었습니다</h2><p class="sub">위에서 고른 세트와 금액이 그대로 들어갑니다.</p></div>
<article class="draft"><h3 data-l>구매 품의서(안)</h3><p class="ttl" data-l><b>제목</b> ${f_("due")} 임직원 선물(국산 천연꿀) 구매의 건</p>
<h4 data-l>1. 목적</h4><p data-l>임직원 선물을 국산 천연꿀로 구매하여 복리후생을 도모하고, 국내 양봉농가의 안정적인 판로 확보에 기여하고자 함.</p>
<h4 data-l>2. 구매 개요</h4><table><tbody><tr data-l><th scope="row">품목</th><td>국산 천연꿀 ${f_("kit")}</td></tr><tr data-l><th scope="row">수량</th><td>${f_("count")}</td></tr><tr data-l><th scope="row">단가</th><td>${f_("price")}</td></tr><tr data-l><th scope="row">예상 금액</th><td><b>${f_("total")}</b></td></tr><tr data-l><th scope="row">납품 기한</th><td>${f_("day")}</td></tr><tr data-l><th scope="row">공급사</th><td>디시전에스</td></tr></tbody></table><p class="nb" data-l>※ 세금과 최종 금액은 견적서 기준</p>
<h4 data-l>3. 대금 지급 조건</h4><table class="pay"><thead><tr data-l><th scope="col">구분</th><th scope="col">비율</th><th scope="col">금액</th></tr></thead><tbody>${PAYS.map((p) => h`<tr data-l><td><b>${p.name}</b><small>${p.doc}</small></td><td>${p.pct}%</td><td data-pct="${p.pct}">-</td></tr>`)}</tbody></table>
<h4 data-l>4. 계약 조건</h4><p class="li" data-l>가. 채밀 일자와 장소를 기록으로 제출받음.</p><p class="li" data-l>나. 품질 검사에 합격한 꿀만 납품받음.</p><p class="li" data-l>다. 흉작 등으로 공급이 어려운 경우, 협의하여 양봉장을 대체하거나 기지급금을 환불받음.</p>${bond ? h`<p class="li" data-l>라. 선지급 대금에 대하여 선금보증보험 증권을 제출받음.</p>` : ""}
<h4 data-l>5. 기대 효과</h4><p class="li" data-l>가. 기존 선물 예산의 범위 안에서 집행 가능.</p><p class="li" data-l>나. 구매량과 양봉장이 기재된 기여 확인서를 발급받아 사회공헌 활동 자료로 활용.</p>
<p class="ttl last" data-l>붙임: 견적서 1부. 끝.</p></article><button type="button" class="btn line" data-draft>문서 전체 복사하기</button><p class="sub small">한글, 워드, 전자결재에 붙여 넣으시면 됩니다. 총무팀은 정시에 퇴근하세요. 벌만 야근합니다.</p></section>`;
async function safeNow(): Promise<Safe> { const o: Safe = {}; for (const x of await sql`select k, v from honey.settings where k in ('safe_bond', 'safe_pl')`) o[x.k === "safe_bond" ? "bond" : "pl"] = JSON.parse(x.v); return o; }
async function safePage(c: C) { return page({ title: "안전고리", who: c.farm ? "farm" : "", body: safeBody(await safeNow(), kst(), (k) => at(`/img/${k}`), at("/start")) }); }
async function start(c: C, e?: string) {
  const safe = await safeNow();
  const ks = await kits(), want = String(val(c, "want", c.url.searchParams.get("farm") ?? "")), f = want ? (await openFarms()).find((x) => x.id === want && !x.sample) : undefined, ds = dues(), kit = val(c, "set", "b"), due = val(c, "due", ds[0]?.[0] ?? "day");
  return page({ title: "우리 회사 선물 신청", status: e ? 400 : 200, top: e ? undefined : h`<section class="hero say"><div><div class="stack"><p><b>농가와 자연, 인류를 생각한 달콤한 소비</b></p><h1>일은 벌이 할게요.<br>생색은 회사가 내세요.</h1><p>이제 여러분의 회사가 주인공입니다.</p></div></div></section>${shot("office", "사무실에서 직원들이 초록색 상자에서 꿀병을 꺼내 보며 웃는 모습", 1248, 620)}`, body: h`${e ? "" : WHY}<div class="stack" id="ask"><h2>우리 회사 선물 신청</h2><p class="sub">아직 계약이 아닙니다. 통화로 확인하고 양봉장이 정해진 뒤에 계약합니다.</p></div>${err(e)}
<form method="post" action="${at("/start")}" class="stack" style="gap:24px" data-calc>${f ? h`<input type="hidden" name="want" value="${f.id}"><p class="ok"><b>${f.name}</b>에 먼저 묻겠습니다.</p><label class="tick"><input type="checkbox" name="other" value="1" ${val(c, "other", c.form ? "" : "1") ? "checked" : ""}><span>이 양봉장이 어려우면 다른 양봉장도 괜찮습니다.</span></label>` : ""}
<fieldset style="border:0;margin:0;padding:0"><legend class="lab">언제 선물하시나요?</legend><div class="pick">${ds.map(([d, n]) => h`<label><input type="radio" name="due" value="${d}" data-name="${n}" ${due === d ? "checked" : ""}><span>${n} <small>${kday(d)}</small></span></label>`)}<label><input type="radio" name="due" value="day" ${due === "day" ? "checked" : ""}><span>창립일 같은 다른 날</span></label></div><div id="day" style="margin-top:12px"><label>받을 날짜<input type="date" name="day" min="${kst(60)}" max="${kst(600)}" value="${val(c, "day")}"></label></div></fieldset>
<fieldset style="border:0;margin:0;padding:0"><legend class="lab">어떤 세트로 할까요?</legend><div class="pick">${ks.map((k) => h`<label><input type="radio" name="set" value="${k.key}" data-kit="${k.name}" data-won="${k.price}" data-g="${k.grams}" ${kit === k.key ? "checked" : ""}><span><b>${k.name}</b><small>한 세트 ${won(k.price)}</small></span></label>`)}</div></fieldset>
<label>몇 세트가 필요하세요?<small>${MIN}세트부터 ${MAX.toLocaleString("ko-KR")}세트까지 신청하실 수 있습니다.</small><input name="count" inputmode="numeric" required maxlength="5" value="${val(c, "count", "250")}"></label>
<div class="deal">${shot("gift", "초록색 상자에 담긴 나무 뚜껑 꿀병과 하얀 아까시 꽃", 864, 850, "AI로 만든 연출 사진. 실제 병과 상자는 다를 수 있습니다")}<div class="sum" aria-live="polite"><span class="sub">예상 금액</span><b class="big num" id="total"></b><span class="num" id="kg"></span><p class="small" style="margin-top:8px">꿀, 병과 상자, 회사 이름 띠지, 검사, 한 곳 배송이 들어 있습니다. 세금과 최종 금액은 견적서로 알려 드립니다.</p></div></div>
<section class="plan" aria-labelledby="planh"><h2 id="planh">돈도 벌처럼,<br>철 따라 움직입니다</h2><p class="sub">한꺼번에 내지 않습니다. 일이 하나 끝날 때마다 한 번씩, 세 번에 나눠 냅니다.</p><ol>${PAYS.map((p, j) => h`<li style="--c:${HUES[j][2]};--w:${p.pct}"><div class="top"><b>${p.name} <i>${p.pct}%</i></b><strong class="num" data-pct="${p.pct}"></strong></div><span class="when">${p.when}</span><em>${p.wit}</em><span>${p.why}</span></li>`)}</ol><p class="bad"><b>벌도 쉬는 해가 있습니다.</b> 흉년이 들면 동의를 받아 다른 양봉장으로 바꿉니다. 그래도 어려우면 받은 돈을 돌려드립니다.</p></section>
${brief(safe, kst(), at("/safe"))}
${draftDoc(alive(safe.bond, kst()))}
<label>띠지에 넣을 말<small>비워 두시면 회사 이름만 넣습니다. 나중에 바꿀 수 있습니다.</small><input name="band" maxlength="30" value="${val(c, "band")}" placeholder="예: 한 해 동안 고맙습니다"></label>
<label>회사 이름<input name="company" required maxlength="40" autocomplete="organization" value="${val(c, "company")}"></label><label>회사가 있는 곳<input name="region" required maxlength="30" value="${val(c, "region")}" placeholder="예: 충북 충주시"></label>
<label>담당자 이름<input name="person" required maxlength="20" autocomplete="name" value="${val(c, "person")}"></label><label>전화번호<input name="phone" type="tel" required maxlength="14" autocomplete="tel" value="${val(c, "phone")}"></label><label>이메일<small>견적서를 받으실 곳입니다. 없으면 비워 두세요.</small><input name="email" type="email" maxlength="80" autocomplete="email" value="${val(c, "email")}"></label>
${consent("선물 상담과 계약을 위한")}<button class="btn">신청하기</button></form>` });
}
async function startPost(c: C) {
  const f = c.form!, ks = await kits(), k = ks.find((x) => x.key === f.get("set")) ?? stop("세트를 골라 주세요."), count = int(f, "count", "세트 수를", MIN, MAX);
  let due = clean(f.get("due")), name = dues().find(([d]) => d === due)?.[1] ?? "";
  if (!name) { due = clean(f.get("day")); if (!/^\d{4}-\d{2}-\d{2}$/.test(due) || Number.isNaN(Date.parse(due)) || due < kst(60) || due > kst(600)) stop("받을 날짜를 두 달 뒤부터 골라 주세요."); name = kday(due); }
  const company = text(f, "company", "회사 이름을", 40), region = text(f, "region", "회사가 있는 곳을", 30), person = text(f, "person", "담당자 이름을", 20), phone = phoneOf(f), email = clean(f.get("email")).slice(0, 80), band = clean(f.get("band")).slice(0, 30), want = clean(f.get("want")).slice(0, 40);
  if (email && !/^\S+@\S+\.\S+$/.test(email)) stop("이메일을 다시 확인해 주세요."); agree(f); await limit(`start|${c.ip}`, 10);
  const token = id(16), okWant = want && !want.startsWith("sample") && (await sql`select 1 from honey.farms where id = ${want}`).length ? want : "";
  await sql`insert into honey.reqs (id, token, company, person, phone, email, region, due, due_name, season, kit, count, grams, price, pay, band, want, other, created, moved) values (${id()}, ${token}, ${company}, ${person}, ${phone}, ${email}, ${region}, ${due}, ${name}, ${seasonOf(due)}, ${k!.name}, ${count}, ${k!.grams}, ${k!.price}, ${k!.pay}, ${band}, ${okWant}, ${okWant && !f.get("other") ? 0 : 1}, ${kst()}, ${kst()})`;
  return go(`/r/${token}?new=1`);
}
const byToken = async (t: string) => (/^[0-9a-f]{32}$/.test(t) ? (await sql`select * from honey.reqs where token = ${t}`)[0] : undefined);
async function status(c: C, t: string) {
  const row = await byToken(t); if (!row) return none();
  const r = forCompany(row), i = stepOf(r.state), f = row.farm_id && i >= 2 ? forPublic((await sql`select * from honey.farms where id = ${row.farm_id}`)[0]) : null, logs = i >= 3 ? await sql`select day, place, note, img from honey.logs where req_id = ${row.id} order by day, created` : [];
  const [bond] = i >= 2 ? await sql`select org, no, amount::float8 amount, until from honey.bonds where req_id = ${row.id}` : [];
  return page({ title: `${r.company} 선물`, body: h`${c.url.searchParams.get("new") ? h`<p class="ok"><b>신청이 들어왔습니다.</b><br>이 화면 주소를 저장해 두세요. 로그인 없이 진행 상황을 보실 수 있습니다.</p>` : ""}<div class="stack"><h1>${r.company}의<br>${r.dueName} 선물</h1><button type="button" class="btn line mini" data-copy>이 화면 주소 복사</button></div>
${r.state === "cancel" ? h`<p class="err">취소된 신청입니다.</p>` : h`<ol class="track">${FLOW.map(([, n, d], j) => h`<li class="${j < i || r.state === "done" ? "y" : j === i ? "n" : ""}">${n}${j === i ? h`<div class="small" style="font-weight:400">${d}</div>` : ""}</li>`)}</ol>`}
${f ? h`<section class="box"><h2>올해 우리 회사의 양봉장</h2><div class="card">${photo(f)}</div><b>${f.name}</b><p>${f.intro ? lines(f.intro) : ""}</p><p class="sub small">${f.place} · ${moveText(f.moves)}</p></section>` : ""}
${logs.length ? h`<section><h2 style="margin-bottom:10px">양봉장에서 온 소식</h2><ul class="logs">${logs.map((l) => h`<li><b>${kday(l.day)}, ${l.place}</b>${l.note ? h`<p>${lines(l.note)}</p>` : ""}${l.img ? h`<img src="${at(`/img/${l.img}`)}" alt="${l.place}에서 찍은 사진" loading="lazy">` : ""}</li>`)}</ul></section>` : ""}
${bond ? h`<section class="box"><span class="tag">안전고리</span><h2>우리 회사 앞으로 나온 증권</h2><dl class="kv num"><dt>기관</dt><dd>${bond.org}</dd><dt>증권번호</dt><dd>${bond.no}</dd><dt>보증 금액</dt><dd>${won(bond.amount)}</dd><dt>기한</dt><dd>${kday(bond.until)}까지</dd></dl><a class="btn line" href="${at(`/r/${t}/bond`)}" target="_blank" rel="noopener">증권 보기</a></section>` : ""}
<section class="sum"><dl class="kv num"><dt>세트</dt><dd>${r.kit} × ${r.count.toLocaleString("ko-KR")}</dd><dt>예상 금액</dt><dd>${won(r.price * r.count)}</dd>${parts(r.price * r.count).map((n, j) => h`<dt>${PAYS[j].name} ${PAYS[j].pct}%</dt><dd>${won(n)}${i >= [3, 6, 7][j] ? h`<br><span class="tag">확인됨</span>` : ""}</dd>`)}<dt>띠지</dt><dd>${r.band || r.company}</dd>${r.testno ? h`<dt>검사 성적서</dt><dd>${r.testno}</dd>` : ""}</dl></section>
${r.state === "done" ? h`<a class="btn" href="${at(`/r/${t}/paper`)}">기여 확인서 보기</a>` : ""}${i >= 0 && i < 3 && r.state !== "cancel" ? h`<form method="post" action="${at(`/r/${t}/cancel`)}" data-ask="신청을 취소할까요?"><button class="btn red">신청 취소하기</button></form>` : ""}` });
}
async function paper(t: string) {
  const row = await byToken(t); if (!row || row.state !== "done") return none();
  const r = forCompany(row), f = forPublic((await sql`select * from honey.farms where id = ${row.farm_id}`)[0]), logs = await sql`select day, place from honey.logs where req_id = ${row.id} order by day`;
  return page({ title: "기여 확인서", body: h`<article class="paper"><h1>기여 확인서</h1><p><b>${r.company} 귀중</b></p><p>${r.dueName} 선물로<br>국산 꿀 ${kg(r.count * r.grams)}을 구매하여<br>양봉농가 한 곳의 판로를 함께 지켰습니다.</p><dl class="kv"><dt>양봉장</dt><dd>${f.name} (${f.place})</dd><dt>꿀 뜬 날과 곳</dt><dd>${logs.map((l, i) => h`${i ? new Raw("<br>") : ""}${kday(l.day)}, ${l.place}`)}</dd><dt>선물</dt><dd>${r.kit} ${r.count.toLocaleString("ko-KR")}세트</dd><dt>검사</dt><dd>${r.testno}</dd></dl><p>${kday(r.moved)}<br><b>디시전에스</b></p></article><button type="button" class="btn np" data-print>인쇄하거나 PDF로 저장</button>` });
}

/* ---------- 농가 화면 ---------- */
const PASS = h`<label>비밀번호<small>8자 이상으로 정해 주세요.</small><input name="pass" type="password" required minlength="8" maxlength="72" autocomplete="new-password"></label>`;
const join = (c: C, e?: string) => page({ title: "농가 입점", status: e ? 400 : 200, body: h`<div class="full">${shot("hands", "꿀이 가득 찬 벌집틀을 두 손으로 들어 올리는 모습", 1248, 760)}</div><div class="stack"><h1>꿀을 뜨기 전에<br>팔 곳을 정합니다</h1><p>회사 한 곳이 한 해 선물할 꿀을 미리 예약합니다. 남는 꿀 한 드럼 안쪽만 맡기시면 됩니다.</p></div>
<ol class="steps"><li><b>1. 가입</b><span>이름과 전화번호만 적습니다. 가입비는 없습니다.</span></li><li><b>2. 자격 확인</b><span>양봉농가 등록증을 찍어 올리면 확인 전화를 드립니다.</span></li><li><b>3. 회사 연결</b><span>받으실 금액을 먼저 보고, 하실지 정합니다.</span></li><li><b>4. 납품</b><span>병과 상자는 보내 드립니다. 꿀을 담아 보내시면 됩니다.</span></li></ol>
<p class="ok">농가가 받는 금액은 <b>자격이 확인된 농가 본인에게만</b> 보입니다. 회사에는 벌통 수와 받는 금액이 보이지 않습니다.</p>${err(e)}
<form method="post" action="${at("/join")}" class="stack" style="gap:20px"><h2>가입하기</h2><label>대표자 이름<small>등록증에 적힌 이름</small><input name="owner" required maxlength="20" autocomplete="name" value="${val(c, "owner")}"></label><label>양봉장 이름<small>회사에 보이는 이름입니다.</small><input name="name" required maxlength="24" value="${val(c, "name")}"></label><label>지역<small>시·군까지만 적어 주세요.</small><input name="place" required maxlength="20" value="${val(c, "place")}" placeholder="예: 충북 충주시"></label><label>전화번호<input name="phone" type="tel" required maxlength="14" autocomplete="tel" value="${val(c, "phone")}"></label>${PASS}${consent("입점과 자격 확인을 위한")}<button class="btn">가입하고 자격 확인하러 가기</button></form><p>이미 가입하셨나요? <a href="${at("/login")}">로그인</a></p>` });
async function joinPost(c: C) {
  const f = c.form!, owner = text(f, "owner", "대표자 이름을", 20, 2), name = text(f, "name", "양봉장 이름을", 24, 2), place = text(f, "place", "지역을", 20, 2), phone = phoneOf(f), pass = String(f.get("pass") ?? "");
  if (pass.length < 8 || pass.length > 72) stop("비밀번호는 8자 이상으로 정해 주세요."); agree(f); await limit(`join|${c.ip}`, 20);
  const fid = id(), [ok] = await sql`insert into honey.farms (id, phone, pass, owner, name, place, created) values (${fid}, ${phone}, ${mkpass(pass)}, ${owner}, ${name}, ${place}, ${kst()}) on conflict (phone) do nothing returning id`;
  if (!ok) stop("이미 가입한 전화번호입니다. 로그인해 주세요.");
  return go("/me/check", await login(fid, 60));
}
const loginPage = (c: C, e?: string) => page({ title: "농가 로그인", status: e ? 400 : 200, body: h`<h1>농가 로그인</h1>${err(e)}<form method="post" action="${at("/login")}" class="stack" style="gap:20px"><label>전화번호<input name="phone" type="tel" required autocomplete="username" value="${val(c, "phone")}"></label><label>비밀번호<input name="pass" type="password" required autocomplete="current-password"></label><button class="btn">로그인</button></form><p class="sub small">비밀번호를 잊으셨으면 담당자에게 알려 주세요. 본인 확인 뒤 새로 정해 드립니다.</p><p>처음이신가요? <a href="${at("/join")}">농가 입점 안내</a></p><p class="sub small">회사는 로그인이 필요 없습니다. 신청하고 받은 주소로 보시면 됩니다.</p>` });
async function loginPost(c: C) {
  const p = phoneOf(c.form!); await limit(`in|${p}`, 10, 1800); await limit(`in|${c.ip}`, 60, 1800);
  const [f] = await sql`select id, pass from honey.farms where phone = ${p}`;
  if (!f || !passOk(String(c.form!.get("pass") ?? "").slice(0, 200), f.pass)) stop("전화번호나 비밀번호가 다릅니다.");
  return go("/me", await login(f.id, 60));
}
const deal = (r: Row) => h`<dl class="kv num"><dt>회사</dt><dd>${r.company}</dd><dt>받을 때</dt><dd>${r.due_name}</dd><dt>담을 꿀</dt><dd>${r.kit} ${r.count.toLocaleString("ko-KR")}개</dd><dt>꿀의 양</dt><dd>${kg(r.count * r.grams)}</dd><dt>뜨는 해</dt><dd>${r.season}년 꿀</dd><dt>한 병에</dt><dd>${won(r.pay)}</dd></dl><div class="sum"><span class="sub">농가가 받는 금액</span><b class="big num">${won(r.pay * r.count)}</b><span class="small">계약할 때 30%, 납품하고 7일 안에 70%<br>병, 상자, 띠지, 검사비, 배송비는 저희가 냅니다.</span></div>`;
async function me(c: C, e?: string) {
  const f = c.farm!, on = onNow(f), asks = on ? await sql`select r.* from honey.reqs r join honey.offers o on o.req_id = r.id where o.farm_id = ${f.id} and o.state = 'ask' and r.state = 'seek' order by r.created` : [], mine = await sql`select * from honey.reqs where farm_id = ${f.id} and state = any(${LIVE}) order by (state = 'done'), due`, logs = await sql`select l.* from honey.logs l join honey.reqs r on r.id = l.req_id where r.farm_id = ${f.id} order by l.day`;
  const state = on ? h`<p class="ok"><b>자격 확인 완료</b><br>${kday(f.until)}까지 회사에 보입니다. 한 해 ${capKg(f)}kg, 회사 ${FARM_DEALS}곳까지 맡으실 수 있습니다.</p>` : f.state === "wait" ? h`<p class="ok"><b>자격을 확인하고 있습니다.</b><br>확인 전화를 드리겠습니다. 그 전까지는 회사에 보이지 않습니다.</p>` : f.state === "off" ? h`<p class="err"><b>잠시 보이지 않게 해 두었습니다.</b><br>${f.note}</p>` : h`${f.state === "back" ? h`<p class="err"><b>다시 올려 주세요.</b><br>${f.note}</p>` : f.state === "on" ? h`<p class="err"><b>확인 기간 1년이 지났습니다.</b><br>등록증을 다시 올려 주시면 이어서 보입니다.</p>` : h`<p class="ok"><b>자격 확인이 남았습니다.</b><br>확인이 끝나야 회사에 보이고 주문을 받을 수 있습니다.</p>`}<a class="btn" href="${at("/me/check")}">양봉농가 등록증 올리기</a>`;
  return page({ title: "내 양봉장", who: "farm", status: e ? 400 : 200, body: h`<h1>${f.name}</h1>${err(e)}${state}
${asks.map((r) => h`<section class="box"><h2>함께할 회사가 있습니다</h2>${deal(r)}<div class="row"><form method="post" action="${at(`/me/offer/${r.id}`)}" data-ask="이 회사와 함께하시겠습니까?"><input type="hidden" name="yes" value="1"><button class="btn">함께하겠습니다</button></form><form method="post" action="${at(`/me/offer/${r.id}`)}" data-ask="이번에는 넘길까요?"><button class="btn line">이번에는 어렵습니다</button></form></div></section>`)}
${mine.map((r) => { const l = logs.filter((x) => x.req_id === r.id), i = stepOf(r.state); return h`<section class="box"><h2>${r.company}</h2><span class="tag w">${FLOW[i][1]}</span>${deal(r)}${r.band ? h`<p class="small">띠지: ${r.band}</p>` : ""}${l.length ? h`<ul class="logs">${l.map((x) => h`<li><b>${kday(x.day)}, ${x.place}</b>${x.note ? h`<p>${lines(x.note)}</p>` : ""}</li>`)}</ul>` : ""}${i >= 3 && i < 7 ? h`<details ${l.length ? "" : "open"}><summary><b>꿀 뜬 날 알리기</b></summary><form method="post" enctype="multipart/form-data" action="${at(`/me/log/${r.id}`)}" class="stack" style="margin-top:12px"><p class="sub small">실제로 뜬 날짜와 장소를 적어 주세요. 회사가 그대로 봅니다. 여러 곳에서 뜬 꿀이면 곳마다 하나씩 적습니다.</p><label>뜬 날<input type="date" name="day" required max="${kst()}"></label><label>뜬 곳<input name="place" required maxlength="30" placeholder="예: 충북 충주시 앙성면"></label><label>한마디<textarea name="note" maxlength="200"></textarea></label><label>사진<input type="file" name="photo" accept="image/*"></label><button class="btn">회사에 알리기</button></form></details>` : i === 2 ? h`<p class="sub small">계약서와 계약금 안내를 준비하고 있습니다. 연락드리겠습니다.</p>` : ""}</section>`; })}
${on && !asks.length && !mine.length ? h`<p class="sub">아직 이어진 회사가 없습니다. 맞는 회사가 생기면 이 화면에 받으실 금액과 함께 보입니다.</p>` : ""}
<section class="box"><h2>회사에 보이는 소개</h2><form method="post" enctype="multipart/form-data" action="${at("/me/edit")}" class="stack" style="gap:18px"><label>양봉장 이름<input name="name" required maxlength="24" value="${f.name}"></label><label>소개<textarea name="intro" maxlength="300">${f.intro}</textarea></label><label>뜨는 꿀<input name="flowers" maxlength="40" value="${f.flowers}" placeholder="예: 아까시, 야생화, 밤"></label><label>사진<small>${f.photo ? "새로 고르면 바뀝니다." : "벌통이나 일하는 모습이 좋습니다."}</small><input type="file" name="photo" accept="image/*"></label><button class="btn line">저장하기</button></form></section>
<form method="post" action="${at("/logout")}"><button class="btn line mini">로그아웃</button></form><details><summary class="sub">탈퇴하기</summary><form method="post" action="${at("/me/leave")}" class="stack" style="margin-top:12px" data-ask="정말 탈퇴할까요? 되돌릴 수 없습니다."><p class="small">가입 정보와 사진을 지웁니다. 진행 중인 계약이 있으면 끝난 뒤에 탈퇴하실 수 있습니다.</p><button class="btn red">탈퇴하기</button></form></details>` });
}
const check = (c: C, e?: string) => page({ title: "자격 확인", who: "farm", status: e ? 400 : 200, body: h`<div class="stack"><h1>자격 확인</h1><p>등록된 양봉농가만 입점할 수 있습니다. 서류를 보고 전화로 한 번 더 확인합니다.</p></div>${err(e)}<form method="post" enctype="multipart/form-data" action="${at("/me/check")}" class="stack" style="gap:22px"><label>양봉농가 등록번호<small>시·군·구청에서 받은 등록증에 적혀 있습니다.</small><input name="regno" required maxlength="40" value="${val(c, "regno", c.farm!.regno)}"></label><label>등록증 사진<small>주민등록번호가 보이면 가리고 찍어 주세요. 확인이 끝나면 사진은 지웁니다.</small><input type="file" name="doc" accept="image/*" required></label><label>벌통 수<small>등록증에 적힌 수입니다. 맡으실 수 있는 꿀의 양을 정할 때만 쓰고 회사에는 보이지 않습니다.</small><input name="hives" inputmode="numeric" required maxlength="5" value="${val(c, "hives", c.farm!.hives || "")}"></label><fieldset style="border:0;margin:0;padding:0"><legend class="lab">꿀을 어떻게 뜨시나요?</legend><div class="pick"><label><input type="radio" name="moves" value="0" required ${!Number(val(c, "moves", c.farm!.moves)) ? "checked" : ""}><span>한자리에서 뜹니다</span></label><label><input type="radio" name="moves" value="1" ${Number(val(c, "moves", c.farm!.moves)) ? "checked" : ""}><span>꽃을 따라 옮겨 다닙니다</span></label></div></fieldset><label class="tick"><input type="checkbox" name="true" value="1" required><span>직접 기른 벌에서 뜬 국산 천연꿀만 납품하고, 뜬 곳과 날짜를 사실대로 적겠습니다.</span></label><button class="btn">확인 요청하기</button></form>` });
async function checkPost(c: C) {
  const f = c.form!, a = c.farm!; if (a.state === "wait") stop("이미 확인하고 있습니다. 전화를 기다려 주세요."); if (a.state === "off") stop("담당자에게 먼저 연락해 주세요.");
  const regno = text(f, "regno", "등록번호를", 40, 3), hives = int(f, "hives", "벌통 수를", 10, 5000), moves = f.get("moves") === "1" ? 1 : 0; if (!f.get("true")) stop("국산 천연꿀 약속에 체크해 주세요.");
  await limit(`doc|${a.id}`, 10); const doc = await image(f, "doc", 1, "등록증 사진을 올려 주세요."); await drop(a.doc);
  await sql`update honey.farms set regno = ${regno}, hives = ${hives}, moves = ${moves}, doc = ${doc}, state = 'wait', note = '' where id = ${a.id}`; return go("/me");
}
async function editPost(c: C) {
  const f = c.form!, a = c.farm!, name = text(f, "name", "양봉장 이름을", 24, 2), intro = clean(f.get("intro")).slice(0, 300), flowers = clean(f.get("flowers")).slice(0, 40); await limit(`edit|${a.id}`, 40);
  const p = await image(f, "photo", 0, ""); if (p) await drop(a.photo);
  await sql`update honey.farms set name = ${name}, intro = ${intro}, flowers = ${flowers}, photo = ${p || a.photo} where id = ${a.id}`; return go("/me");
}
async function offerPost(c: C, rid: string) {
  const yes = !!c.form!.get("yes"), fid = c.farm!.id;
  const full = await sql.begin(async (t) => {
    const tx = t as unknown as typeof sql;
    const [f] = await tx`select * from honey.farms where id = ${fid} for update`, [r] = await tx`select r.* from honey.reqs r join honey.offers o on o.req_id = r.id where r.id = ${rid} and r.state = 'seek' and o.farm_id = ${fid} and o.state = 'ask' for update of r`;
    if (!r) stop("이미 끝난 요청입니다.");
    if (yes && !(await fits(tx, f, r))) return true;
    await tx`update honey.offers set state = ${yes ? "yes" : "no"} where req_id = ${rid} and farm_id = ${fid}`;
    if (yes) await tx`update honey.reqs set farm_id = ${fid}, state = 'match', moved = ${kst()} where id = ${rid}`;
    return false;
  });
  if (full) stop("올해 맡으실 수 있는 양을 넘습니다."); if (!yes) await seek(rid); return go("/me");
}
async function logPost(c: C, rid: string) {
  const f = c.form!, [r] = await sql`select id, season, state from honey.reqs where id = ${rid} and farm_id = ${c.farm!.id} and state = any(${["sign", "harvest", "test", "pack"]})`; if (!r) stop("지금은 적을 수 없습니다.");
  const day = clean(f.get("day")); if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day)) || day > kst() || day < kst(-500)) stop("뜬 날을 다시 확인해 주세요.");
  // 약속한 해의 꿀만 적을 수 있다. 묵은 꿀이 새 꿀로 둔갑하는 것을 막는다
  if (+day.slice(0, 4) !== r.season) stop(`이 회사와는 ${r.season}년에 뜬 꿀로 약속했습니다. 다른 해에 뜬 꿀은 적을 수 없습니다.`);
  const place = text(f, "place", "뜬 곳을", 30, 2), note = clean(f.get("note")).slice(0, 200); await limit(`log|${c.farm!.id}`, 30); const img = await image(f, "photo", 0, "");
  await sql`insert into honey.logs values (${id()}, ${rid}, ${day}, ${place}, ${note}, ${img}, ${new Date().toISOString()})`; return go("/me");
}
async function leavePost(c: C) {
  const a = c.farm!; if ((await sql`select 1 from honey.reqs where farm_id = ${a.id} and state = any(${LIVE.slice(0, 5)})`).length) stop("진행 중인 계약이 있습니다. 끝난 뒤에 탈퇴하실 수 있습니다.");
  await drop(a.photo); await drop(a.doc);
  // 납품을 마친 기록이 있으면 회사의 확인서를 위해 양봉장 이름과 지역만 남긴다
  const kept = (await sql`select 1 from honey.reqs where farm_id = ${a.id}`).length;
  if (kept) await sql`update honey.farms set phone = ${"left-" + a.id}, pass = '-', owner = '', intro = '', flowers = '', photo = '', doc = '', regno = '', hives = 0, state = 'off', note = '탈퇴' where id = ${a.id}`; else await sql`delete from honey.farms where id = ${a.id}`;
  await sql`delete from honey.sessions where who = ${a.id}`; await seekAll(); return go("/", `${COOKIE}=; ${TAIL}; Max-Age=0`);
}

/* ---------- 관리자 ---------- */
const adminPass = async () => (await sql`select v from honey.settings where k = 'admin'`)[0]?.v as string | undefined;
const linkUsed = async () => (await sql`select v from honey.settings where k = 'link'`)[0]?.v === SET_LINK;
const adminLogin = (e?: string) => page({ title: "관리자", status: e ? 400 : 200, body: h`<h1>관리자</h1>${err(e)}<form method="post" action="${at("/admin/login")}" class="stack"><label>비밀번호<input name="pass" type="password" required autocomplete="current-password"></label><button class="btn">들어가기</button></form>` });
const setPage = (key: string, e?: string) => page({ title: "관리자 비밀번호 정하기", status: e ? 400 : 200, body: h`<div class="stack"><h1>관리자 비밀번호 정하기</h1><p>한 번만 쓸 수 있는 화면입니다. 여기서 정한 비밀번호로 들어가시면 됩니다.</p></div>${err(e)}<form method="post" action="${at("/admin/set")}" class="stack" style="gap:20px"><input type="hidden" name="key" value="${key}">${PASS}<button class="btn">정하기</button></form>` });
const sms = (p: string, body: string, label: string) => h`<a class="btn line mini" href="sms:${p}?&body=${new Raw(encodeURIComponent(body))}">${label}</a>`;
const SITE = `https://sangjocheck.co.kr${PREFIX}`;
async function admin(e?: string) {
  const fs = await sql`select * from honey.farms where owner <> '' order by (state = 'wait') desc, created desc limit 300`, rs = await sql`select r.*, f.name fname, f.phone fphone, (select b.no from honey.bonds b where b.req_id = r.id) bondno, (select count(*)::int from honey.logs l where l.req_id = r.id) logs, (select x.name from honey.offers o join honey.farms x on x.id = o.farm_id where o.req_id = r.id and o.state = 'ask') asking, (select x.phone from honey.offers o join honey.farms x on x.id = o.farm_id where o.req_id = r.id and o.state = 'ask') aphone from honey.reqs r left join honey.farms f on f.id = r.farm_id order by (r.state in ('done','cancel')), r.created desc limit 300`, ks = await kits();
  const live = rs.filter((r) => LIVE.includes(r.state)), sum = (k: string) => live.reduce((a, r) => a + r[k] * r.count, 0), wait = fs.filter((f) => f.state === "wait");
  const next: Record<string, string> = { new: "회사 확인함, 양봉장 찾기", match: "계약과 계약금 확인함", sign: "채밀 완료로 넘기기", harvest: "검사 통과로 넘기기", test: "중도금 확인함, 포장 시작", pack: "잔금 확인하고 납품까지 마침" };
  return page({ title: "관리자", who: "admin", wide: true, status: e ? 400 : 200, body: h`<h1>관리자</h1>${err(e)}<section class="sum"><dl class="kv num"><dt>확인할 농가</dt><dd>${wait.length}곳</dd><dt>확인할 회사 신청</dt><dd>${rs.filter((r) => r.state === "new").length}건</dd><dt>짝이 된 계약</dt><dd>${live.length}건</dd><dt>회사가 내는 돈</dt><dd>${won(sum("price"))}</dd><dt>농가가 받는 돈</dt><dd>${won(sum("pay"))}</dd><dt>남는 돈 (병, 상자, 검사, 배송, 세금 빼기 전)</dt><dd>${won(sum("price") - sum("pay"))}</dd></dl></section>
<h2>회사 신청</h2>${rs.length ? "" : h`<p class="sub">아직 없습니다.</p>`}${rs.map((r) => h`<section class="box"><span class="tag ${r.state === "new" ? "r" : "w"}">${FLOW[stepOf(r.state)]?.[1] ?? "취소"}</span><h3>${r.company} <span class="sub small">${r.region}</span></h3><dl class="kv num"><dt>담당자</dt><dd>${r.person} <a href="tel:${r.phone}">${tel(r.phone)}</a>${r.email ? h`<br>${r.email}` : ""}</dd><dt>선물</dt><dd>${r.due_name}, ${r.kit} × ${r.count}</dd><dt>회사 금액</dt><dd>${won(r.price * r.count)}</dd><dt>농가 금액</dt><dd>${won(r.pay * r.count)}</dd>${r.fname ? h`<dt>양봉장</dt><dd>${r.fname} ${/^0/.test(r.fphone) ? h`<a href="tel:${r.fphone}">${tel(r.fphone)}</a>` : ""}</dd>` : r.state === "seek" ? h`<dt>묻는 중</dt><dd>${r.asking ?? "맞는 농가 없음"}</dd>` : ""}<dt>채밀 기록</dt><dd>${r.logs}건</dd>${r.testno ? h`<dt>검사</dt><dd>${r.testno}</dd>` : ""}</dl><div class="row">${r.aphone ? sms(r.aphone, `[${NAME}] 함께할 회사가 있습니다. 받으실 금액을 보고 정해 주세요. ${SITE}/me`, "농가에 문자로 알리기") : ""}${!["cancel"].includes(r.state) ? sms(r.phone, `[${NAME}] ${r.company} 선물 진행 상황입니다. ${SITE}/r/${r.token}`, "회사에 문자로 알리기") : ""}</div>${LIVE.includes(r.state) && r.state !== "done" ? h`<details><summary><b>${r.bondno ? `회사 증권 올림 (${r.bondno})` : "이 회사의 선금보증 증권 올리기"}</b></summary><form method="post" enctype="multipart/form-data" action="${at(`/admin/bond/${r.id}`)}" class="stack" style="margin-top:12px"><p class="sub small">이 회사만 볼 수 있습니다. 회사 진행 화면에 바로 보입니다.</p><label>기관<input name="org" required maxlength="40" value="SGI서울보증"></label><label>증권번호<input name="no" required maxlength="40"></label><label>보증 금액<input name="amount" inputmode="numeric" required value="${parts(r.price * r.count)[0]}"></label><label>끝나는 날<input type="date" name="until" required></label><label>증권 사진<input type="file" name="photo" accept="image/*" required></label><button class="btn line mini">올리기</button></form></details>` : ""}${next[r.state] ? h`<form method="post" action="${at(`/admin/req/${r.id}`)}" class="stack"><input type="hidden" name="from" value="${r.state}">${r.state === "harvest" ? h`<label>검사 기관과 성적서 번호<input name="testno" required maxlength="60"></label>` : ""}<button class="btn mini">${next[r.state]}</button></form>` : ""}${!["done", "cancel"].includes(r.state) ? h`<form method="post" action="${at(`/admin/req/${r.id}`)}" data-ask="이 신청을 취소할까요?"><input type="hidden" name="from" value="${r.state}"><input type="hidden" name="cancel" value="1"><button class="btn red mini">취소</button></form>` : ""}</section>`)}
<h2>농가</h2>${fs.length ? "" : h`<p class="sub">아직 없습니다.</p>`}${fs.map((f) => h`<section class="box"><span class="tag ${f.state === "wait" ? "r" : onNow(f) ? "" : "w"}">${f.state === "wait" ? "자격 확인 필요" : onNow(f) ? `입점 중 (${f.until}까지)` : f.state === "on" ? "확인 기간 지남" : f.state === "back" ? "다시 올리기 기다림" : f.state === "off" ? "숨김" : "서류 안 올림"}</span><h3>${f.name} <span class="sub small">${f.place}</span></h3><dl class="kv num"><dt>대표자</dt><dd>${f.owner} <a href="tel:${f.phone}">${tel(f.phone)}</a></dd><dt>등록번호</dt><dd>${f.regno || "-"}</dd><dt>벌통</dt><dd>${f.hives}통, ${f.moves ? "이동" : "고정"}</dd><dt>맡길 수 있는 양</dt><dd>${capKg(f)}kg</dd></dl>${f.doc ? h`<a class="btn line mini" href="${at(`/img/${f.doc}`)}" target="_blank" rel="noopener">등록증 사진 보기</a>` : ""}
${f.state === "wait" ? h`<form method="post" action="${at(`/admin/farm/${f.id}`)}" class="stack"><b>세 가지를 모두 확인해야 입점됩니다</b><label class="tick"><input type="checkbox" name="c1" value="1" required><span>등록증의 이름과 번호가 적은 것과 같습니다</span></label><label class="tick"><input type="checkbox" name="c2" value="1" required><span>시·군·구청에 물어 등록이 살아 있음을 확인했습니다</span></label><label class="tick"><input type="checkbox" name="c3" value="1" required><span>본인과 통화했습니다</span></label><button class="btn mini" name="do" value="ok">입점 승인</button></form><form method="post" action="${at(`/admin/farm/${f.id}`)}" class="stack"><label>돌려보내는 까닭<input name="note" required maxlength="100" placeholder="예: 사진이 흐려 번호가 안 보입니다"></label><button class="btn red mini" name="do" value="back">다시 올려 달라고 하기</button></form>` : ""}${onNow(f) ? h`<form method="post" action="${at(`/admin/farm/${f.id}`)}" class="stack"><label>숨기는 까닭<input name="note" required maxlength="100"></label><button class="btn red mini" name="do" value="off">회사에 안 보이게 하기</button></form>` : ""}${f.state === "off" ? h`<form method="post" action="${at(`/admin/farm/${f.id}`)}"><button class="btn line mini" name="do" value="draft">등록증부터 다시 받기</button></form>` : ""}<details><summary class="sub small">비밀번호 새로 정해 주기</summary><form method="post" action="${at(`/admin/farm/${f.id}`)}" class="stack" style="margin-top:10px" data-ask="본인과 통화하셨나요?"><label>새 비밀번호<input name="pass" required minlength="8" maxlength="72" autocomplete="off"></label><button class="btn line mini" name="do" value="pass">바꾸기</button></form></details></section>`)}
<h2>안전고리</h2><a class="btn line" href="${at("/admin/safe")}">보험·보증 증권 올리기</a><h2>세트 값</h2><form method="post" action="${at("/admin/price")}" class="box">${ks.map((k) => h`<h3>${k.name}</h3><div class="row"><label>회사가 내는 값<input name="price_${k.key}" inputmode="numeric" value="${k.price}"></label><label>농가가 받는 값<input name="pay_${k.key}" inputmode="numeric" value="${k.pay}"></label></div>`)}<p class="sub small">바꾼 값은 앞으로 들어오는 신청부터 쓰입니다. 이미 들어온 신청은 그때 값 그대로입니다.</p><button class="btn mini">저장</button></form><form method="post" action="${at("/logout")}"><button class="btn line mini">로그아웃</button></form>` });
}
async function adminReq(c: C, rid: string) {
  const f = c.form!, from = clean(f.get("from")), [r] = await sql`select r.*, (select count(*)::int from honey.logs l where l.req_id = r.id) logs from honey.reqs r where id = ${rid}`;
  if (!r || r.state !== from) stop("그사이 상태가 바뀌었습니다. 다시 확인해 주세요.");
  if (f.get("cancel")) { if (["done", "cancel"].includes(from)) stop("취소할 수 없습니다."); await sql`update honey.reqs set state = 'cancel', moved = ${kst()} where id = ${rid} and state = ${from}`; await seekAll(); return go("/admin"); }
  if (from === "seek" || stepOf(from) < 0 || from === "done") stop("넘길 수 없는 단계입니다.");
  // 공개 화면에 "선금보증보험 가입 완료"를 걸어 둔 동안에는, 그 회사의 증권 없이 계약금을 받을 수 없다
  if (from === "match" && alive((await safeNow()).bond, kst()) && !(await sql`select 1 from honey.bonds where req_id = ${rid}`).length) stop("이 회사의 선금보증 증권을 먼저 올려 주세요. 증권이 나간 뒤에 계약금을 받습니다.");
  if (from === "sign" && !r.logs) stop("농가가 꿀 뜬 날과 장소를 적어야 넘길 수 있습니다.");
  const no = from === "harvest" ? text(f, "testno", "검사 기관과 성적서 번호를", 60, 2) : r.testno, to = FLOW[stepOf(from) + 1][0];
  await sql`update honey.reqs set state = ${to}, testno = ${no}, moved = ${kst()} where id = ${rid} and state = ${from}`; if (to === "seek") await seek(rid); return go("/admin");
}
async function adminFarm(c: C, fid: string) {
  const f = c.form!, what = clean(f.get("do")), [a] = await sql`select * from honey.farms where id = ${fid} and owner <> ''`; if (!a) stop("없는 농가입니다.");
  if (what === "ok") { if (a.state !== "wait") stop("확인을 기다리는 농가가 아닙니다."); if (!f.get("c1") || !f.get("c2") || !f.get("c3")) stop("세 가지를 모두 확인해야 입점됩니다."); await sql`update honey.farms set state = 'on', doc = '', note = '', checked = ${kst()}, until = ${kst(365)} where id = ${fid}`; await drop(a.doc); await seekAll(); }
  else if (what === "back") { if (a.state !== "wait") stop("확인을 기다리는 농가가 아닙니다."); await sql`update honey.farms set state = 'back', doc = '', note = ${text(f, "note", "까닭을", 100)} where id = ${fid}`; await drop(a.doc); }
  else if (what === "off") { await sql`update honey.farms set state = 'off', note = ${text(f, "note", "까닭을", 100)} where id = ${fid}`; const l = await sql`update honey.offers set state = 'no' where farm_id = ${fid} and state = 'ask' returning req_id`; for (const o of l) await seek(o.req_id); }
  else if (what === "draft") { if (a.state !== "off") stop("숨긴 농가가 아닙니다."); await sql`update honey.farms set state = 'draft', note = '' where id = ${fid}`; }
  else if (what === "pass") { const p = String(f.get("pass") ?? ""); if (p.length < 8) stop("비밀번호는 8자 이상으로 정해 주세요."); await sql`update honey.farms set pass = ${mkpass(p)} where id = ${fid}`; await sql`delete from honey.sessions where who = ${fid}`; }
  return go("/admin");
}
async function adminSafe(c: C, e?: string) {
  const s = await safeNow();
  return page({ title: "안전고리 관리", who: "admin", status: e ? 400 : 200, body: h`<div class="stack"><a href="${at("/admin")}">관리자로 돌아가기</a><h1>안전고리 관리</h1><p>증권을 올리면 <a href="${at("/safe")}">공개 화면</a>이 "가입 완료"로 바뀝니다. 끝나는 날이 지나면 저절로 "가입 준비 중"으로 돌아갑니다.</p></div>${err(e)}${HOOKS.map((k) => { const x = s[k.key]; return h`<section class="box"><span class="tag ${alive(x, kst()) ? "" : "w"}">${alive(x, kst()) ? `공개 중 (${x.until}까지)` : x ? "기간이 아니라 안 보임" : "아직 없음"}</span><h2>${k.name}</h2>${k.key === "bond" ? h`<p class="sub small">계약마다 새로 나오는 증권입니다. 여기에는 회사 이름을 가린 견본 하나를 올리고, 각 회사의 증권은 관리자 화면의 그 회사 칸에 올립니다.</p>` : ""}<form method="post" enctype="multipart/form-data" action="${at("/admin/safe")}" class="stack" style="gap:16px"><input type="hidden" name="key" value="${k.key}"><label>기관<input name="org" required maxlength="40" value="${x?.org}" placeholder="예: SGI서울보증"></label><label>증권번호<small>모두에게 보입니다. 뒷자리는 *로 가려 주세요.</small><input name="no" required maxlength="40" value="${x?.no}"></label><label>보장 금액<input name="amount" inputmode="numeric" required value="${x?.amount}"></label><div class="row"><label>시작<input type="date" name="from" required value="${x?.from}"></label><label>끝<input type="date" name="until" required value="${x?.until}"></label></div><label>증권 사진<small>PDF라면 화면을 캡처해 올려 주세요.</small><input type="file" name="photo" accept="image/*" required></label><label class="tick"><input type="checkbox" name="masked" value="1" required><span>주민등록번호, 개인 주소, 다른 회사 이름을 가렸습니다</span></label><button class="btn">올리고 공개하기</button></form>${x ? h`<form method="post" action="${at("/admin/safe")}" data-ask="공개 화면에서 내릴까요?"><input type="hidden" name="key" value="${k.key}"><input type="hidden" name="off" value="1"><button class="btn red mini">내리기</button></form>` : ""}</section>`; })}` });
}
const dateOf = (f: FormData, k: string, what: string) => { const v = clean(f.get(k)); if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) stop(`${what} 확인해 주세요.`); return v; };
async function adminSafePost(c: C) {
  const f = c.form!, k = HOOKS.find((x) => x.key === f.get("key"))?.key ?? stop("어떤 증권인지 알 수 없습니다."), key = `safe_${k}`, old = (await safeNow())[k as "bond" | "pl"];
  if (f.get("off")) { await sql`delete from honey.settings where k = ${key}`; await drop(old?.img ?? ""); return go("/admin/safe"); }
  const org = text(f, "org", "기관을", 40, 2), no = text(f, "no", "증권번호를", 40, 3), amount = int(f, "amount", "보장 금액을", 10000, 100000000000), from = dateOf(f, "from", "시작하는 날을"), until = dateOf(f, "until", "끝나는 날을");
  if (until < from || until < kst()) stop("끝나는 날이 이미 지났거나 시작보다 빠릅니다."); if (!f.get("masked")) stop("개인정보와 다른 회사 이름을 가렸는지 확인해 주세요.");
  const v: Cert = { org, no, amount, from, until, img: await image(f, "photo", 0, "증권 사진을 올려 주세요.") };
  await sql`insert into honey.settings values (${key}, ${JSON.stringify(v)}) on conflict (k) do update set v = excluded.v`; await drop(old?.img ?? ""); return go("/admin/safe");
}
async function adminBond(c: C, rid: string) {
  const f = c.form!, [r] = await sql`select r.id, b.img from honey.reqs r left join honey.bonds b on b.req_id = r.id where r.id = ${rid} and r.state = any(${LIVE})`; if (!r) stop("짝이 정해진 뒤에 올릴 수 있습니다.");
  const org = text(f, "org", "기관을", 40, 2), no = text(f, "no", "증권번호를", 40, 3), amount = int(f, "amount", "보증 금액을", 10000, 1000000000), until = dateOf(f, "until", "끝나는 날을"), key = await image(f, "photo", 1, "증권 사진을 올려 주세요.");
  await sql`insert into honey.bonds values (${rid}, ${org}, ${no}, ${amount}, ${until}, ${key}, ${kst()}) on conflict (req_id) do update set org = excluded.org, no = excluded.no, amount = excluded.amount, until = excluded.until, img = excluded.img`; await drop(r.img ?? ""); return go("/admin");
}
async function adminPrice(c: C) {
  const o: Record<string, { price: number; pay: number }> = {};
  for (const k of KITS) { const price = int(c.form!, `price_${k.key}`, "회사 값을", 1000, 1000000), pay = int(c.form!, `pay_${k.key}`, "농가 값을", 1000, 1000000); if (pay >= price) stop("농가가 받는 값이 회사가 내는 값보다 작아야 합니다."); o[k.key] = { price, pay }; }
  await sql`insert into honey.settings values ('kits', ${JSON.stringify(o)}) on conflict (k) do update set v = excluded.v`; return go("/admin");
}
async function setPost(c: C) {
  await limit(`set|${c.ip}`, 10); const key = clean(c.form!.get("key")), p = String(c.form!.get("pass") ?? "");
  if (sha(key) !== SET_LINK || (await linkUsed())) return none(); if (p.length < 8) return setPage(key, "비밀번호는 8자 이상으로 정해 주세요.");
  await sql.begin(async (tx) => { for (const [k, v] of [["admin", mkpass(p)], ["link", SET_LINK]]) await tx`insert into honey.settings values (${k}, ${v}) on conflict (k) do update set v = excluded.v`; await tx`delete from honey.sessions where who = 'admin'`; });
  return go("/admin", await login("admin", 30));
}
async function adminIn(c: C) { await limit(`admin|${c.ip}`, 10, 1800); const v = await adminPass(); if (!v || !passOk(String(c.form!.get("pass") ?? "").slice(0, 200), v)) stop("비밀번호가 다릅니다."); return go("/admin", await login("admin", 30)); }

/* ---------- 길잡이 ---------- */
const none = () => page({ title: "없는 화면", status: 404, body: h`<h1>없는 화면입니다</h1><a class="btn line" href="${at("") || "/"}">처음으로</a>` });
async function img(c: C, key: string) {
  const [r] = /^[0-9a-f]{32}\.jpg$/.test(key) ? await sql`select secret, data from honey.images where key = ${key}` : []; if (!r || (r.secret && c.who !== "admin")) return none();
  return new Response(new Uint8Array(r.data), { headers: { "content-type": "image/jpeg", "x-content-type-options": "nosniff", "cache-control": r.secret ? "private, no-store" : "public, max-age=31536000, immutable" } });
}
const ORIGINS = ["https://sangjocheck.co.kr", "https://www.sangjocheck.co.kr", "https://nugahae.vercel.app", ...(process.env.VERCEL ? [] : ["http://localhost:3000"])];

async function route(req: Request): Promise<Response> {
  const url = new URL(req.url), p = url.pathname.replace(/^.*?\/honey(?=\/|$)/, "").replace(/\/$/, ""), s = p.split("/").slice(1), post = req.method === "POST";
  await prepared();
  const token = /(?:^|; )hnyg=([0-9a-f]{48})/.exec(req.headers.get("cookie") ?? "")?.[1] ?? "", who = token ? ((await sql`select who from honey.sessions where token = ${sha(token)} and until > ${Date.now()}`)[0]?.who ?? "") : "";
  const c: C = { url, ip: clientIp(req.headers), who, token, farm: who && who !== "admin" ? (await sql`select * from honey.farms where id = ${who}`)[0] : undefined };
  if (post) {
    if (!ORIGINS.includes(req.headers.get("origin") ?? "")) return none();
    if (+(req.headers.get("content-length") ?? 0) > 45e5) return page({ title: "사진이 큽니다", status: 413, body: h`<h1>사진이 너무 큽니다</h1><p>다른 사진을 골라 주세요.</p>` });
    try { c.form = await req.formData(); } catch { return none(); }
    const again = (f: (m: string) => Response | Promise<Response>, g: () => Promise<Response>) => g().catch((e) => { if (e instanceof Stop) return f(e.message); throw e; });
    const oops = (m: string) => page({ title: "확인해 주세요", status: 400, body: h`<h1>확인해 주세요</h1>${err(m)}` });
    if (p === "/start") return again((m) => start(c, m), () => startPost(c));
    if (s[0] === "r" && s[2] === "cancel") { const r = await byToken(s[1]); if (!r) return none(); await sql`update honey.reqs set state = 'cancel', moved = ${kst()} where id = ${r.id} and state in ('new','seek','match')`; await seekAll(); return go(`/r/${s[1]}`); }
    if (p === "/join") return again((m) => join(c, m), () => joinPost(c));
    if (p === "/login") return again((m) => loginPage(c, m), () => loginPost(c));
    if (p === "/logout") { await sql`delete from honey.sessions where token = ${sha(token)}`; return go("/", `${COOKIE}=; ${TAIL}; Max-Age=0`); }
    if (p === "/admin/login") return again((m) => adminLogin(m), () => adminIn(c));
    if (p === "/admin/set") return again(oops, () => setPost(c));
    if (s[0] === "me") {
      if (!c.farm) return go("/login"); const mine = (m: string) => me(c, m);
      if (p === "/me/check") return again((m) => check(c, m), () => checkPost(c));
      if (p === "/me/edit") return again(mine, () => editPost(c));
      if (p === "/me/leave") return again(mine, () => leavePost(c));
      if (s[1] === "offer") return again(mine, () => offerPost(c, s[2]));
      if (s[1] === "log") return again(mine, () => logPost(c, s[2]));
    }
    if (s[0] === "admin") {
      if (who !== "admin") return go("/admin");
      if (s[1] === "req") return again((m) => admin(m), () => adminReq(c, s[2]));
      if (s[1] === "farm") return again((m) => admin(m), () => adminFarm(c, s[2]));
      if (s[1] === "safe") return again((m) => adminSafe(c, m), () => adminSafePost(c));
      if (s[1] === "bond") return again((m) => admin(m), () => adminBond(c, s[2]));
      if (s[1] === "price") return again((m) => admin(m), () => adminPrice(c));
    }
    return none();
  }
  if (p === "") return home(c);
  if (p === "/start") return start(c);
  if (p === "/farms") return farms(c);
  if (p === "/safe") return safePage(c);
  if (p === "/admin/safe") return who === "admin" ? adminSafe(c) : adminLogin();
  if (s[0] === "farm" && s[1]) return farmPage(c, s[1]);
  if (s[0] === "r" && s[2] === "paper") return paper(s[1]);
  if (s[0] === "r" && s[2] === "bond") { const q = await byToken(s[1]), [b] = q ? await sql`select img from honey.bonds where req_id = ${q.id}` : []; return b ? img({ ...c, who: "admin" }, b.img) : none(); }
  if (s[0] === "r" && s[1] && !s[2]) return status(c, s[1]);
  if (p === "/join") return c.farm ? go("/me") : join(c);
  if (p === "/login") return c.farm ? go("/me") : loginPage(c);
  if (p === "/me" || p === "/me/check") return !c.farm ? go("/login") : p === "/me" ? me(c) : c.farm.state === "wait" ? go("/me") : check(c);
  if (p === "/admin/set") { const k = url.searchParams.get("key") ?? ""; return sha(k) === SET_LINK && !(await linkUsed()) ? setPage(k) : none(); }
  if (p === "/admin") return who === "admin" ? admin() : adminLogin();
  if (s[0] === "img" && s[1]) return img(c, s[1]);
  if (p === "/terms") return terms(PAYS.map((x) => `${x.when} ${x.name} ${x.pct}%`).join(", ")); if (p === "/privacy") return privacy();
  return none();
}
export async function handle(req: Request) {
  try { return await route(req); } catch (e) { console.error("honey", e); return page({ title: "잠시 문제가 생겼습니다", status: 500, body: h`<h1>잠시 문제가 생겼습니다</h1><p>조금 뒤에 다시 열어 주세요.</p>` }); }
}
// 날마다 도는 정리: 지난 로그인, 짝이 안 된 채 1년 지난 신청, 취소된 지 6개월 지난 신청
export async function cleanup() {
  await prepared();
  await sql`delete from honey.sessions where until < ${Date.now()}`;
  await sql`delete from honey.images where key in (select b.img from honey.bonds b join honey.reqs r on r.id = b.req_id where r.state = 'cancel' and r.moved < ${kst(-183)})`;
  await sql`delete from honey.images where key in (select l.img from honey.logs l join honey.reqs r on r.id = l.req_id where (r.state = 'cancel' and r.moved < ${kst(-183)}))`;
  await sql`delete from honey.reqs where (state = 'cancel' and moved < ${kst(-183)}) or (state in ('new','seek') and created < ${kst(-365)})`;
}
