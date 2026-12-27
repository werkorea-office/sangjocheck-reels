import qrcode from './qr.js';
import { ico, CHEV, SAFE, see, caption, spec, cost, shape, TICK, TAG, shareBtn, KIND, isWall, stepper, townOf, HEART, CARD, MIN, stageOf, cityOf, grade, cfg, isSample, pickCard, HO, hoOf, hoLabel, hoSize, face, page, esc, won, SITE, phoneText, err, field, tel, photo, go, row, menu, card, profile, agree, done } from './view.js';
import { CITIES, AREAS, CITY_MIN, byNear, citiesIn, townIn } from './city.js';
import { TERMS, PRIVACY } from './docs.js';

const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const rid = (n = 8) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async (t) => hex(await crypto.subtle.digest('SHA-256', enc.encode(t)));
const now = () => Math.floor(Date.now() / 1000);
const kst = (days = 0) => new Date(Date.now() + 9 * 3600e3 + days * 864e5).toISOString();
const today = () => kst().slice(0, 10);
const same = (a, b) => { if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; };
const FOREVER = '9999-12-31';
// 운영 원칙: 가입비 없음, 판매 수수료 0원. 작품이 구매자에게 보인 날부터 1년은 무료, 그 뒤 연회비 FEE만 원. 한 해 동안 내 링크로 새 구매자가 BRING명 왔거나, 구매 문의(asked)가 없었으면 다음 해도 무료. 해마다 다시 센다
const FEE = 5, nextYear = (d, n = 1) => `${+d.slice(0, 4) + n}${d.slice(4).replace('-02-29', '-02-28')}`;
const BRING = 30;
const FREE = '첫 1년 무료, 판매 수수료 0원';
// 그 해(free에서 1년 전 ~ free)에 내 링크로 처음 온 사람 수. 사지 않아도 센다
const brought = async (c, id, from, end) => +(await c.db.prepare('SELECT COUNT(*) n FROM visits WHERE artist_id = ? AND created >= ? AND created < ?').bind(id, from, end).first()).n;
const seen = (who) => `dnhc=${who}; Path=${cfg.prefix || '/'}; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000`;
const CROWD = 3; // 관심 숫자는 이만큼 모인 뒤에만 보인다
const LIKES = '(SELECT COUNT(*) FROM cheers h WHERE h.work_id = w.id) likes';
const REACH = '<p class="reach-all"><b>시작은 우리 지역, 무대는 전국</b>지역이 열리면 <strong class="good">전국에서 사고 빌릴 수 있습니다.</strong></p>';
const PERK = `<section class="perk"><b>구매자 ${BRING}명을 데려오면<br>연회비가 무료</b><dl><dt>첫 1년</dt><dd>누구나 무료</dd><dt>판매 수수료</dt><dd>0원</dd><dt>둘째 해부터</dt><dd>연 ${FEE}만 원<small>${BRING}명을 데려온 해, 구매 문의가 없던 해는 무료</small></dd></dl><p>내 링크로 작품을 보러 온 분을 셉니다. 사지 않아도 됩니다.</p></section>`;
const seatText = async (c, city) => { const n = (await manned(c))[city] || 0; return stageOf(city) === 'open' || n >= CITY_MIN ? `<strong class="good">${CITIES[city].n}: 열린 지역입니다. 올리면 바로 보입니다.</strong>` : `${CITIES[city].n}: 확인된 작가 ${n}명. <strong class="good">${CITY_MIN}명이 되면 함께 열립니다.</strong>`; };
// 많이 알린 작가가 분야 맨 위로: 최근 30일 동안 내 링크로 처음 온 사람 1명 = 1, 승인된 동료 1명 = 30(초대한 작가와 초대받은 작가 모두)
const SPAN = 30, PAL = 30, TOP = 4, TOP_MIN = 5, since = () => kst(-SPAN).slice(0, 10);
const SCORE = { toString: () => { const d = since(); return `((SELECT COUNT(*) FROM visits s WHERE s.artist_id = a.id AND s.created >= '${d}') + ${PAL} * (SELECT COUNT(*) FROM vouches v JOIN artists g ON g.id = v.artist_id WHERE v.by_id = a.id AND v.state = 'yes' AND g.state = 'on' AND g.opened >= '${d}') + CASE WHEN a.opened >= '${d}' AND EXISTS (SELECT 1 FROM vouches v WHERE v.artist_id = a.id AND v.by_id <> '' AND v.state = 'yes') THEN ${PAL} ELSE 0 END)`; } };
const ranking = async (c, k, r) => (await c.db.prepare(`SELECT a.id, a.name, ${SCORE} score FROM artists a WHERE ${OPEN} AND a.id NOT LIKE 'sample%'${AT(r)} AND EXISTS (SELECT 1 FROM works w WHERE w.artist_id = a.id AND w.state = 'on'${k ? ' AND w.kind = ?' : ''}) ORDER BY score DESC, a.id`).bind(today(), ...(k ? [k] : [])).all()).results.map((x) => ({ ...x, score: +x.score }));
const topWorks = async (c, k, r) => (await Promise.all((await ranking(c, k, r)).filter((x) => x.score >= TOP_MIN).slice(0, TOP).map((x) => c.db.prepare(`SELECT w.*, a.name artist, ${LIKES} FROM works w JOIN artists a ON a.id = w.artist_id WHERE w.artist_id = ? AND w.state = 'on'${k ? ' AND w.kind = ?' : ''} ORDER BY w.created DESC LIMIT 1`).bind(x.id, ...(k ? [k] : [])).first()))).filter(Boolean);
// 한 작가의 지인이 와서 다른 작가의 작품까지 보게 한다. 작가마다 한 점씩, 볼 때마다 섞는다
const others = async (c, id) => {
  // 아무 데나 한 곳을 짚어 거기서부터 꺼낸다(작품 번호는 무작위 글자라 고르게 섞인다)
  const at = rid(6), some = (op) => c.db.prepare(`SELECT w.*, a.name artist FROM works w JOIN artists a ON a.id = w.artist_id WHERE w.live = 1 AND w.state = 'on' AND w.city IN (${c.inTowns}) AND w.artist_id <> ? AND w.id NOT LIKE 'sample%' AND w.id ${op} ? ORDER BY w.id LIMIT 40`).bind(id, at).all().then((r) => r.results);
  c.inTowns = quoted(await openCities(c)); let real = await some('>='); if (real.length < 40) real = [...real, ...await some('<')];
  const mix = (x) => x.map((w) => [Math.random(), w]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), l = [...new Map([...mix(real), ...mix((await samples(c)).filter((w) => w.artist_id !== id && w.state === 'on'))].map((w) => [w.artist_id, w])).values()].slice(0, 4);
  return l.length ? `<h2>다른 작가의 작품도 보세요</h2><div class="grid">${l.map((w) => card(w)).join('')}</div>` : '';
};
// 작가에게 보여주는 핵심: 왜 많이 보내야 하는가
const WHY = `<section class="why"><b>내 지인은 이미<br>내 작품을 갖고 있습니다.<br><em>내 다음 구매자는<br>다른 작가의 지인입니다.</em></b><div><span>내가 보낸 분</span><i></i><span>다른 작가 작품도 봅니다</span></div><div><span>다른 작가가 보낸 분</span><i></i><span>내 작품도 봅니다</span></div><p>작가 30명이 50명씩 보내면 모두 1,500명에게 전하는 셈입니다. 혼자 보내면 50명입니다.</p><p><em>많이 알린 작가는 자기 분야 맨 위에 보입니다.</em> 최근 ${SPAN}일 동안 내 링크로 들어온 사람이 많은 순서로, ${TOP_MIN}명부터 분야마다 ${TOP}명까지 보입니다. 초대한 동료가 확인되면 ${PAL}명으로 셉니다.</p></section>`;
// 구매자에게 보이는 작가. 견본은 시험 운영에서만 보인다
// 열린 지역의 작가만 보인다. 모으는 중인 지역(soon)은 승인된 작가가 CITY_MIN명이 되는 순간 저절로 열린다
const keysOf = (stage) => Object.keys(CITIES).filter((k) => stageOf(k) === stage), quoted = (l) => l.map((k) => `'${k}'`).join(', ');
const CITY_OPEN = { toString: () => { const soon = keysOf('soon'); return `(a.city IN (${quoted(keysOf('open'))})${soon.length ? ` OR a.city IN (SELECT o.city FROM artists o WHERE o.state = 'on' AND o.trust = 1 AND o.city IN (${quoted(soon)}) GROUP BY o.city HAVING COUNT(*) >= ${CITY_MIN})` : ''})`; } };
const manned = async (c) => Object.fromEntries((await c.db.prepare("SELECT city, COUNT(*) n FROM artists WHERE state = 'on' AND trust = 1 AND id NOT LIKE 'sample%' GROUP BY city").all()).results.map((x) => [x.city, +x.n]));
const openCities = async (c) => (c.towns ||= await (async () => { const soon = new Set(keysOf('soon')), n = soon.size ? await manned(c) : {}; return byNear(c.home, Object.keys(CITIES).filter((k) => stageOf(k) === 'open' || (soon.has(k) && n[k] >= CITY_MIN))); })());
// 가입 지역이 많으면 고르게 하지 않고 적은 주소에서 찾는다
const wide = () => joinable().length > 6;
const placeOf = (addr, given) => { const l = citiesIn(addr); if (l.length === 1) return l[0]; if (l.length > 1) { if (l.includes(given)) return given; throw new Bad('이름이 같은 곳이 있습니다. 아래에서 지역을 골라주세요.'); } throw new Bad('시나 군 이름부터 적어주세요. 예) 충주시 연수동'); };
const joinable = () => [...keysOf('open'), ...keysOf('soon')];
// 가까운 지역부터: 우리 지역(마지막에 고른 지역) → 거리가 가까운 순서
const NEAR = (l) => `CASE w.city ${l.map((k, i) => `WHEN '${k}' THEN ${i}`).join(' ')} ELSE 999 END`;
const AT = (r) => (r ? ` AND a.city = '${r}'` : '');
const OPEN = { toString: () => `a.state = 'on' AND a.until >= ? AND ${CITY_OPEN}${cfg.trial ? '' : " AND a.id NOT LIKE 'sample%'"}` };
// ───────── 작품 목록. 작품이 많아져도 전부 훑지 않게, 작품마다 지역(city), 작가가 열려 있는지(live), 좋아요 수(likes)를 적어둔다.
// 이 세 칸은 저장소의 방아쇠(trigger)가 맞춰 두므로 여기서는 읽기만 한다.
// 지역·종류·크기마다 몇 점인지는 한 번에 세어 두고 쓴다. 작품이 BIG점을 넘으면 5분 동안 다시 세지 않는다
const BIG = 20000, KEEP = 300e3; let tally = { at: 0, rows: [], all: 0 };
const counts = async (c) => (c.tally ||= await (async () => {
  if (tally.all >= BIG && Date.now() - tally.at < KEEP) return tally.rows;
  const rows = (await c.db.prepare("SELECT w.city, w.kind, w.ho, w.state, COUNT(*) n, SUM(w.stock) stock FROM works w WHERE w.live = 1 AND w.id NOT LIKE 'sample%' GROUP BY w.city, w.kind, w.ho, w.state").all()).results.map((x) => ({ ...x, ho: +x.ho, n: +x.n, stock: +x.stock }));
  tally = { at: Date.now(), rows, all: rows.reduce((n, x) => n + x.n, 0) }; return rows;
})());
const reals = async (c) => { const t = new Set(await openCities(c)); return (await counts(c)).filter((x) => t.has(x.city)); };
// 견본은 진짜 작품이 올라온 만큼 같은 종류에서 한 점씩 저절로 빠진다. 다 차면 견본은 하나도 보이지 않는다
const samples = async (c) => (c.samples ||= !cfg.trial ? [] : await (async () => {
  const l = (await c.db.prepare(`SELECT w.*, a.name artist, a.visit * a.trust visit FROM works w JOIN artists a ON a.id = w.artist_id WHERE w.id LIKE 'sample%' ORDER BY w.id`).all()).results, real = {};
  for (const x of await reals(c)) if (x.state === 'on') real[x.kind] = (real[x.kind] || 0) + x.n;
  return l.filter((w) => { const k = l.filter((x) => x.kind === w.kind); return k.length - k.indexOf(w) > (real[w.kind] || 0); });
})());

class Bad extends Error {}
const to = (u, cookie) => new Response(null, { status: 303, headers: { location: cfg.prefix + u, ...(cookie ? { 'set-cookie': cookie } : {}) } });

async function passHash(env, pass, salt = rid(16)) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pass + env.PEPPER), 'PBKDF2', false, ['deriveBits']);
  return `${salt}:${hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 20000 }, k, 256))}`;
}
const passOk = async (env, pass, saved) => same(await passHash(env, pass, saved.split(':')[0]), saved);

// 같은 곳에서 너무 많이 시도하면 잠시 막는다
async function limit(c, what, max, sec) {
  const k = await sha(`${what}|${c.env.PEPPER}`);
  const r = await c.db.prepare('INSERT INTO tries VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN tries.until < ?3 THEN 1 ELSE tries.n + 1 END, until = CASE WHEN tries.until < ?3 THEN ?2 ELSE tries.until END RETURNING n').bind(k, now() + sec, now()).first();
  if (r.n > max) throw new Bad('너무 여러 번 시도하셨습니다. 잠시 뒤에 다시 해주세요.');
}
async function login(c, who) {
  const t = rid(24), days = who === 'admin' ? 1 : 90;
  await c.db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').bind(await sha(t), who, now() + days * 86400).run();
  return `dnhg=${t}; Path=${cfg.prefix || '/'}; HttpOnly; Secure; SameSite=Lax; Max-Age=${days * 86400}`;
}

const text = (f, k, name, max, min = 1) => {
  const v = String(f.get(k) ?? '').replace(/\r\n/g, '\n').trim();
  if (v.length < min) throw new Bad(`${name} 적어주세요.`);
  if (v.length > max) throw new Bad(`${name} ${max}자 안으로 적어주세요.`);
  return v;
};
const phone = (f) => { const p = String(f.get('phone') ?? '').replace(/\D/g, ''); if (!/^01\d{8,9}$/.test(p)) throw new Bad('휴대전화 번호를 끝까지 적어주세요.'); return p; };
const price = (f, k = 'won') => { const n = +String(f.get(k) ?? '').replace(/\D/g, ''); if (!(n >= 1 && n <= 99999)) throw new Bad('가격을 만 원 단위 숫자로 적어주세요.'); return n; };
const saw = (f) => { if (!f.get('see')) throw new Bad('실물을 보고 결정하신다는 칸을 눌러주세요.'); };
const consent = (f) => { if (!f.get('agree')) throw new Bad('개인정보 수집에 동의해 주세요.'); };

// JPEG에서 찍은 곳과 때가 담긴 칸을 뺀다
const plain = (b) => {
  const out = [b.subarray(0, 2)]; let i = 2;
  while (i + 4 <= b.length && b[i] === 0xff && b[i + 1] !== 0xda) { const n = 2 + (b[i + 2] << 8 | b[i + 3]), k = b[i + 1]; if (!((k >= 0xe1 && k <= 0xed) || k === 0xef || k === 0xfe)) out.push(b.subarray(i, i + n)); i += n; }
  out.push(b.subarray(i)); const a = new Uint8Array(out.reduce((n, x) => n + x.length, 0)); let at = 0; for (const x of out) { a.set(x, at); at += x.length; } return a;
};
async function saveImage(c, file, pre = '') {
  if (!file || typeof file === 'string' || !file.size) return '';
  if (file.size > 6e6) throw new Bad('사진이 너무 큽니다. 다른 사진을 골라주세요.');
  const b = new Uint8Array(await file.arrayBuffer());
  const type = b[0] === 0xff && b[1] === 0xd8 ? 'jpeg' : b[0] === 0x89 && b[1] === 0x50 ? 'png' : b[0] === 0x52 && b[8] === 0x57 && b[9] === 0x45 ? 'webp' : '';
  if (!type) throw new Bad('사진 파일만 올릴 수 있습니다.');
  if (pre && type !== 'jpeg') throw new Bad('사진을 다시 골라주세요.');
  const key = `${pre}${rid(12)}.${type}`;
  await c.env.IMAGES.put(key, pre ? plain(b) : b, { httpMetadata: { contentType: `image/${type}` } });
  return key;
}
const dropImage = async (c, key) => {
  if (key && !(await c.db.prepare('SELECT 1 FROM deals WHERE img = ?').bind(key).first())) await c.env.IMAGES.delete(key);
};
const worksOf = async (c, id) => (await c.db.prepare(`SELECT w.*, ${LIKES} FROM works w WHERE w.artist_id = ? ORDER BY w.created DESC`).bind(id).all()).results;
const openWork = (c, id) => c.db.prepare(`SELECT w.*, a.name artist, a.photo aphoto, a.intro, a.trust, a.visit * a.trust visit, a.post * a.trust post, a.show_phone, a.phone, a.town, a.city, a.home, ${LIKES} FROM works w JOIN artists a ON a.id = w.artist_id WHERE w.id = ? AND ${OPEN}`).bind(id, today()).first();

const R = [];
const on = (method, path, fn) => R.push([method, new RegExp(`^${path.replace(/:\w+/g, '([\\w-]+)')}$`), fn]);
// 구매자 정보는 서버가 아니라 그 휴대폰의 쿠키에만 둔다. 구매 양식을 저절로 채우는 데만 쓴다
const INFO = ['name', 'phone', 'place'], FILLS = { '/art/:id/ask': { name: 'name', phone: 'phone', place: 'place' }, '/shop/ask': { phone: 'phone' }, '/wall': { phone: 'phone', where: 'place' }, '/ask': { phone: 'phone' } };
const infoOf = (req) => { try { const m = /(?:^|; )dnhb=([\w-]{1,600})/.exec(req.headers.get('cookie') || ''), o = m ? JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), (x) => x.charCodeAt(0)))) : {}; return Object.fromEntries(INFO.map((k) => [k, String(o[k] ?? '').slice(0, 20)])); } catch { return { name: '', phone: '', place: '' }; } };
const infoCookie = (o) => { const has = INFO.some((k) => o[k]), v = has ? btoa(String.fromCharCode(...enc.encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '') : ''; return `dnhb=${v}; Path=${cfg.prefix || '/'}; HttpOnly; Secure; SameSite=Lax; Max-Age=${has ? 31536000 : 0}`; };
const filled = (c, path) => Object.fromEntries(Object.entries(FILLS[path] || {}).map(([to, from]) => [to, from === 'phone' ? phoneText(c.info.phone) : c.info[from]]));
// 양식 하나 = 보여주기와 받기 한 쌍. 잘못 적으면 적은 내용을 그대로 두고 알려준다.
const form = (path, show, save) => {
  on('GET', path, (c, ...p) => show(c, filled(c, path), '', ...p));
  on('POST', path, async (c, ...p) => {
    const f = await c.req.formData();
    try { return await save(c, f, ...p); } catch (e) { if (!(e instanceof Bad)) throw e; return show(c, Object.fromEntries([...f].filter(([, v]) => typeof v === 'string')), e.message, ...p); }
  });
};

// ───────── 구매자
// 작품을 살 마음이 아니라 계기에서 시작한다. pick: 먼저 보여줄 작품, sort: 순서
const DAYS = {
  wall: { icon: 'art', t: '벽이 허전해요', s: '작은 한 점부터', h: '벽에 걸어보세요', pick: (w) => w.ho > 0 && w.ho <= 20, sort: (a, b) => a.won - b.won },
  move: { icon: 'home', t: '이사했어요', s: '거실에 걸 작품', h: '새 거실에 걸어보세요', pick: (w) => w.w >= 60, sort: (a, b) => a.w - b.w },
  open: { icon: 'shop', t: '개업해요', s: '<strong class="good">달마다 빌려도</strong> 돼요', h: '가게에 걸어보세요', pick: (w) => w.rent > 0, sort: (a, b) => a.rent - b.rent },
  gift: { icon: 'gift', t: '선물해요', s: '작가가 만든 선물', h: '얼마쯤<br>생각하세요?' },
};
// 망설이는 이유마다 바로 아래에서 답한다
const WORRY = `<section class="worry"><h2>이런 걱정, 하셨죠?</h2>${[['그림을 잘 몰라요', '몰라도 됩니다. <strong class="good">자꾸 눈이 가는 작품</strong>이 나에게 맞는 작품입니다.'], ['비싸게 사는 건 아닐까요?', '작가가 정한 값 그대로입니다. 직거래라서 <strong class="good">중간 수수료가 없습니다.</strong>'], ['집에 안 어울리면요?', '내 벽 사진에 먼저 걸어보고, <strong class="good">가족에게 보내 물어보세요.</strong>'], ['만났다가 안 사면 미안해요', '괜찮습니다. <strong class="good">안 사셔도 됩니다.</strong> 작가들도 알고 있습니다. 전화번호 없이 물어볼 수도 있습니다.'], ['먼 지역 작가의 작품은요?', '<strong class="good">“택배로 걸어보기”</strong>가 있는 작품은 받아서 7일 걸어보고 결정하세요. 없으면 어떻게 전할지 작가와 정하세요. <strong class="hot">실물을 보기 전에는 돈을 보내지 마세요.</strong>'], ['고민하다 놓치면요?', '한 점뿐인 작품은 <strong class="good">3일 동안 먼저 보실 수 있습니다.</strong> 무료입니다.']].map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</section>`;
// 벽에 걸어보는 자리. 작품이 여럿이면 옆으로 넘겨가며 걸어본다
const wallBox = (c, l, scene = '', o = {}) => {
  const x = l.map((w) => ({ img: `${cfg.prefix}/img/${w.img}`, w: +w.w || 60, h: +w.h || 0, title: w.title, by: w.artist, won: o.plain ? esc(w.size) : scene === 'shop' && w.rent ? `빌리면 월 ${won(w.rent)}` : `${won(w.won)}${plans(w).length ? ` · 나눠 내면 월 ${cash(plans(w).at(-1).each)}` : ''}`, text: `이 작품 우리 벽에 어때요? ${w.artist} 작가의 ‘${w.title}’, ${won(w.won)}`, url: `${c.base}/art/${w.id}`, go: `${cfg.prefix}/${scene === 'shop' && w.rent ? 'shop' : 'art'}/${w.id}`, home: atHome(w) ? `${cfg.prefix}/art/${w.id}/ask?at=home` : '', id: w.id, x: w.x === undefined ? undefined : +w.x, y: w.y === undefined ? undefined : +w.y, note: w.note || '' })), a = x[0], one = l.length < 2 && !o.bg, tip = o.pick ? '' : o.bg || o.room ? `<a class="go" data-home href="${esc(a.home.slice(cfg.prefix.length)) || '/'}" ${a.home ? '' : 'hidden'}><span>우리 집에 진짜 걸어보기<small>작가가 들고 갑니다 · 안 사면 도로 가져갑니다</small></span></a><a class="go line" data-go href="${esc(a.go.slice(cfg.prefix.length))}">이 작품 자세히 보기</a>` : `<a class="go" data-go href="${esc(a.go.slice(cfg.prefix.length))}">이 작품 자세히 보기</a>`;
  return `<canvas class="wall" width="1080" height="1080" data-scene="${scene}" ${o.bg ? `data-bg="${cfg.prefix}${o.bg}" data-span="${o.span}"` : ''} data-list="${esc(JSON.stringify(x))}" role="img" aria-label="벽에 걸어본 모습"></canvas>${one ? '' : `<div class="turn ${l.length < 2 ? 'solo' : ''}"><button type="button" data-turn="-1" aria-label="앞 작품"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><p aria-live="polite"><b data-cap="title">${esc(a.title)}</b><small><span data-cap="by">${esc(a.by)}</span> · <span data-cap="won">${a.won}</span></small></p><button type="button" data-turn="1" aria-label="다음 작품"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div>${(o.bg || o.room) && !o.pick ? `<p class="word" data-cap="note">${esc(a.note)}</p>` : ''}${tip}`}
${o.bg || o.room ? (o.pick ? '' : `<button type="button" class="go line" data-wallsend>가족에게 보내 물어보기</button>`) : `<label class="span" hidden>사진에 보이는 벽의 가로 길이 <b>약 3m</b><input type="range" min="100" max="700" step="10" value="300" data-span aria-label="벽의 가로 길이"><small>작품이 너무 커 보이면 오른쪽으로 미세요</small></label>
<label class="go ${l.length > 1 ? 'line' : ''}"><input type="file" accept="image/*" data-wall hidden>내 벽 사진으로 보기</label><button type="button" class="go dark" data-wallsend>가족에게 보내 물어보기</button><p class="sub">벽 사진은 <strong class="good">이 휴대폰 안에서만</strong> 쓰고 한점에 보내지 않습니다. 크기는 어림한 모습이니 꼭 실물을 보고 결정하세요.</p>`}`;
};
const GIFT = [[10, '10만 원까지'], [30, '30만 원까지'], [100, '100만 원까지'], [0, '상관없어요']];
on('GET', '/for/:k', async (c, k) => {
  const d = Object.hasOwn(DAYS, k) && DAYS[k]; if (!d) return missing(c);
  const { list: results } = await listing(c, true, [], 1, 200, '');
  const real = results.filter((w) => !isSample(w.id)), pool = real.length >= 4 ? real : results, about = { title: d.t, back: '/', index: true, url: `${c.base}/for/${k}`, desc: '사지 않아도 됩니다. 우리지역 작가의 작품을 내 벽에 먼저 걸어보세요.' };
  const none = `<p>아직 맞는 작품이 없습니다. 원하는 작품을 작가에게 부탁해 보세요.</p>${row('/ask', '작품 부탁하기', '작가들이 값과 날짜를 답합니다')}`;
  if (k === 'gift') {
    const b = c.url.searchParams.get('b'), top = GIFT.find(([n]) => String(n) === b), l = pool.filter((w) => !top?.[0] || w.won <= top[0]).sort((x, y) => (top?.[0] ? y.won - x.won : x.won - y.won)).slice(0, 20);
    return page({ ...about, wide: true, body: `<div class="col"><h1>${top ? '이런 선물은<br>어떠세요?' : d.h}</h1><p class="sub">공장에서 찍은 물건이 아니라 <strong class="good">작가가 만든 작품입니다.</strong></p><nav class="kinds" aria-label="값으로 고르기">${GIFT.map(([n, t]) => `<a class="chip" href="/for/gift?b=${n}" ${top?.[0] === n ? 'aria-current="true"' : ''}>${t}</a>`).join('')}</nav></div>${l.length ? `<div class="grid">${l.map((w) => card(w)).join('')}</div>` : none}${row('/ask', '받는 분께 맞춰 만들어 드려요', '초상화, 이름 새긴 그릇, 가훈 글씨')}${WORRY}` });
  }
  const hang = pool.filter((w) => isWall(w.kind) && +w.w > 0), fit = hang.filter(d.pick).sort((x, y) => (y.kind === 'paint') - (x.kind === 'paint') || d.sort(x, y)), l = (fit.length > 1 ? fit : hang).slice(0, 12);
  return page({ ...about, nav: false, body: `<div><h1>${d.h}</h1><p class="sub">사지 않아도 됩니다. 손으로 끌어 옮겨보세요.</p></div>${l.length ? wallBox(c, l, k === 'open' ? 'shop' : '') : none}${row('/wall', '작가에게 골라달라고 하기', '벽 사진만 보내면 작품을 걸어 보여드립니다')}${k === 'open' ? row('/space', '고르기부터 바꾸기까지 맡기기', `가게 벽 구독, 월 ${PLANS[0][1]}만 원부터`) : ''}${k === 'open' ? row('/shop', '여러 점 한꺼번에 고르기', '크기와 수를 정하고 빌리거나 사기') : row('/art', '다른 작품 모두 보기')}${WORRY}` });
});
on('GET', '/', async (c) => { const my = await myWall(c), n = await wallCount(c); return page({ home: true, me: c.artist, index: true, open: true, url: c.base + '/', img: c.base + '/share.jpg?v=6', body: `<div class="wall"><picture><source media="(min-width:860px)" srcset="/home-wide.jpg?v=3"><source media="(min-height:690px)" srcset="/home-tall.jpg?v=3"><img src="/home.jpg?v=3" alt="동네 미술장터에서 작가가 자기 그림을 구매자에게 직접 건네고, 이웃들이 도자기와 조각을 구경하는 모습"></picture></div><div class="sheet"><p class="kick">작가와 구매자가 직접 만나는 곳</p><h1>구매자세요, 작가세요?</h1><nav class="ask2" aria-label="누구신가요"><a href="/buy"><i aria-hidden="true">${ico('home')}</i><b>구매자예요</b><small>사거나 빌립니다<br>사기 전에 걸어봅니다</small></a><a href="${c.artist ? '/me' : '/sell'}"><i aria-hidden="true">${ico('brush')}</i><b>작가예요</b><small>${c.artist ? '내 작품과 연락 보기' : n >= CROWD ? `벽 ${n}곳이 기다립니다<br>첫 1년 무료` : '내 작품을 팝니다<br>첫 1년은 무료입니다'}</small></a></nav>${my ? `<a class="mine" href="/wall/${my.id}">내 벽 보러 가기 · ${+my.n ? `작품 ${my.n}점이 걸렸습니다` : '작가들에게 보여주고 있습니다'}</a>` : ''}</div>` }); });

// 고른 크기들: ?ho=10&ho=20. 있는 크기만 보여주므로 골랐는데 비는 일이 없다.
const picked = (c) => [...new Set(c.url.searchParams.getAll('ho').filter((x) => /^-?\d{1,3}$/.test(x)).map(Number))].slice(0, 30);
const query = (hos, p, k, r, s) => { const q = [...(s ? ['s=like'] : []), ...(r ? [`r=${r}`] : []), ...(k ? [`k=${k}`] : []), ...hos.map((h) => `ho=${h}`), ...(p > 1 ? [`p=${p}`] : [])].join('&'); return q ? `?${q}` : ''; };
const seen1 = async (c, r) => [...await reals(c), ...(await samples(c)).map((w) => ({ city: w.city, kind: w.kind, ho: +w.ho, state: w.state, n: 1, stock: +w.stock }))].filter((x) => !r || x.city === r);
const sizesOf = async (c, k, r) => { const m = new Map(); for (const x of await seen1(c, r)) if (x.state === 'on' && (k ? x.kind === k : isWall(x.kind))) m.set(x.ho, (m.get(x.ho) || 0) + x.n); return [...m].map(([ho, n]) => ({ ho, n })).sort((a, b) => (a.ho < 0 ? 999 : a.ho) - (b.ho < 0 ? 999 : b.ho)); };
const PUT = Object.keys(KIND).filter((k) => !isWall(k));
const nameOf = (x) => KIND[x] || hoLabel(x);
const putsOf = async (c) => { const m = new Map(); for (const x of await seen1(c)) if (x.state === 'on' && !isWall(x.kind)) m.set(x.kind, (m.get(x.kind) || 0) + x.stock); return [...m].map(([ho, n]) => ({ ho, n })).sort((a, b) => PUT.indexOf(a.ho) - PUT.indexOf(b.ho)); };
const WALL_FIRST = "CASE WHEN w.kind IN ('paint', 'photo', 'letter') THEN 0 ELSE 1 END";
// 순서: 파는 작품 → 팔린 작품 → 견본. 그 안에서 가까운 지역부터. like면 좋아요가 있는 작품이 먼저
// 앞에서 몇 점인지 이미 세어 두었으므로, 이번 쪽에 걸리는 지역의 작품만 꺼낸다
async function listing(c, open, want, p, n, k, skip = [], r = '', like = false) {
  const hos = want.filter((x) => typeof x === 'number'), puts = want.filter((x) => typeof x === 'string'), marks = (l) => l.map(() => '?').join(', ');
  const fits = (x) => (!k || x.kind === k) && (!want.length || (isWall(x.kind) && hos.includes(+x.ho)) || puts.includes(x.kind)) && (!r || x.city === r);
  const any = [...(hos.length ? [`(w.kind IN ('paint', 'photo', 'letter') AND w.ho IN (${marks(hos)}))`] : []), ...(puts.length ? [`w.kind IN (${marks(puts)})`] : [])];
  const where = `${k ? ' AND w.kind = ?' : ''}${any.length ? ` AND (${any.join(' OR ')})` : ''}${skip.length ? ` AND w.id NOT IN (${marks(skip)})` : ''} AND w.id NOT LIKE 'sample%'`, args = [...(k ? [k] : []), ...hos, ...puts, ...skip.map((w) => w.id)];
  const towns = byNear(c.home, await openCities(c)).filter((x) => !r || x === r), rows = (await counts(c)).filter(fits), out = []; let from = (p - 1) * n, need = n + 1;
  const pull = async (state, cities, extra, order, off) => { if (!cities.length || need <= 0) return []; const l = (await c.db.prepare(`SELECT w.*, a.name artist FROM works w JOIN artists a ON a.id = w.artist_id WHERE w.live = 1 AND w.state = ? AND w.city IN (${quoted(cities)})${extra}${where} ORDER BY ${order} LIMIT ${need} OFFSET ${off}`).bind(state, ...args).all()).results; need -= l.length; out.push(...l); return l; };
  for (const state of open ? ['on'] : ['on', 'sold']) {
    if (need <= 0) break; let extra = '', has = Object.fromEntries(towns.map((x) => [x, 0]));
    for (const x of rows) if (x.state === state && x.city in has) has[x.city] += x.n; for (const w of skip) if (w.state === state && fits(w) && w.city in has) has[w.city]--;
    if (like) {
      const liked = Object.fromEntries((await c.db.prepare(`SELECT w.city, COUNT(*) n FROM works w WHERE w.live = 1 AND w.likes > 0 AND w.state = ? AND w.city IN (${quoted(towns)})${where} GROUP BY w.city`).bind(state, ...args).all()).results.map((x) => [x.city, +x.n])), all = Object.values(liked).reduce((a, b) => a + b, 0);
      if (from < all) { await pull(state, towns, ' AND w.likes > 0', `w.likes DESC, ${NEAR(towns)}, w.created DESC, w.id`, from); from = 0; } else from -= all;
      extra = ' AND w.likes = 0'; for (const x of towns) has[x] -= liked[x] || 0;
    }
    if (need <= 0) break;
    const l = []; let before = 0, first = -1; for (const x of towns) { if (has[x] <= 0) continue; if (before + has[x] > from && before < from + need) { if (first < 0) first = before; l.push(x); } before += has[x]; }
    if (l.length) { await pull(state, l, extra, `${NEAR(l)}, ${WALL_FIRST}, w.created DESC, w.id`, from - first); from = 0; } else from = Math.max(0, from - before);
  }
  if (need > 0) out.push(...(await samples(c)).filter((w) => fits(w) && !skip.some((x) => x.id === w.id)).sort((a, b) => (like ? b.likes - a.likes : 0) || isWall(b.kind) - isWall(a.kind) || (a.created < b.created ? 1 : -1)).slice(from, from + need));
  return { list: out.slice(0, n), more: out.length > n };
}
const chips = (sizes, hos, k, r, s) => (sizes.length > 1 ? `<nav class="chips" aria-label="크기로 고르기 (여러 개 고를 수 있습니다)"><a class="chip" href="/art${query([], 1, k, r, s)}" ${hos.length ? '' : 'aria-current="true"'}>모두<small>전체 크기</small></a>${[...sizes].sort((a, b) => hos.includes(b.ho) - hos.includes(a.ho)).map((x) => { const on = hos.includes(x.ho); return `<a class="chip" href="/art${query(on ? hos.filter((h) => h !== x.ho) : [...hos, x.ho], 1, k, r, s)}" ${on ? 'aria-current="true"' : ''}>${hoLabel(x.ho)}<small>${hoSize(x.ho) || '&nbsp;'}</small></a>`; }).join('')}</nav>` : '');
const kindsOf = async (c, r) => { const has = new Set((await seen1(c, r)).map((x) => x.kind)); return Object.keys(KIND).filter((k) => has.has(k)); };
const kindNav = (kinds, k, r, s) => (kinds.length > 1 ? `<nav class="kinds" aria-label="종류로 고르기">${[['', '모두'], ...kinds.map((x) => [x, KIND[x]])].map(([x, t]) => `<a class="chip" href="/art${query([], 1, x, r, s)}" ${x === k ? 'aria-current="true"' : ''}>${t}</a>`).join('')}</nav>` : '');
const tabs = (artist) => `<nav class="tabs" aria-label="보는 방법"><a href="/art" ${artist ? '' : 'aria-current="page"'}>작품 보기</a><a href="/artists" ${artist ? 'aria-current="page"' : ''}>작가로 찾기</a></nav>`;
// 열린 지역이 둘이 넘으면 지역 단추가 나온다. 고른 지역은 기억해 두고 다음에 먼저 보여준다
// 순서: 가까운 지역부터, 또는 지역을 가리지 않고 좋아요가 많은 작품부터
const sortNav = (hos, k, r, s) => `<nav class="kinds soft half" aria-label="보여주는 순서"><a class="chip" href="/art${query(hos, 1, k, r)}" ${s ? '' : 'aria-current="true"'}>가까운 지역부터</a><a class="chip" href="/art${query(hos, 1, k, r, 1)}" ${s ? 'aria-current="true"' : ''}>${HEART}좋아요 많은 순</a></nav>`;
const cityNav = (l, r, s) => {
  if (l.length < 2) return '';
  // 지역이 많아지면 고른 지역과 가까운 몇 곳만 보이고, 나머지는 도별로 펼쳐 본다
  const chip = (x, t) => `<a class="chip" href="/art${(x || s ? query([], 1, '', x, s) : '?r=all')}" ${x === r ? 'aria-current="true"' : ''}>${t}</a>`, many = l.length > 8, near = many ? [...(r ? [r] : []), ...l.filter((x) => x !== r)].slice(0, 3) : l;
  return `<nav class="kinds" aria-label="지역으로 고르기">${[['', '모든 지역'], ...near.map((x) => [x, CITIES[x].n])].map(([x, t]) => chip(x, t)).join('')}</nav>${many ? `<details class="more towns"><summary>다른 지역 고르기 (${l.length}곳)</summary><div>${AREAS.map((g) => [g, l.filter((x) => CITIES[x].area === g).sort((a, b) => CITIES[a].n.localeCompare(CITIES[b].n, 'ko'))]).filter(([, x]) => x.length).map(([g, x]) => `<b>${g}</b><nav class="kinds" aria-label="${g}">${x.map((k) => chip(k, CITIES[k].n)).join('')}</nav>`).join('')}</div></details>` : ''}`;
};
const pageNo = (c) => Math.max(1, Math.min(500, +c.url.searchParams.get('p') || 1));

on('GET', '/art', async (c) => {
  const p = pageNo(c), hos = picked(c), towns = await openCities(c), at = c.url.searchParams.get('r'), r = towns.length > 1 && towns.includes(at) ? at : ''; if (r) c.home = r;
  const kinds = await kindsOf(c, r), ask = c.url.searchParams.get('k') || '', k = kinds.includes(ask) ? ask : '', like = c.url.searchParams.get('s') === 'like';
  // 크기는 벽에 거는 작품 한 종류를 골랐을 때만 묻는다
  const by = k || (kinds.length === 1 ? kinds[0] : ''), top = hos.length || like ? [] : await topWorks(c, k, c.home), [sizes, { list, more }] = await Promise.all([isWall(by) ? sizesOf(c, by, r) : [], listing(c, false, hos, p, 24, k, top, r, like)]), lead = like && list.length ? `<div><h2>${r ? CITIES[r].n : '전국'}에서 좋아요가 많은 작품</h2><p class="sub">${list.some((w) => +w.likes) ? '마음에 든 사람이 많은 순서입니다. 작품을 평가한 순위가 아닙니다.' : '아직 좋아요를 모으는 중입니다. 마음에 드는 작품에 먼저 눌러주세요.'}</p></div>` : p === 1 && top.length ? `<h2>${towns.length > 1 ? `${CITIES[c.home].n}에서 ` : ''}한점을 많이 알린 작가</h2><p class="sub">작가가 보낸 링크로 온 사람이 많은 순서입니다. 작품을 평가한 순위가 아닙니다.</p><div class="grid">${top.map((w) => card(w)).join('')}</div>${list.length ? '<h2>새로 올라온 작품</h2>' : ''}` : '';
  return page({ cookie: at ? `dnhr=${r || 'all'}; Path=${cfg.prefix || '/'}; HttpOnly; Secure; SameSite=Lax; Max-Age=15552000` : '', title: k ? `${KIND[k]} 고르기` : '작품 고르기', wide: true, back: p > 1 ? `/art${query(hos, p - 1, k, r, like)}` : '/', step: '1 / 3', index: p === 1 && !hos.length && !like, url: c.base + '/art' + query([], 1, k, r), body: list.length || lead ? `<h1>마음에 드는 작품을 눌러주세요</h1>${tabs(false)}${sortNav(hos, k, r, like)}${cityNav(towns, r, like)}${kindNav(kinds, k, r, like)}${chips(sizes, hos, k, r, like)}${lead}<div class="grid">${list.map((w) => card(towns.length > 1 ? { ...w, at: CITIES[w.city].n } : w)).join('')}</div>${more ? `<a class="pick" href="/art${query(hos, p + 1, k, r, like)}"><span>작품 더 보기</span><span>→</span></a>` : ''}<a class="text" href="${cityPath(k, c.home)}">${aboutOf(c.home, k)[0]} 안내</a>` : hos.length || p > 1 ? `<h1>고르신 크기의 작품이 모두 나갔습니다</h1><a class="go" href="/art">모든 작품 보기</a>` : `<h1>첫 전시를 준비하고 있습니다</h1><p>곧 우리지역 작가의 작품이 올라옵니다.</p><a class="go dark" href="/">처음으로</a>` });
});
// 검색에서 찾아오는 화면: 지역 + 종류. 진짜 작품이 있을 때만 검색에 알린다
const ABOUT = {
  '': ['{c} 작가의 작품', '{c}에서 활동하는 작가들이 직접 올린 그림, 사진, 서예, 도자기, 공예, 조각입니다. 화랑이나 중간 상인을 거치지 않고 작가에게 바로 삽니다.'],
  paint: ['{c} 그림, 작가에게 직접 사기', '{c} 작가가 그린 원화입니다. 거실에 어울리는 큰 그림부터 선물하기 좋은 작은 그림까지 호수별로 고를 수 있습니다.'],
  photo: ['{c} 사진작가의 작품', '{c}의 풍경과 동네를 담은 사진 작품입니다. 벽 크기에 맞춰 고를 수 있습니다.'],
  letter: ['{c} 서예와 캘리그라피 작품', '붓으로 쓴 글씨를 작가에게 직접 삽니다. 가훈이나 개업 선물을 찾으신다면 원하는 글귀를 작가에게 물어보세요.'],
  pottery: ['{c} 도자기, 작가에게 직접 사기', '{c} 작가가 빚은 달항아리, 찻잔, 그릇입니다. 같은 것을 여러 점 만드는 작품은 필요한 수량만큼 고를 수 있습니다.'],
  craft: ['{c} 공예 작품', '나무, 천, 가죽, 금속으로 만든 손작업입니다. 하나씩 만들기 때문에 무늬와 크기가 조금씩 다릅니다.'],
  statue: ['{c} 조각 작품', '책상에 놓는 작은 조각부터 가게 입구에 두는 큰 조각까지 있습니다.'],
  rent: ['{c} 그림과 도자기 임대, 가게와 사무실', '카페, 식당, 병원, 사무실에 둘 지역 작가의 원작을 달마다 빌립니다. 값은 작가가 정하고 모두 작가에게 갑니다.'],
};
const aboutOf = (at, k) => ABOUT[k].map((t) => t.replaceAll('{c}', CITIES[at].n));
const mark = (db, id) => db.prepare('UPDATE artists SET asked = ? WHERE id = ?').bind(today(), id);
// 무료 기간: 작품이 보이기 시작한 날 1년을 주고, 끝난 해에 구매자를 BRING명 데려왔거나 문의가 없었으면 한 해를 더 준다. free가 지났는데 그대로면 연회비를 받을 때가 된 작가다
const setFree = async (c) => {
  const n = await manned(c), d = today();
  for (const a of (await c.db.prepare("SELECT id, city, free, asked FROM artists WHERE state = 'on' AND free < ? AND id NOT LIKE 'sample%'").bind(d).all()).results) {
    let to = a.free; if (!to) { if (stageOf(a.city) === 'open' || (n[a.city] || 0) >= CITY_MIN) to = nextYear(d); } else while (to < d && (a.asked < nextYear(to, -1) || await brought(c, a.id, nextYear(to, -1), to) >= BRING)) to = nextYear(to);
    if (to !== a.free) await c.db.prepare('UPDATE artists SET free = ? WHERE id = ?').bind(to, a.id).run();
  }
};
const cityPath = (k, at = 'chungju') => `/${at}${k ? `/${k}` : ''}`;
const city = async (c, at, k = '') => {
  if (!Object.hasOwn(ABOUT, k) || !(await openCities(c)).includes(at)) return missing(c);
  const CN = CITIES[at].n;
  const { list } = await listing(c, true, [], 1, k === 'rent' ? 60 : 12, KIND[k] ? k : '', [], at), works = (k === 'rent' ? list.filter((w) => w.rent > 0) : list).slice(0, 12), real = works.some((w) => !isSample(w.id)), [t, d] = aboutOf(at, k), rent = k === 'rent';
  const who = [...new Map(works.map((w) => [w.artist_id, w.artist]))];
  const faq = [['수수료가 있나요?', '작가와 만나 직접 거래하면 없습니다. 작가가 정한 값 그대로 작가에게 갑니다.'], ...(rent ? [['얼마 동안 빌리나요?', '작가와 가게가 직접 정합니다. 기간, 보증금, 파손 때 물어줄 금액을 임대 약속서에 적습니다.'], ['빌려 쓰다 살 수 있나요?', '네. 작품에 따라 그동안 낸 임대료를 작품값에서 빼드립니다.']] : [['실물을 볼 수 있나요?', '꼭 보셔야 합니다. 구매 문의를 남기시면 작가가 전화드려 만날 약속을 잡습니다. 작품을 보기 전에는 돈을 보내지 마세요.']]), ['저도 작품을 올릴 수 있나요?', `${CN}에서 활동하는 작가면 누구나 신청할 수 있습니다. 동료 작가의 확인과 전화 확인을 거쳐 공개합니다.`]];
  return page({ title: t, wide: true, back: '/', index: real, url: c.base + cityPath(k, at), desc: d, img: works[0] && `${c.base}/img/${works[0].img}`, ld: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }, body: `<div class="col"><h1>${t}</h1><p>${d}</p></div>${works.length ? `<div class="grid">${works.map((w) => card(w, rent ? `/shop/${w.id}` : undefined, rent)).join('')}</div>` : `<p class="note"><b>아직 올라온 작품이 없습니다.</b> 작가 확인이 끝나는 대로 보입니다.</p>`}<a class="go" href="${rent ? '/shop' : `/art${query([], 1, KIND[k] ? k : '', (await openCities(c)).length > 1 ? at : '')}`}">${rent ? '우리 가게에 맞는 작품 고르기' : '모두 보기'}</a>${who.length ? `<h2>작가</h2><div class="kinds">${who.map(([id, n]) => `<a class="chip" href="/artist/${id}">${esc(n)}</a>`).join('')}</div>` : ''}<h2>자주 묻는 것</h2><div class="col doc">${faq.map(([q, a]) => `<div><b>${q}</b><p>${a}</p></div>`).join('')}</div><h2>${CN}의 다른 작품</h2><nav class="kinds" aria-label="${CN}의 다른 작품">${Object.keys(ABOUT).filter((x) => x !== k).map((x) => `<a class="chip" href="${cityPath(x, at)}">${x === 'rent' ? '임대' : KIND[x] || '모두'}</a>`).join('')}</nav>` });
};
const ANY_CITY = `/(${Object.keys(CITIES).join('|')})`; on('GET', ANY_CITY, (c, at) => city(c, at)); on('GET', `${ANY_CITY}/:k`, (c, at, k) => city(c, at, k));
on('GET', '/artists', async (c) => {
  const q = (c.url.searchParams.get('q') || '').trim().slice(0, 20), like = `%${q.toLowerCase().replace(/\s+/g, '').replace(/[\\%_]/g, '\\$&')}%`;
  const { results } = await c.db.prepare(`SELECT a.id, a.name, a.photo, a.town, a.city, (SELECT COUNT(*) FROM works WHERE artist_id = a.id) n FROM artists a WHERE ${OPEN} AND (a.id NOT LIKE 'sample%' OR a.id IN (${quoted(['', ...new Set((await samples(c)).map((w) => w.artist_id))])})) AND LOWER(REPLACE(a.name, ' ', '')) LIKE ? ESCAPE '\\' ORDER BY CASE WHEN a.id LIKE 'sample%' THEN 1 ELSE 0 END, a.name LIMIT 200`).bind(today(), like).all();
  const made = {}; for (const x of results.length ? (await c.db.prepare(`SELECT DISTINCT w.artist_id, w.kind FROM works w WHERE w.artist_id IN (${results.map(() => '?').join(', ')})`).bind(...results.map((x) => x.id)).all()).results : []) (made[x.artist_id] ||= []).push(x.kind);
  return page({ title: '작가 찾기', wide: true, back: '/', step: '1 / 3', index: !q, url: c.base + '/artists', body: `<h1>어떤 작가를 찾으세요?</h1>${tabs(true)}<form class="find" action="/artists" role="search"><input type="search" name="q" value="${esc(q)}" maxlength="20" placeholder="작가 이름" aria-label="작가 이름" enterkeyhint="search"><button class="go">찾기</button></form>${results.length ? `<div>${results.map((a) => `<a class="man" href="/artist/${a.id}">${face(a)}<span><b>${esc(a.name)}</b><span class="sub">${townOf(a)}${made[a.id] ? ` · ${Object.keys(KIND).filter((k) => made[a.id].includes(k)).map((k) => KIND[k]).join(', ')}` : ''}</span></span><span>작품 ${a.n}점</span></a>`).join('')}</div>` : `<p>${q ? `‘${esc(q)}’ 작가를 찾지 못했습니다. 이름 일부만 적어보세요.` : '아직 작가가 없습니다.'}</p>${q ? '<a class="text" href="/artists">모든 작가 보기</a>' : ''}`}${row('/card', '아는 작가를 초대해 주세요', '초대 카드 보내기')}` });
});
// 누가, 왜 만들었는지. 작품 이야기가 없으면 작가의 한마디
const word = (w) => { const t = w.story || (w.intro || '').split('\n')[0]; return `<a class="maker" href="/artist/${w.artist_id}">${face({ photo: w.aphoto, name: w.artist })}<span>${t ? `<q>${esc(t)}</q>` : ''}<small>${esc(w.artist)} · ${townOf(w)}</small></span>${CHEV}</a>`; };
on('GET', '/art/:id', async (c, id) => {
  const w = await openWork(c, id); if (!w) return missing(c);
  const like = c.cheer && (await c.db.prepare('SELECT 1 FROM cheers WHERE artist_id = ? AND work_id = ? AND who = ?').bind(w.artist_id, id, c.cheer).first());
  const heart = `${HEART}좋아요${+w.likes >= CROWD || (+w.likes && c.artist?.id === w.artist_id) ? ` <b>${w.likes}</b>` : ''}`, line = oneOnly(w) && !isSample(id) ? await queue(c.db, id) : [];
  const react = `<div class="react">${c.artist?.id === w.artist_id ? `<p class="cheer on">${heart}</p>` : `<form method="post" action="/art/${id}/like"><button class="cheer ${like ? 'did' : ''}" aria-pressed="${!!like}">${heart}</button></form>`}${shareBtn({ url: `${c.base}/art/${id}`, title: `${w.title} - ${w.artist} 작가`, text: `좋아하실 것 같아 보내드려요. ${w.artist} 작가의 ${KIND[w.kind]} ‘${w.title}’입니다. 마음에 들면 실물을 보고 결정하실 수 있습니다.` }, '지인에게 보내기', 'cheer')}</div><a class="text likes-all" href="/my">좋아요한 작품 모아 보기</a>`;
  const img = `${c.base}/img/${w.img}`, url = `${c.base}/art/${id}`, desc = `${w.artist} 작가 · ${w.size} · ${won(w.won)}`;
  return page({ title: w.title, wide: true, back: '/art', step: '2 / 3', index: true, url, img, desc, ld: { '@context': 'https://schema.org', '@type': ['VisualArtwork', 'Product'], name: w.title, image: img, url, size: w.size, artMedium: w.material || undefined, creator: { '@type': 'Person', name: w.artist, url: `${c.base}/artist/${w.artist_id}` }, offers: { '@type': 'Offer', price: w.won * 10000, priceCurrency: 'KRW', availability: `https://schema.org/${w.state === 'sold' ? 'SoldOut' : 'InStock'}` } },
    body: `<div class="two"><div class="room ${isWall(w.kind) ? '' : 'full'}"><img class="big" src="/img/${w.img}" alt="${esc(w.title)}"></div><div class="col">${caption(w)}${word(w)}<p class="won">${cost(w.won, w.stock > 1 ? '한 점 ' : '')}</p>${w.state === 'on' && plans(w).length ? `<a class="monthly" href="/art/${id}/split"><span>또는 <b>월 ${cash(plans(w).at(-1).each)}</b>씩 ${plans(w).at(-1).n}달 <small>이자 없음</small></span>${CHEV}</a>` : ''}${c.url.searchParams.has('asked') ? '<p class="note"><b>작가에게 전했습니다.</b> 답이 오면 이 화면에 나옵니다.</p>' : ''}${isWall(w.kind) && w.state === 'on' && !(atHome(w) && c.artist?.id !== w.artist_id && !line.some((h) => h.who === c.cheer)) ? `<a class="go line" href="/art/${id}/wall">내 벽에 걸어보기</a>` : ''}${w.state === 'sold' ? '<p class="go dark">판매된 작품입니다</p>' : `${w.stock > 1 ? `<form class="buy" action="/art/${id}/ask"><div class="many"><span>몇 점 필요하세요?<small>지금 ${w.stock}점 있습니다</small></span>${stepper('n', 1, esc(w.title), 1, w.stock)}</div>${go('<span>실물 보러 갈래요<small>보고 나서 결정합니다</small></span>')}</form>` : c.artist?.id === w.artist_id ? '' : holdBox(c, w, line)}`}${react}${await care(c, w, line)}${isSample(id) || +w.trust ? '' : '<p class="note"><b>아직 확인 전인 작가입니다.</b> 만나서 작품을 보고 결정하세요.</p>'}${spec(w)}${w.state === 'sold' ? '' : '<p class="note"><strong class="hot">작품을 보기 전에는 돈을 보내지 마세요.</strong> 꼭 실물을 보고 결정하세요. 작가와 직거래하며, 한점은 거래에 관여하지 않습니다.</p>'}${w.state === 'on' && w.rent ? row(`/shop/${id}`, '가게에 빌리기', `월 ${won(w.rent)}${w.credit ? ' · 사면 임대료를 빼드립니다' : ''}`) : ''}${isSample(id) ? '<p class="note"><b>견본 작품입니다.</b> 우리지역 작가의 작품이 올라오기 전까지 보여드립니다.</p>' : ''}</div></div>${await others(c, w.artist_id)}` });
});
// ───────── 먼저 보기: 한 점뿐인 작품을 3일 동안 먼저 볼 권리. 무료이고 안 사도 된다
const HOLD = 3, HOLDS = 2, dayText = (t) => `${+t.slice(5, 7)}월 ${+t.slice(8, 10)}일 ${+t.slice(11, 13)}시`;
const oneOnly = (w) => w.stock === 1 && w.state === 'on', atHome = (w) => +w.visit === 1 && isWall(w.kind) && oneOnly(w);
// 택배로 걸어보기: 우체국 소포에 들어가고(세 변 합 160cm, 한 변 100cm, 포장 여유를 뺀다) 배상받을 수 있는 값(300만 원)까지만
const POST_MAX = 300, POST_DAYS = 7, OUT = ['send', 'got', 'keep', 'ret'];
const boxed = (w) => isWall(w.kind) && oneOnly(w) && +w.won <= POST_MAX && +w.w > 0 && +w.h > 0 && Math.max(+w.w, +w.h) + 6 <= 100 && +w.w + +w.h + 20 <= 160, byPost = (w) => +w.post === 1 && boxed(w);
const POSTSAFE = `<section class="safe"><b>서로 이렇게 약속합니다</b><ol><li><span>보내는 택배비는 작가가, <strong class="hot">돌려보내는 택배비는 구매자가</strong> 냅니다</span></li><li><span>받은 날부터 <strong class="good">${POST_DAYS}일 동안</strong> 걸어봅니다</span></li><li><span>마음에 들면 <strong class="hot">그때</strong> 값을 치릅니다</span></li></ol><p>안 사셔도 됩니다. 받은 상자와 포장재를 두었다가 <strong class="good">그대로 다시 싸서</strong> 보내주세요.</p><p>싸기 전과 푼 뒤에 <strong class="hot">사진을 찍어두세요.</strong> 가는 길에 상하면 작가가, 돌아오는 길이나 걸어둔 동안 상하면 구매자가 책임집니다. <strong class="hot">돌려보내지 않으면 작품값을 내셔야 합니다.</strong></p></section>`;
// 지난 차례를 정리하고 다음 사람에게 넘긴 뒤 순서대로 돌려준다. 차례가 된 사람만 작가에게 문의로 전한다
async function queue(db, id) {
  const { results: l } = await db.prepare('SELECT * FROM holds WHERE work_id = ? ORDER BY created, id').bind(id).all();
  while (l[0]?.until && l[0].until < kst()) await endHold(db, l.shift());
  if (l[0] && !l[0].until) {
    l[0].until = kst(HOLD);
    await db.batch([db.prepare("UPDATE holds SET until = ? WHERE id = ? AND until = ''").bind(l[0].until, l[0].id), db.prepare("INSERT INTO asks (id, kind, work_id, artist_id, what, phone, created) VALUES (?, 'buy', ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING").bind(l[0].id, id, l[0].artist_id, l[0].what, l[0].phone, kst()), mark(db, l[0].artist_id)]);
  }
  return l;
}
const endTrial = (db, id, state) => db.prepare("UPDATE trials SET state = ? WHERE id = ? AND state IN ('ask', 'yes', 'no')").bind(state, id).run();
const endHold = (db, h) => db.batch([db.prepare('DELETE FROM holds WHERE id = ?').bind(h.id), db.prepare('UPDATE asks SET seen = 1, done = 1 WHERE id = ?').bind(h.id)]);
// 작품이 팔리거나 지워지면 순서와 질문도 끝난다
const endWork = (c, id) => ['UPDATE asks SET seen = 1, done = 1 WHERE id IN (SELECT id FROM holds WHERE work_id = ?)', 'DELETE FROM holds WHERE work_id = ?', 'DELETE FROM hangs WHERE work_id = ?', "DELETE FROM questions WHERE work_id = ? AND answer = ''"].map((q) => c.db.prepare(q).bind(id));
const eye = (l) => (l.length ? `<li>${ico('eye')}<span>지금 <b>한 분</b>이 먼저 보고 있습니다${l.length > 1 ? `<small>기다리는 분 ${l.length - 1}명</small>` : `<small>${dayText(l[0].until)}까지</small>`}</span></li>` : '');
const talk = (q) => `<div class="qa"><p>${esc(q.note)}</p>${q.answer ? `<p class="re"><b>작가</b> ${esc(q.answer)}</p>` : '<p class="re wait">작가의 답을 기다리고 있습니다. 아직 나에게만 보입니다.</p>'}</div>`;
// 작품 아래 관심 자리. 숫자는 꾸미지 않고, 적을 때는 아예 숨긴다
async function care(c, w, l) {
  if (isSample(w.id)) return `<details class="care"><summary>작품이 올라오면 이렇게 보입니다</summary><p class="sub">꾸며 놓은 예시입니다. 실제 관심이 아닙니다.</p><ul><li>${HEART}<span><b>7명</b>이 마음에 들어 합니다</span></li><li>${ico('eye')}<span>지금 <b>한 분</b>이 먼저 보고 있습니다<small>기다리는 분 1명</small></span></li></ul>${talk({ note: '거실에 걸고 싶은데 햇빛이 들어도 괜찮나요?', answer: '직사광선만 피하시면 괜찮습니다.' })}</details>`;
  const { results: qs } = await c.db.prepare("SELECT * FROM questions WHERE work_id = ? AND (answer <> '' OR who = ?) ORDER BY created DESC LIMIT 20").bind(w.id, c.cheer || '-').all();
  const li = `${+w.likes >= CROWD ? `<li>${HEART}<span><b>${w.likes}명</b>이 마음에 들어 합니다</span></li>` : ''}${c.cheer && l[0]?.who === c.cheer && l.length < 2 ? '' : eye(l)}`;
  return `<section class="care">${li ? `<ul>${li}</ul>` : ''}<h2>묻고 답하기</h2>${qs.map(talk).join('') || '<p class="sub">크기, 재료, 거는 법, 무엇이든 물어보세요.</p>'}${c.artist?.id === w.artist_id ? '' : row(`/art/${w.id}/question`, '작가에게 물어보기', '전화번호 없이 물어볼 수 있습니다')}</section>`;
}
// 한 점뿐인 작품의 큰 단추: 비어 있으면 잡기, 누가 보고 있으면 기다리기, 내 것이면 남은 시간
function holdBox(c, w, l) {
  const at = c.cheer ? l.findIndex((h) => h.who === c.cheer) : -1;
  if (at < 0 && atHome(w)) return `<a class="go" href="/art/${w.id}/ask?at=home"><span>우리 집에 진짜 걸어보기<small>${l.length ? '앞사람이 안 사면 내 차례가 됩니다' : '작가가 들고 갑니다 · 안 사면 도로 가져갑니다'}</small></span></a><div class="duo"><a class="cheer" href="/art/${w.id}/wall"><span>내 벽에 걸어보기<small>휴대폰 사진으로</small></span></a><a class="cheer" href="/art/${w.id}/ask"><span>${l.length ? '다음 순서로 기다리기' : '먼저 보기'}<small>작업실에서</small></span></a></div>${byPost(w) ? row(`/art/${w.id}/ask?at=post`, '먼 곳이면 택배로 걸어보기', `${POST_DAYS}일 걸어보고, 안 사면 돌려보냅니다`) : ''}`;
  if (at < 0 && byPost(w)) return `<a class="go" href="/art/${w.id}/ask?at=post"><span>택배로 받아 걸어보기<small>${l.length ? '앞사람이 안 사면 내 차례가 됩니다' : `${POST_DAYS}일 걸어보고 결정 · 안 사면 돌려보냅니다`}</small></span></a><div class="duo"><a class="cheer" href="/art/${w.id}/wall"><span>내 벽에 걸어보기<small>휴대폰 사진으로</small></span></a><a class="cheer" href="/art/${w.id}/ask"><span>${l.length ? '다음 순서로 기다리기' : '먼저 보기'}<small>작업실에서</small></span></a></div>`;
  if (at < 0) return `<a class="go" href="/art/${w.id}/ask"><span>${l.length ? '다음 순서로 기다리기' : '먼저 보기'}<small>${l.length ? '앞사람이 안 사면 내 차례가 됩니다' : `${HOLD}일 동안 나에게 우선권 · 안 사셔도 됩니다`}</small></span></a>`;
  if (!at && OUT.includes(l[0].way)) {
    const h = l[0], btn = (k, t, main) => `<form method="post" action="/art/${w.id}/box/${k}">${main ? go(t) : `<button class="text">${t}</button>`}</form>`;
    const [t, p, b] = { send: ['작가가 보내드리기로 했습니다', '작가의 전화를 받고 주소를 알려주세요. 작품이 도착하면 아래를 눌러주세요.', btn('got', '작품을 받았어요', 1)], got: [`${dayText(h.due)}까지 걸어보세요`, '푼 모습을 사진으로 찍어두고, 상자는 버리지 마세요.', btn('keep', '마음에 들어요, 살게요', 1) + btn('ret', '돌려보낼게요')], keep: ['사기로 하셨습니다', '작가가 전화드립니다. 값은 작가와 정한 방법으로 치르세요.', btn('ret', '마음이 바뀌었어요, 돌려보낼게요')], ret: ['돌려보내 주세요', '받은 상자에 그대로 싸서 보내고, 싸기 전에 사진을 찍어두세요. 운송장에 작품값을 꼭 적어주세요. 작가가 받으면 끝납니다.', ''] }[h.way];
    return `<section class="mine"><b>${t}</b><p>${p}</p>${b}</section>`;
  }
  return `<section class="mine"><b>${at ? `${at + 1}번째로 기다리고 있습니다` : '지금 내 차례입니다'}</b><p>${at ? '앞사람이 안 사면 차례가 넘어옵니다. 이 화면에서 확인하실 수 있습니다.' : `<strong class="good">${dayText(l[0].until)}까지</strong> 다른 사람에게 넘어가지 않습니다. ${l[0].way === 'yes' ? '<b>작가가 작품을 들고 가기로 했습니다.</b> 전화로 날을 정하세요.' : l[0].way === 'no' ? '작가가 작업실에서 보여드리겠다고 합니다. 곧 전화드립니다.' : l[0].way === 'post' ? '작가에게 택배로 보내 달라고 부탁했습니다. 수락하면 전화드립니다.' : l[0].way === 'ask' ? '작가에게 들고 와 달라고 부탁했습니다. 수락하면 전화드립니다.' : '작가가 전화드립니다.'}`}</p><form method="post" action="/art/${w.id}/drop"><button class="text">${at ? '그만 기다리기' : '안 볼래요, 다음 분께 넘기기'}</button></form></section>`;
}
on('POST', '/art/:id/drop', async (c, id) => {
  const h = c.cheer && (await c.db.prepare('SELECT * FROM holds WHERE work_id = ? AND who = ?').bind(id, c.cheer).first());
  if (h && !OUT.includes(h.way)) { await endTrial(c.db, h.id, 'off'); await endHold(c.db, h); await queue(c.db, id); }
  return to(`/art/${id}`);
});
// 택배로 걸어보는 동안 구매자가 누르는 단추. 받은 날부터 걸어보는 날을 센다
on('POST', '/art/:id/box/:k', async (c, id, k) => {
  const h = c.cheer && (await c.db.prepare('SELECT * FROM holds WHERE work_id = ? AND who = ?').bind(id, c.cheer).first()), from = { got: ['send'], keep: ['got'], ret: ['got', 'keep'] };
  if (h && Object.hasOwn(from, k) && from[k].includes(h.way)) await c.db.prepare('UPDATE holds SET way = ?, due = ? WHERE id = ?').bind(k, k === 'got' ? kst(POST_DAYS) : h.due, h.id).run();
  return to(`/art/${id}`);
});
form('/art/:id/question', async (c, v, e, id) => {
  const w = await openWork(c, id); if (!w || c.artist?.id === w.artist_id) return missing(c);
  return page({ title: '작가에게 묻기', back: `/art/${id}`, body: `<h1>무엇이 궁금하세요?</h1><div class="mini"><img src="/img/${w.img}" alt=""><span><b>${esc(w.title)}</b><br>${esc(w.artist)} 작가</span></div>${isSample(id) ? '<p class="note"><b>견본 작품입니다.</b> 질문은 저장되지 않습니다.</p>' : ''}${err(e)}<form method="post"><label class="f">질문<textarea name="note" rows="4" maxlength="150" required placeholder="예) 거실에 걸고 싶은데 햇빛이 들어도 괜찮나요?">${esc(v.note)}</textarea></label><p class="sub">작가가 답하면 질문과 답이 <strong class="hot">모두에게 보입니다.</strong> 이름이나 전화번호는 적지 마세요.</p>${go('물어보기')}</form>` });
}, async (c, f, id) => {
  const w = await openWork(c, id); if (!w || c.artist?.id === w.artist_id) return missing(c);
  const note = clean(text(f, 'note', '질문을', 150, 2)), who = c.cheer || rid(16); if (isSample(id)) return to('/done/question');
  await limit(c, `question|${c.ip}`, 30, 3600);
  await c.db.prepare('INSERT INTO questions (id, work_id, artist_id, who, note, created) VALUES (?, ?, ?, ?, ?, ?)').bind(rid(), id, w.artist_id, who, note, kst()).run();
  return to(`/art/${id}?asked=1`, seen(who));
});
// 모두에게 보이는 글에는 연락처와 주소 링크를 받지 않는다
const clean = (s, why = '모두에게 보이는 글이라 ') => { if (/0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}|https?:|www\./i.test(s)) throw new Bad(`${why}전화번호나 인터넷 주소는 적을 수 없습니다.`); return s; };
// 내 벽에 걸어보기: 벽 사진은 휴대폰 안에서만 쓰고 보내지 않는다
on('GET', '/art/:id/wall', async (c, id) => {
  const w = await openWork(c, id); if (!w || !isWall(w.kind)) return missing(c);
  return page({ title: '내 벽에 걸어보기', back: `/art/${id}`, nav: false, body: `<div><h1>${esc(w.title)}</h1><p class="sub">손으로 끌어 옮겨보세요. ${esc(w.size)}</p></div>${wallBox(c, [w])}` });
});
// ───────── 나눠 내기: 구매자가 자동이체로 작가에게 바로 보낸다. 이자는 없고 값은 한 번에 살 때와 같다
const MONTHS = [3, 6, 12], ONCE = 1; // 한 달에 적어도 1만 원
const cash = (n) => { const m = Math.floor(n / 1e4), r = n % 1e4; return `${m ? `${m.toLocaleString('ko-KR')}만` : ''}${m && r ? ' ' : ''}${r ? r.toLocaleString('ko-KR') : ''} 원`.replace(/(\d) 원$/, '$1원').replace(/만 원$/, '만 원'); };
// 똑같이 나누고, 나누어떨어지지 않는 몇천 원은 첫 달에 더한다
const parts = (w, n) => { const all = w.won * 1e4, each = Math.floor(all / n / 1000) * 1000; return { n, each, first: all - each * (n - 1) }; };
const plans = (w) => (w.split && oneOnly(w) ? MONTHS.map((n) => parts(w, n)).filter((p) => p.each >= ONCE * 1e4) : []);
const picked1 = (c, w, k) => { const l = plans(w); return l.find((p) => String(p.n) === c.url.searchParams.get(k)) || null; };
on('GET', '/art/:id/split', async (c, id) => {
  const w = await openWork(c, id), l = w ? plans(w) : []; if (!l.length) return missing(c);
  const p = picked1(c, w, 'n') || l.at(-1);
  return page({ title: '나눠 내고 걸기', back: `/art/${id}`, nav: false, body: `<div><h1>월 ${cash(p.each)}으로<br>오늘부터 걸어두세요</h1><p class="sub">${p.n}달을 다 내면 <strong class="good">완전히 내 작품</strong>이 됩니다.</p></div><div class="mini"><img src="/img/${w.img}" alt=""><span><b>${esc(w.title)}</b><br>${won(w.won)}</span></div><nav class="kinds three" aria-label="몇 달로 나눌까요">${l.map((x) => `<a class="chip" href="/art/${id}/split?n=${x.n}" ${x.n === p.n ? 'aria-current="true"' : ''}>${x.n}달</a>`).join('')}</nav>
<dl class="spec"><dt>매달</dt><dd>${cash(p.each)}${p.first !== p.each ? ` (첫 달만 ${cash(p.first)})` : ''}</dd><dt>모두 더하면</dt><dd>${won(w.won)} <strong class="good">이자 없음</strong></dd><dt>보증금</dt><dd>${cash(p.each)}, 끝나면 돌려받음</dd></dl>
<a class="go" href="/art/${id}/ask?pay=${p.n}"><span>이렇게 걸어볼래요<small>먼저 보고, 안 사셔도 됩니다</small></span></a>
<ol class="flow">${[['eye', '실물을 봅니다', '마음에 들 때만 다음으로 갑니다.'], ['pen', '약속서를 씁니다', '작품과 금액은 미리 채워져 있습니다.'], ['won', '자동이체를 한 번 겁니다', '토스나 은행 앱에서 작가 계좌로 매달 보내게 해두면 끝입니다. 끝나는 달도 정할 수 있습니다.'], ['ok', '다 내면 내 작품', '보증금을 돌려받고, 작가가 서명한 진품증명서를 받습니다.']].map(([i, t, d]) => `<li><i aria-hidden="true">${ico(i)}</i><div><b>${t}</b><p>${d}</p></div></li>`).join('')}</ol>
<section class="worry"><h2>마음이 바뀌면요?</h2>${[['받고 7일 안이라면', '작품을 돌려주면 <strong class="good">낸 돈을 모두 돌려받습니다.</strong>'], ['7일이 지났다면', '작품을 돌려주고 자동이체를 끄면 끝입니다. 보증금은 돌려받고, 그동안 낸 돈은 <strong class="hot">돌려받지 못합니다.</strong>'], ['돈을 못 내게 되면', '다 낼 때까지 작품은 <strong>작가의 것</strong>입니다. 먼저 작가에게 알려주세요. 두 달 넘게 밀리면 작품을 돌려주어야 할 수 있습니다.']].map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</section>
${row(`/art/${id}/paper?n=${p.n}`, '약속서 미리 보기', '검토 중인 양식입니다')}<p class="sub"><strong class="hot">실물을 보기 전에는 돈을 보내지 마세요.</strong> 돈은 구매자가 작가에게 바로 보내며, 한점은 받거나 맡아두지 않습니다.</p>` });
});
// 할부거래법이 정한 항목(현금가격, 할부가격, 금액과 때, 수수료율, 소유권, 철회, 해제)을 모두 담는다. 적은 내용은 보내지 않는다
on('GET', '/art/:id/paper', async (c, id) => {
  const w = await openWork(c, id), l = w ? plans(w) : []; if (!l.length) return missing(c);
  const p = picked1(c, w, 'n') || l.at(-1), line = (t, x) => `<tr><th>${t}</th><td>${x}</td></tr>`, fill = (t, a = '') => `<input class="pen" aria-label="${t}" placeholder="${t}" autocomplete="off" ${a}>`;
  return page({ title: '나눠 내기 약속서', back: `/art/${id}/split?n=${p.n}`, nav: false, body: `<div class="noprint gap"><h1>나눠 내기 약속서</h1><p class="note"><b>검토 중인 양식입니다.</b> 전문가 확인이 끝나기 전에는 참고로만 봐주세요.</p><p class="sub">만나서 함께 빈칸을 채우고, 인쇄하거나 PDF로 저장해 한 장씩 가지세요. <strong class="good">적은 내용은 한점에 보내지 않습니다.</strong></p></div><section class="lease-paper"><h2>작품 나눠 내기 약속서</h2><p>검토 중인 양식</p><table>${line('작품', `${esc(w.title)}<br>${esc(w.size)}${w.material ? `, ${esc(w.material)}` : ''}`)}${line('한 번에 살 때 값', won(w.won))}${line('나눠 낼 때 값', `${won(w.won)} (이자와 수수료 없음, 연 0%)`)}${line('내는 횟수', `${p.n}달 동안 ${p.n}번`)}${line('내는 금액', `첫 달 ${cash(p.first)}<br>둘째 달부터 매달 ${cash(p.each)}`)}${line('내는 날', `매달 ${fill('며칠', 'inputmode="numeric" maxlength="2"')}일, 첫 달 ${fill('년 월 일')}`)}${line('보증금', `${cash(p.each)} (다 내거나 작품을 돌려주면 돌려줍니다)`)}${line('작가 계좌', fill('은행과 계좌번호'))}${line('작품 받는 날', fill('년 월 일'))}${line('걸어둘 곳', fill('주소'))}</table><ol><li><b>누구의 것인가:</b> 값을 다 낼 때까지 작품은 작가의 것입니다. 다 내면 구매자의 것이 되고, 작가는 진품증명서를 줍니다.</li><li><b>7일 안에 무르기:</b> 구매자는 이 약속서와 작품을 받은 날 가운데 늦은 날부터 7일 안에 글(문자도 됩니다)로 알리고 무를 수 있습니다. 작가는 작품을 돌려받고, 받은 돈과 보증금을 3영업일 안에 모두 돌려줍니다. 구매자의 잘못으로 작품이 망가졌으면 무를 수 없습니다.</li><li><b>그 뒤에 그만두기:</b> 구매자는 언제든 작품을 돌려주고 그만둘 수 있습니다. 보증금은 돌려받고, 이미 낸 돈은 쓴 값으로 보아 돌려받지 않습니다.</li><li><b>돈이 밀리면:</b> 두 번 넘게 밀리면 작가는 14일 넘게 기다린다는 글을 보내고, 그래도 내지 않으면 약속을 끝내고 작품을 돌려받습니다.</li><li><b>미리 다 내기:</b> 구매자는 언제든 남은 금액을 한꺼번에 낼 수 있습니다.</li><li><b>망가지거나 잃어버리면:</b> 구매자의 잘못이면 남은 금액까지 냅니다. 작품을 팔거나 빌려주거나 맡기지 않습니다.</li><li><b>작품에 흠이 있거나 진품이 아니면:</b> 구매자는 남은 돈을 내지 않을 수 있습니다.</li></ol><p>${fill('약속한 날 (년 월 일)')}</p><table>${line('작가', `${fill('이름')}<span class="sign">(서명)</span>`)}${line('작가 주소와 전화', fill('주소, 전화'))}${line('구매자', `${fill('이름')}<span class="sign">(서명)</span>`)}${line('구매자 주소와 전화', fill('주소, 전화'))}</table></section><button type="button" class="go noprint" data-print>인쇄하거나 PDF로 저장하기</button>` });
});
// 우리 집에 진짜 걸어보기: 작가가 수락할 때만 간다. 자세한 주소는 받지 않고 두 사람이 전화로 정한다
const POSTTIP = `<section class="safe"><b>보내기 전에</b><ol><li>이름과 주소를 전화로 확인합니다</li><li><span>앞뒤와 모서리를 <strong class="hot">사진으로 찍어둡니다</strong></span></li><li><span>유리는 빼고, 모서리를 감싸 단단한 상자에 넣습니다</span></li><li><span>운송장에 <strong class="hot">작품값을 꼭 적습니다</strong></span></li></ol><p>값을 적지 않으면 잃거나 상했을 때 <strong class="hot">50만 원까지만</strong> 물어줍니다. 50만 원이 넘으면 우체국에서 <strong class="good">안심소포</strong>로 보내달라고 하세요. 상한 것은 받은 날부터 14일 안에 택배사에 알려야 합니다.</p></section>`;
const HOMESAFE = '<section class="safe"><b>이렇게 걸어봅니다</b><ol><li>작가가 수락하고 전화드립니다</li><li>작품을 들고 가서 걸어봅니다</li><li><span>마음에 들면 <strong class="hot">그때</strong> 값을 치릅니다</span></li></ol><p>안 사시면 작가가 <strong class="good">도로 가져갑니다. 무료입니다.</strong></p><p>집이 부담되시면 가게나 작업실에서 보셔도 되고, <strong class="good">두 분이 함께</strong> 맞으셔도 됩니다. 못은 새로 박지 않고, 있는 못에 걸거나 벽에 대어봅니다.</p><p>옮기고 거는 동안 생긴 일은 작가가, 구매자가 만지다 생긴 일은 구매자가 책임집니다. <strong class="hot">걸어보기 전에는 돈을 보내지 마세요.</strong></p></section>';
const many = (c, w) => Math.max(1, Math.min(w.stock, Math.floor(+c.url.searchParams.get('n')) || 1));
form('/art/:id/ask', async (c, v, e, id) => {
  const w = await openWork(c, id); if (!w || w.state === 'sold') return missing(c);
  const post = byPost(w) && c.url.searchParams.get('at') === 'post', home = atHome(w) && c.url.searchParams.get('at') === 'home', one = oneOnly(w), l = one && !isSample(id) ? await queue(c.db, id) : [];
  if (c.cheer && l.some((h) => h.who === c.cheer)) return to(`/art/${id}`);
  return page({ title: post ? '택배로 걸어보기' : home ? '우리 집에 걸어보기' : one ? '먼저 보기' : '구매 문의', back: `/art/${id}`, step: '3 / 3', body: `<h1>${l.length ? `${l.length + 1}번째 순서로<br>기다리시겠어요?` : post ? `받아서 ${POST_DAYS}일 동안<br>걸어보세요` : home ? '작가가 작품을 들고<br>찾아갑니다' : one ? `${HOLD}일 동안<br>먼저 보실 수 있습니다` : '전화번호를 남겨주세요'}</h1>${one ? `<p>${l.length ? '앞사람이 안 사면 차례가 넘어옵니다. 그때 작가가 전화드립니다.' : post ? '값은 걸어본 뒤에 치릅니다.' : home ? '진짜 벽에 걸어보고 결정하세요. 안 사시면 도로 가져갑니다.' : `${HOLD}일 동안 다른 사람에게 넘어가지 않습니다.`} <strong class="good">${post ? '안 사셔도 괜찮습니다.' : '무료이고, 안 사셔도 괜찮습니다.'}</strong></p>` : ''}<div class="mini"><img src="/img/${w.img}" alt=""><span><b>${esc(w.title)}${many(c, w) > 1 ? ` ${many(c, w)}점` : ''}</b><br>${won(w.won * many(c, w))}${picked1(c, w, 'pay') ? ` · ${picked1(c, w, 'pay').n}달 나눠 내기` : ''}</span></div>${isSample(id) ? TRY : ''}${err(e)}<form method="post">${post ? field('name', '받으실 분 이름', v, { attr: 'maxlength="20" autocomplete="name"' }) + field('place', '어느 동네인가요?', v, { attr: 'maxlength="20" placeholder="예) 부산 우동"' }) : home ? field('place', '어느 동네인가요?', v, { attr: 'maxlength="20" placeholder="예) 연수동 집, 성내동 카페"' }) : ''}${tel(v)}${home || post ? '<p class="note">동네까지만 적으세요. <strong class="good">자세한 주소는 작가와 통화할 때</strong> 알려주시면 됩니다.</p>' : ''}${post ? POSTSAFE : ''}<div>${post ? '<label class="chk"><input type="checkbox" name="pact" value="1" required><span><b>위 약속을 지키겠습니다</b> (필수)</span></label>' : one ? '' : see}${agree}</div>${go(l.length ? '순서에 올리기' : home || post ? '작가에게 부탁하기' : '작가에게 전화 부탁하기')}</form>${post ? '' : home ? HOMESAFE : SAFE}${w.show_phone ? `<a class="pick" href="tel:${w.phone}"><span>바로 전화하기<small>${phoneText(w.phone)}</small></span><span>→</span></a>` : ''}` });
}, async (c, f, id) => {
  const w = await openWork(c, id); if (!w || w.state === 'sold') return missing(c);
  const post = byPost(w) && c.url.searchParams.get('at') === 'post', name = post ? clean(text(f, 'name', '받으실 분 이름을', 20, 2), '') : '', home = atHome(w) && c.url.searchParams.get('at') === 'home', place = home || post ? clean(text(f, 'place', '동네를', 20, 2), '') : '', p = phone(f); if (!oneOnly(w)) saw(f); consent(f); if (post && !f.get('pact')) throw new Bad('약속에 동의해 주세요.'); if (isSample(id)) return to(post ? '/done/post' : home ? '/done/home' : '/done/buy'); await limit(c, `ask|${c.ip}`, 60, 3600);
  if (oneOnly(w)) {
    if (c.artist?.id === w.artist_id) throw new Bad('내 작품은 잡을 수 없습니다.');
    const who = c.cheer || rid(16), mine = (await c.db.prepare('SELECT work_id, way FROM holds WHERE who = ? OR phone = ?').bind(who, p).all()).results;
    if (mine.some((h) => h.work_id === id)) return to(`/art/${id}`, seen(who));
    if (mine.length >= HOLDS) throw new Bad(`한 번에 ${HOLDS}점까지만 먼저 볼 수 있습니다. 지금 잡은 작품을 먼저 정해주세요.`);
    if (post && mine.some((h) => h.way === 'post' || OUT.includes(h.way))) throw new Bad('택배로 걸어보기는 한 번에 한 점씩 됩니다. 지금 걸어보는 작품을 먼저 정해주세요.');
    const h = rid(), pay = picked1(c, w, 'pay')?.n || 0; await c.db.prepare('INSERT INTO holds (id, work_id, artist_id, who, phone, what, pay, way, place, name, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (work_id, phone) DO NOTHING').bind(h, id, w.artist_id, who, p, `${w.title} (${won(w.won)}${pay ? `, ${pay}달 나눠 내기` : ''}${home ? `, ${place}에 걸어보기` : post ? ', 택배로 걸어보기' : ''})`, pay, home ? 'ask' : post ? 'post' : '', place, name, kst()).run();
    if ((home || post) && await c.db.prepare('SELECT 1 FROM holds WHERE id = ?').bind(h).first()) await c.db.prepare('INSERT INTO trials (id, work_id, artist_id, created) VALUES (?, ?, ?, ?)').bind(h, id, w.artist_id, kst()).run();
    return to((await queue(c.db, id))[0]?.id === h ? (post ? '/done/post' : home ? '/done/home' : '/done/buy') : '/done/wait', seen(who));
  }
  await c.db.prepare("INSERT INTO asks (id, kind, work_id, artist_id, what, phone, created) VALUES (?, 'buy', ?, ?, ?, ?, ?)").bind(rid(), id, w.artist_id, `${w.title}${many(c, w) > 1 ? ` ${many(c, w)}점` : ''} (${won(w.won * many(c, w))})`, p, kst()).run(); await mark(c.db, w.artist_id).run();
  return to('/done/buy');
});
on('GET', '/artist/:id', async (c, id) => {
  const a = await c.db.prepare(`SELECT a.* FROM artists a WHERE a.id = ? AND ${OPEN}`).bind(id, today()).first(); if (!a) return missing(c);
  const works = await worksOf(c, id), n = +(await c.db.prepare('SELECT COUNT(DISTINCT who) n FROM cheers WHERE artist_id = ?').bind(id).first()).n;
  const did = c.cheer && (await c.db.prepare("SELECT 1 FROM cheers WHERE artist_id = ? AND work_id = '' AND who = ?").bind(id, c.cheer).first());
  const cheer = did || c.artist?.id === id ? `<p class="cheer on">${HEART}${did ? '응원했습니다' : '받은 응원'} <b>${n}</b></p>` : `<form method="post" action="/artist/${id}/cheer"><button class="cheer">${HEART}이 작가 응원하기${n ? ` <b>${n}</b>` : ''}</button></form>`;
  return page({ title: `${a.name} 작가`, wide: true, back: '/art', index: true, url: `${c.base}/artist/${id}`, desc: a.intro.slice(0, 120), img: works[0] && `${c.base}/img/${works[0].img}`, body: profile(a, works, null, cheer) + (c.artist?.id === id || isSample(id) ? '' : `<a class="text" href="/artist/${id}/report">신고하기</a>`) + await others(c, id) });
});
// 신고: 확인 전 작가는 서로 다른 세 사람이 신고하면 저절로 닫히고, 한점이 본 뒤 다시 연다
form('/artist/:id/report', async (c, v, e, id) => {
  const a = await c.db.prepare(`SELECT a.* FROM artists a WHERE a.id = ? AND ${OPEN}`).bind(id, today()).first(); if (!a) return missing(c);
  return page({ title: '신고하기', back: `/artist/${id}`, body: `<h1>무엇이 문제인가요?</h1><p class="sub">${esc(a.name)} 작가의 페이지입니다. 한점만 봅니다.</p>${err(e)}<form method="post"><label class="f">내용<textarea name="note" rows="4" maxlength="200" required placeholder="예) 다른 사람의 작품을 자기 것처럼 올렸습니다.">${esc(v.note)}</textarea></label>${go('신고하기')}</form>` });
}, async (c, f, id) => {
  const a = await c.db.prepare(`SELECT a.* FROM artists a WHERE a.id = ? AND ${OPEN}`).bind(id, today()).first(); if (!a) return missing(c);
  const note = text(f, 'note', '내용을', 200, 5); await limit(c, `report|${c.ip}`, 5, 86400);
  if (!isSample(id)) await c.db.prepare('INSERT INTO reports VALUES (?, ?, ?, ?) ON CONFLICT (artist_id, who) DO NOTHING').bind(id, (await sha(`report|${c.ip}|${c.env.PEPPER}`)).slice(0, 32), note, kst()).run();
  if (!+a.trust && +(await c.db.prepare('SELECT COUNT(*) n FROM reports WHERE artist_id = ?').bind(id).first()).n >= 3) await c.db.prepare("UPDATE artists SET state = 'off' WHERE id = ?").bind(id).run();
  return page({ title: '신고했습니다', body: TICK + done('알려주셔서 고맙습니다', '한점이 확인하겠습니다.') });
});
// 작가가 보낸 링크로 들어온 사람 세기. 화면이 실제로 열렸을 때만 부르므로 카카오톡 미리보기는 세지 않는다
on('POST', '/seen', async (c) => {
  const id = String((await c.req.formData()).get('f') ?? ''), quiet = new Response(null, { status: 204 });
  if (c.who || !/^\w{1,40}$/.test(id) || isSample(id) || !(await c.db.prepare(`SELECT 1 FROM artists a WHERE a.id = ? AND ${OPEN}`).bind(id, today()).first())) return quiet;
  try { await limit(c, `seen|${id}|${c.ip}`, 30, 86400); } catch { return quiet; }
  const who = c.cheer || rid(16); await c.db.prepare('INSERT INTO visits VALUES (?, ?, ?) ON CONFLICT (artist_id, who) DO NOTHING').bind(id, who, kst()).run();
  return new Response(null, { status: 204, headers: { 'set-cookie': seen(who) } });
});
// 응원은 가입 없이 기기마다 한 번. 본인은 누를 수 없다
on('POST', '/artist/:id/cheer', async (c, id) => {
  if (c.artist?.id === id || !(await c.db.prepare(`SELECT 1 FROM artists a WHERE a.id = ? AND ${OPEN}`).bind(id, today()).first())) return missing(c);
  await limit(c, `cheer|${c.ip}`, 30, 3600);
  const who = c.cheer || rid(16);
  await c.db.prepare('INSERT INTO cheers VALUES (?, ?, ?, ?) ON CONFLICT (artist_id, work_id, who) DO NOTHING').bind(id, '', who, kst()).run();
  return to(`/artist/${id}`, seen(who));
});
// 작품 좋아요: 다시 누르면 취소
on('POST', '/art/:id/like', async (c, id) => {
  const w = await openWork(c, id); if (!w || c.artist?.id === w.artist_id) return missing(c);
  await limit(c, `like|${c.ip}`, 120, 3600);
  const who = c.cheer || rid(16), key = [w.artist_id, id, who], did = await c.db.prepare('SELECT 1 FROM cheers WHERE artist_id = ? AND work_id = ? AND who = ?').bind(...key).first();
  if (did) await c.db.prepare('DELETE FROM cheers WHERE artist_id = ? AND work_id = ? AND who = ?').bind(...key).run();
  else { await limit(c, `like1|${id}|${c.ip}`, 5, 86400); await c.db.prepare('INSERT INTO cheers VALUES (?, ?, ?, ?) ON CONFLICT (artist_id, work_id, who) DO NOTHING').bind(...key, kst()).run(); }
  return to(c.url.searchParams.has('my') ? '/my' : `/art/${id}`, seen(who));
});

// ───────── 가게
// 지금 팔고 있는 작품
const onSale = async (c, id) => { const w = await openWork(c, id); return w && w.state === 'on' ? w : null; };
const LEASE = '<section class="safe"><b>빌리기 전에 정해두세요</b><ol><li><span>실물을 보고 상태를 <strong class="hot">사진으로 남깁니다</strong></span></li><li>기간과 보증금을 정합니다</li><li><span><strong class="hot">깨지거나 잃어버렸을 때</strong> 물어줄 금액을 적습니다</span></li></ol><p>임대는 <strong class="good">작가와 빌리는 분의 직거래</strong>입니다. 임대료와 보증금은 작가에게 직접 드리며, 한점은 거래에 관여하지 않습니다.</p></section>';
const TRY = '<p class="note"><b>견본 작품입니다.</b> 끝까지 눌러보실 수 있지만 번호는 <strong class="hot">저장되지 않습니다</strong>.</p>';
// 가게: 크기마다 몇 점(q10=2) → 작품마다 구매(b=…)나 임대(w=…) → 한 번에 신청. 고른 것은 모두 주소에 담아 이어간다
const wanted = (c) => [...c.url.searchParams].flatMap(([k, n]) => { const h = /^q(-?\d{1,3}|[a-z]+)$/.exec(k), t = h && (KIND[h[1]] ? h[1] : /\d$/.test(h[1]) ? +h[1] : null); return h && t !== null && +n > 0 ? [[t, Math.min(9, Math.floor(+n))]] : []; }).slice(0, 30);
const chosen = async (c) => {
  const pick = new Map(); for (const k of ['w', 'b']) for (const id of c.url.searchParams.getAll(k)) if (/^\w{1,40}$/.test(id)) pick.set(id, k === 'b');
  return (await Promise.all([...pick].slice(0, 20).map(async ([id, buy]) => { const w = await onSale(c, id); return w && (buy || w.rent > 0) ? { ...w, buy } : null; }))).filter(Boolean);
};
const keep = (want, works, extra = []) => { const q = [...want.map(([h, n]) => `q${h}=${n}`), ...works.map((w) => `${w.buy ? 'b' : 'w'}=${w.id}`), ...extra].join('&'); return q ? `?${q}` : ''; };
on('GET', '/shop', async (c) => {
  const [sizes, puts] = await Promise.all([sizesOf(c), putsOf(c)]), want = new Map(wanted(c));
  // 작품이 100점이 될 때까지는 크기부터 묻지 않고 바로 보여준다
  if (!want.size && [...sizes, ...puts].reduce((n, x) => n + +x.n, 0) < 100) return to('/shop/list');
  const line = (x) => { const name = KIND[x.ho] || (hoSize(x.ho) ? `${hoSize(x.ho)} = ${x.ho}호` : hoLabel(x.ho)); return `<div class="size">${shape(x.ho)}<span><b>${name}</b>지금 ${x.n}점 있음</span>${stepper(`q${x.ho}`, want.get(x.ho) ?? 0, name)}</div>`; };
  const part = (t, l) => (l.length ? `<h2>${t}</h2><div class="sizes">${l.map(line).join('')}</div>` : '');
  return page({ title: '가게 꾸미기', back: '/buy/shop', step: '1 / 3', index: true, url: c.base + '/shop', desc: '우리지역 작가의 원작으로 가게를 꾸미세요. 사거나 달마다 빌릴 수 있습니다.', body: sizes.length + puts.length ? `<div><h1>어떤 작품을 몇 점 놓을까요?</h1><p class="sub">살지 빌릴지는 다음에 정합니다.</p></div><form action="/shop/list">${part('벽에 거는 작품', sizes)}${part('놓는 작품', puts)}${go('작품 보러 가기')}</form>` : `<h1>첫 전시를 준비하고 있습니다</h1><p>곧 우리지역 작가의 작품이 올라옵니다.</p><a class="go dark" href="/">처음으로</a>` });
});
on('GET', '/shop/list', async (c) => {
  const p = pageNo(c), want = wanted(c), hos = want.map(([h]) => h), [sizes, puts, { list, more }, mine] = await Promise.all([sizesOf(c), putsOf(c), listing(c, true, hos, p, 24), chosen(c)]), wall = hos.filter((h) => typeof h === 'number');
  if (!list.length) return to(p > 1 || hos.length ? '/shop/list' : '/shop');
  // 추천: 고른 크기와 가장 가까운 크기의 작품
  const near = !wall.length ? [] : sizes.map((x) => x.ho).filter((h) => h >= 0 && !wall.includes(h)).sort((a, b) => Math.min(...wall.map((h) => Math.abs(h - a))) - Math.min(...wall.map((h) => Math.abs(h - b)))).slice(0, 3);
  const also = p === 1 && near.length ? (await listing(c, true, near, 1, 4)).list : [], shown = [...list, ...also].map((w) => w.id), on = new Map(mine.map((w) => [w.id, w.buy ? 'b' : 'w'])), tile = (w) => pickCard(w, on.get(w.id));
  const short = want.map(([h, n]) => [h, n, [...sizes, ...puts].find((x) => x.ho === h)?.n ?? 0]).filter(([, n, has]) => has < n);
  return page({ title: '사거나 빌릴 작품', share: { url: `${c.base}/shop` }, wide: true, back: p > 1 ? `/shop/list${keep(want, mine, [`p=${p - 1}`])}` : want.length ? `/shop${keep(want, [])}` : c.url.searchParams.get('for') === 'home' ? '/buy/home' : '/buy/shop', step: want.length ? '2 / 3' : '1 / 2', body: `<div><h1>마음에 드는 작품을 골라주세요</h1><p class="sub">${want.length ? `찾으시는 작품: ${want.map(([h, n]) => `${nameOf(h)} ${n}점`).join(', ')}` : '사거나 빌릴 수 있습니다. <strong class="good">임대는 작가가 허락한 작품만</strong> 보입니다.'}</p></div>${short.length ? `<p class="note">${short.map(([h, , has]) => `${nameOf(h)}${KIND[h] ? '' : ' 작품'}${['pottery', 'craft'].includes(h) ? '는' : '은'} 지금 <strong class="hot">${has}점</strong>`).join(', ')} 있습니다.${also.length ? ' 아래 비슷한 크기에서 더 골라보세요.' : ''}</p>` : ''}<form action="/shop/ask" class="choose"><input type="hidden" name="l" value="1">${want.map(([h, n]) => `<input type="hidden" name="q${h}" value="${n}">`).join('')}${mine.filter((w) => !shown.includes(w.id)).map((w) => `<input type="hidden" name="${w.buy ? 'b' : 'w'}" value="${w.id}">`).join('')}<div class="grid">${list.map(tile).join('')}</div>${more ? `<button class="pick" formaction="/shop/list" name="p" value="${p + 1}"><span>작품 더 보기</span><span>→</span></button>` : ''}${also.length ? `<h2>비슷한 크기로 이런 작품도 어울립니다</h2><div class="grid">${also.map(tile).join('')}</div>` : ''}<button class="go stick">고른 작품 신청하기</button></form>` });
});
const amount = (v, w) => (w.buy ? Math.max(1, Math.min(w.stock, Math.floor(+v[`n_${w.id}`]) || 1)) : 1);
form('/shop/ask', async (c, v, e) => {
  const mine = await chosen(c), want = wanted(c); if (!mine.length) return to(`/shop/list${keep(want, [])}`);
  const kind = (w) => (isWall(w.kind) ? (w.ho >= 0 ? `${w.ho}호` : esc(w.size)) : KIND[w.kind]);
  const part = (t, l) => (l.length ? `<div class="minis"><h2>${t}</h2>${l.map((w) => `<div class="mini"><img src="/img/${w.img}" alt=""><span><b>${esc(w.title)}</b><br>${kind(w)} · ${w.buy ? won(w.won) : `월 ${won(w.rent)}`}</span>${w.buy && w.stock > 1 ? stepper(`n_${w.id}`, amount(v, w), esc(w.title), 1, w.stock) : ''}</div>`).join('')}</div>` : '');
  return page({ title: '작품 신청', back: c.url.searchParams.has('l') ? `/shop/list${keep(want, mine)}` : `/shop/${mine[0].id}`, step: want.length ? '3 / 3' : '2 / 2', body: `<h1>어디로 연락드릴까요?</h1><form method="post">${part('사고 싶은 작품', mine.filter((w) => w.buy))}${part('빌리고 싶은 작품', mine.filter((w) => !w.buy))}${mine.some((w) => isSample(w.id)) ? TRY : ''}${err(e)}${field('name', '가게 이름이나 성함', v, { attr: 'maxlength="40"' })}${tel(v)}<div>${see}${agree}</div>${go('작가에게 전화 부탁하기')}</form>${mine.some((w) => w.buy) ? SAFE : ''}${mine.some((w) => !w.buy) ? LEASE : ''}` });
}, async (c, f) => {
  const mine = await chosen(c); if (!mine.length) return to('/shop');
  const name = text(f, 'name', '가게 이름이나 성함을', 40), p = phone(f), v = Object.fromEntries(f), end = `/done/${mine.every((w) => w.buy) ? 'buy' : mine.some((w) => w.buy) ? 'both' : 'shop'}`; saw(f); consent(f);
  const real = mine.filter((w) => !isSample(w.id)); if (!real.length) return to(end);
  await limit(c, `ask|${c.ip}`, 60, 3600);
  await c.db.batch(real.map((w) => { const n = amount(v, w); return c.db.prepare('INSERT INTO asks (id, kind, work_id, artist_id, what, name, phone, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(rid(), w.buy ? 'buy' : 'shop', w.id, w.artist_id, w.buy ? `${w.title}${n > 1 ? ` ${n}점` : ''} (${won(w.won * n)})` : `${w.title} (월 ${won(w.rent)})`, name, p, kst()); }).concat([...new Set(real.map((w) => w.artist_id))].map((x) => mark(c.db, x))));
  return to(end);
});
on('GET', '/shop/:id', async (c, id) => {
  const w = await onSale(c, id); if (!w) return missing(c);
  const list = c.url.searchParams.has('l'), want = wanted(c), mine = list ? await chosen(c) : [], had = mine.find((x) => x.id === id), rest = mine.filter((x) => x.id !== id);
  const way = (buy) => (list ? `/shop/list${keep(want, [...rest, { ...w, buy }])}` : `/shop/ask?${buy ? 'b' : 'w'}=${id}`), mark = (buy) => (had && had.buy === buy ? '✓ ' : '');
  return page({ title: `${w.title} 가게에 두기`, url: `${c.base}/art/${id}`, img: `${c.base}/img/${w.img}`, share: { title: w.title }, wide: true, back: list ? `/shop/list${keep(want, mine)}` : `/art/${id}`, body: `<div class="two"><div class="room ${isWall(w.kind) ? '' : 'full'}"><img class="big" src="/img/${w.img}" alt="${esc(w.title)}"></div><div class="col">${caption(w)}<p class="won">${cost(w.won)}</p><a class="go" href="${way(true)}">${mark(true)}<span>살래요<small>실물을 보고 결정합니다</small></span></a>${w.rent ? `<a class="go line" href="${way(false)}">${mark(false)}<span>빌릴래요<small>월 ${won(w.rent)}</small></span></a>${w.credit ? '<p class="note">빌려 쓰다 사시면 <strong class="good">그동안 낸 임대료를 빼드립니다.</strong></p>' : ''}` : '<p class="sub">이 작품은 작가가 판매만 합니다.</p>'}${spec(w)}${SAFE}${row(`/artist/${w.artist_id}`, esc(w.artist), `${townOf(w)} · 작가 소개 보기`)}${w.rent ? LEASE + row(`/lease/${id}`, '임대 약속서 미리 보기', '작가와 가게가 함께 적는 한 장') : ''}${isSample(id) ? '<p class="note"><b>견본 작품입니다.</b> 우리지역 작가의 작품이 올라오기 전까지 보여드립니다.</p>' : ''}</div></div>` });
});
on('GET', '/done/space', () => page({ title: '신청했습니다', body: TICK + done('신청을 받았습니다', '맡을 작가가 정해지면 직접 연락드립니다. 작가가 아직 적어 늦을 수 있습니다. <strong class="good">걸어보고 마음에 드실 때</strong> 시작하시면 됩니다.', row('/art', '작품 먼저 구경하기')) }));
on('GET', '/done/post', () => page({ title: '부탁했습니다', body: TICK + done('작가에게 부탁했습니다', '작가가 수락하면 전화드립니다. 작품을 받으면 작품 화면에서 “작품을 받았어요”를 눌러주세요.', POSTSAFE + row('/art', '다른 작품 보기')) }));
on('GET', '/done/home', () => page({ title: '부탁했습니다', body: TICK + done('작가에게 부탁했습니다', '작가가 수락하면 전화드립니다. 작품 화면에서도 확인할 수 있습니다.', HOMESAFE + row('/art', '다른 작품 더 보기')) }));
on('GET', '/done/wait', () => page({ title: '순서에 올렸습니다', body: TICK + done('순서에 올렸습니다', '앞사람이 안 사면 차례가 넘어옵니다. 작품 화면에서 내 순서를 볼 수 있습니다.', row('/art', '다른 작품 더 보기')) }));
on('GET', '/done/question', () => page({ title: '물어봤습니다', body: TICK + done('이렇게 물어보시면 됩니다', '작가가 답하면 작품 화면에 나옵니다.', row('/art', '다른 작품 더 보기')) }));
on('GET', '/done/:k', (c, k) => page({ title: '전했습니다', body: TICK + done('작가에게 전했습니다', '작가가 직접 전화드립니다. <strong class="hot">만나서 작품을 보신 뒤에</strong> 결정하세요.', (k === 'shop' ? '' : SAFE) + (k === 'buy' ? '' : LEASE) + row(k === 'buy' ? '/art' : '/shop', '다른 작품 더 보기')) }));
// 임대 약속서: 작품 내용만 채워 주고 나머지는 두 사람이 손으로 적는다. 한점은 받거나 보관하지 않는다
on('GET', '/lease/:id', async (c, id) => {
  const w = await openWork(c, id); if (!w || !w.rent) return missing(c);
  const line = (t, x = '') => `<tr><th>${t}</th><td>${x}</td></tr>`, day = '<span class="fill">년</span><span class="fill">월</span><span class="fill">일</span>';
  return page({ title: '임대 약속서', back: `/shop/${id}`, body: `<div class="noprint"><h1>임대 약속서</h1><p class="sub">인쇄해 두 장을 적고 한 장씩 가지세요. 한점에는 내지 않습니다.</p></div><section class="lease-paper"><h2>작품 임대 약속서</h2><table>${line('작품', `${esc(w.title)}<br>${esc(w.size)}${w.material ? `, ${esc(w.material)}` : ''}`)}${line('작품값', won(w.won))}${line('한 달 임대료', `${won(w.rent)}, 매달 <span class="fill">일</span>`)}${line('보증금', '<span class="fill">만 원</span> (작품을 돌려받으면 돌려줍니다)')}${line('시작하는 날', day)}${line('돌려주는 날', day)}${line('두는 곳')}${line('가져가고 가져오는 사람')}${line('깨지거나 잃어버리면', '<span class="fill">만 원</span> 가게가 물어줍니다')}${line('빌려 쓰다 사면', w.credit ? '낸 임대료를 작품값에서 뺍니다' : '☐ 임대료를 뺍니다 &nbsp; ☐ 빼지 않습니다')}</table><ol><li>작품은 작가의 것입니다. 가게는 팔거나 다시 빌려주거나 옮기지 않습니다.</li><li>햇빛이 바로 드는 곳, 물이 닿는 곳, 불 가까운 곳에 두지 않습니다.</li><li>놓는 날과 돌려주는 날 함께 상태를 보고 사진을 남깁니다.</li><li>가게가 문을 닫거나 주인이 바뀌면 바로 작가에게 알리고 돌려줍니다.</li><li>약속보다 일찍 끝낼 때는 14일 전에 알립니다.</li></ol><p>${day}</p><table>${line('작가', '<span class="sign">(서명)</span>')}${line('작가 연락처')}${line('가게', '<span class="sign">(서명)</span>')}${line('가게 연락처')}</table></section><button type="button" class="go noprint" data-print>인쇄하기</button><p class="sub noprint">흔히 정하는 내용을 모은 기본 양식입니다. 비싼 작품은 전문가에게 한 번 확인받으세요.</p>` });
});

// 지역 고르기: 몇 곳뿐이면 단추, 많으면 권역으로 묶은 목록
const cityPick = (legend, l, now) => (l.length < 2 ? '' : l.length <= 6 ? radios('city', legend, l.map((k) => [k, CITIES[k].n]), now, true) : `<label class="f">${legend}<select name="city" required><option value="">골라주세요</option>${AREAS.map((g) => { const x = l.filter((k) => CITIES[k].area === g).sort((a, b) => CITIES[a].n.localeCompare(CITIES[b].n, 'ko')); return x.length ? `<optgroup label="${g}">${x.map((k) => `<option value="${k}" ${k === now ? 'selected' : ''}>${CITIES[k].n}</option>`).join('')}</optgroup>` : ''; }).join('')}</select></label>`);
// ───────── 작품 부탁하기
// 구매자가 용도와 예산을 적으면 작가들이 값과 날짜로 답한다. 구매자가 고른 작가와만 서로 전화번호가 보인다
const USE = { gift: '선물', keep: '기념', shop: '가게나 회사', home: '우리 집' }, DUE = { w2: '2주 안', m1: '한 달 안', m2: '두 달 안', slow: '천천히' };
const jobText = (j) => `${j.city && j.city !== 'chungju' ? `${cityOf(j)} · ` : ''}${USE[j.what]} · ${j.kind ? KIND[j.kind] : '종류 상의'} · ${won(j.won)} · ${DUE[j.due]}`;
const radios = (name, legend, list, now, need) => `<fieldset><legend>${legend}</legend><div class="kinds">${list.map(([x, t]) => `<label><input type="radio" name="${name}" value="${x}" ${x === now ? 'checked' : ''} ${need ? 'required' : ''}>${t}</label>`).join('')}</div></fieldset>`;
const MEET = '<section class="safe"><b>맡기기 전에 <strong class="hot">꼭 만나세요</strong></b><ol><li>그동안 만든 작품을 직접 봅니다</li><li>크기, 값, 받는 날을 정합니다</li><li><span><strong class="hot">계약금과 취소할 때</strong> 어떻게 할지 적어둡니다</span></li></ol><p><strong class="hot">만나기 전에는 돈을 보내지 마세요.</strong> 맡기는 일은 <strong class="good">작가와 구매자의 직거래</strong>이며, 한점은 두 분을 이어드릴 뿐 거래에 관여하지 않습니다.</p></section>';
const bidBox = (b, code) => `<div class="ask"><a class="bidder" href="/artist/${b.artist_id}">${face(b)}<span><b>${esc(b.name)}</b><small>${townOf(b)} · 작가 소개 보기</small></span></a>${b.pics?.length ? `<div class="pics">${b.pics.map((p) => `<img src="/img/${p}" alt="">`).join('')}</div>` : ''}<p class="offer"><b>${won(b.won)}</b><span>${esc(b.days)}</span></p><p class="talk">${esc(b.note)}</p>${b.picked ? `<a class="go" href="tel:${b.phone}">${phoneText(b.phone)} 전화하기</a><p class="sub">작가님께도 전화번호를 전했습니다.</p>` : code ? `<form method="post" action="/ask/${code}/pick/${b.id}">${go('이 작가와 이야기하기')}</form>` : ''}</div>`;
const withPics = (c, l) => Promise.all(l.map(async (b) => ({ ...b, pics: (await c.db.prepare('SELECT img FROM works WHERE artist_id = ? ORDER BY created DESC LIMIT 3').bind(b.artist_id).all()).results.map((w) => w.img) })));
const jobOf = (c, id) => c.db.prepare('SELECT * FROM jobs WHERE id = ?').bind(id).first();
form('/ask', async (c, v, e) => {
  const old = /(?:^|; )dnhj=([0-9a-f]{24})/.exec(c.req.headers.get('cookie') || '')?.[1], had = old && await jobOf(c, old);
  const towns = await openCities(c);
  return page({ title: '작품 부탁하기', back: '/', index: true, url: `${c.base}/ask`, desc: '선물, 초상화, 가훈 글씨, 이름 새긴 그릇. 용도와 예산만 적으면 우리지역 작가가 답합니다.', body: `${had ? row(`/ask/${old}`, '보낸 부탁 보기', '작가의 답을 확인하세요') : ''}<div><h1>어떤 작품이<br>필요하세요?</h1><p class="sub">적어주시면 작가들이 <strong class="good">값과 날짜로 답합니다.</strong> 부탁하는 것은 무료입니다.</p></div>${err(e)}<form method="post">${radios('what', '어디에 쓰시나요?', Object.entries(USE), v.what, true)}${radios('kind', '무엇이 좋으세요?', [['', '아직 몰라요'], ...Object.entries(KIND)], v.kind ?? '')}<label class="f">어떤 작품인지 적어주세요<textarea name="note" rows="4" maxlength="300" required placeholder="예) 친구 식당 개업 선물입니다. 가게 이름을 붓글씨로 써 주세요.">${esc(v.note)}</textarea></label>${field('won', '생각하시는 예산 (만 원)', v, { attr: 'inputmode="numeric" maxlength="5" data-num placeholder="예) 20"' })}${radios('due', '언제까지 필요하세요?', Object.entries(DUE), v.due, true)}${cityPick('어느 지역에 계세요?', towns, towns.includes(v.city) ? v.city : towns.includes(c.home) ? c.home : '')}${field('name', '어떻게 불러드릴까요?', v, { attr: 'maxlength="20" placeholder="예) 김 선생님"' })}${tel(v)}<p class="note">전화번호는 <strong class="good">고르신 작가에게만</strong> 보입니다. 위에 적는 글에는 <strong class="hot">전화번호와 주소를 쓰지 마세요.</strong></p>${agree}${go('작가들에게 부탁하기')}</form>${cfg.trial ? row('/ask/example', '답은 이렇게 옵니다', '견본 화면 보기') : ''}${row('/guide/ask', '순서 먼저 보기', '부탁부터 받는 날까지')}` });
}, async (c, f) => {
  const one = (k, list, msg) => { const x = String(f.get(k) ?? ''); if (!Object.hasOwn(list, x)) throw new Bad(msg); return x; };
  const what = one('what', USE, '어디에 쓰시는지 골라주세요.'), kind = f.get('kind') ? one('kind', KIND, '종류를 골라주세요.') : '', note = text(f, 'note', '어떤 작품인지', 300, 5), n = price(f), due = one('due', DUE, '언제까지 필요한지 골라주세요.'), name = text(f, 'name', '부르는 이름을', 20), p = phone(f);
  if (/01\d[\s.-]?\d{3,4}[\s.-]?\d{4}/.test(note)) throw new Bad('작품 설명에는 전화번호를 쓰지 마세요. 전화번호는 아래 칸에만 적어주세요.');
  consent(f); await limit(c, `job|${c.ip}`, 30, 3600);
  const id = rid(12); await c.db.prepare('INSERT INTO jobs (id, what, kind, won, due, note, name, phone, created, city) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(id, what, kind, n, due, note, name, p, kst(), (await openCities(c)).includes(f.get('city')) ? f.get('city') : 'chungju').run();
  return to(`/ask/${id}?new=1`, `dnhj=${id}; Path=${cfg.prefix || '/'}; HttpOnly; Secure; SameSite=Lax; Max-Age=15552000`);
});
// 견본: 시험 운영에서만 보이며 저장하지 않는다
const EXAMPLE = { job: { what: 'gift', kind: '', won: 20, due: 'm1', note: '친구가 식당을 엽니다. 가게 이름이 들어간 작품을 선물하고 싶습니다.' }, bids: [['samplea5', 18, '2주면 됩니다', '가게 이름을 붓으로 써서 액자에 넣어드리겠습니다. 입구 벽 크기를 알려주시면 맞추겠습니다.'], ['samplea3', 20, '3주쯤 걸립니다', '가게 이름을 새긴 손님상 찻잔 다섯 점은 어떠세요? 흙과 색은 만나서 보여드리겠습니다.']] };
on('GET', '/ask/example', async (c) => {
  if (!cfg.trial) return missing();
  const l = (await Promise.all(EXAMPLE.bids.map(async ([id, n, days, note]) => { const a = await c.db.prepare('SELECT id artist_id, name, photo, town, city FROM artists WHERE id = ?').bind(id).first(); return a && { ...a, won: n, days, note }; }))).filter(Boolean);
  return page({ title: '부탁 견본', back: '/ask', body: `<p class="note"><b>견본 화면입니다.</b> 실제 부탁과 답이 아닙니다.</p><div><h1>작가 ${l.length}명이<br>답했습니다</h1><p class="sub">${jobText(EXAMPLE.job)}</p></div><p class="say">${EXAMPLE.job.note}</p>${(await withPics(c, l)).map((b) => bidBox(b)).join('')}<p>마음에 드는 작가를 고르면 <strong class="good">그 작가와만</strong> 서로 전화번호가 보입니다.</p><a class="go" href="/ask">나도 부탁하기</a>` });
});
on('GET', '/ask/:id', async (c, id) => {
  const j = await jobOf(c, id); if (!j) return missing();
  const l = await withPics(c, (await c.db.prepare(`SELECT b.*, a.name, a.photo, a.town, a.city, a.phone FROM bids b JOIN artists a ON a.id = b.artist_id WHERE b.job_id = ? AND a.state = 'on' ORDER BY b.picked DESC, b.created`).bind(id).all()).results), shut = j.state !== 'open';
  const ready = +(await c.db.prepare("SELECT COUNT(*) n FROM artists WHERE state = 'on' AND until >= ? AND id NOT LIKE 'sample%'").bind(today()).first()).n;
  return page({ title: '보낸 부탁', back: '/', body: `${c.url.searchParams.has('new') ? TICK : ''}<div><h1>${shut ? '마친 부탁입니다' : l.length ? `작가 ${l.length}명이<br>답했습니다` : '작가들에게<br>전했습니다'}</h1><p class="sub">${jobText(j)}</p></div><p class="say">${esc(j.note)}</p>${shut ? '' : !l.length ? `<section class="safe"><b>이제 이렇게 됩니다</b><ol><li>작가들이 값과 날짜로 답합니다</li><li>이 화면에서 답을 봅니다</li><li>마음에 드는 작가를 고릅니다</li></ol><p>${ready ? '답이 오는 때는 작가마다 다릅니다.' : '<strong class="hot">지금은 작가가 아직 적어 답이 늦을 수 있습니다.</strong> 새로 들어온 작가도 이 부탁을 봅니다.'}</p></section>` : ''}${shut ? '' : `${l.map((b) => bidBox(b, id)).join('')}${l.length ? MEET : ''}<p class="note"><b>이 화면으로 다시 오셔야 답을 볼 수 있습니다.</b> 카카오톡 “나와의 채팅”에 보내두세요. <strong class="hot">다른 분께는 보내지 마세요.</strong></p>${shareBtn({ url: `${c.base}/ask/${id}`, title: '내가 보낸 작품 부탁', text: '작가의 답을 보는 주소입니다.' }, '내 카카오톡에 보내두기', l.length ? 'go line' : 'go')}<form method="post" action="/ask/${id}/close"><button class="text">부탁 마치기</button></form>`}${shut ? '<a class="go" href="/ask">새로 부탁하기</a>' : ''}` });
});
on('POST', '/ask/:id/pick/:b', async (c, id, b) => { if ((await jobOf(c, id))?.state === 'open') await c.db.prepare('UPDATE bids SET picked = 1 WHERE id = ? AND job_id = ?').bind(b, id).run(); return to(`/ask/${id}`); });
on('POST', '/ask/:id/close', async (c, id) => { await c.db.prepare("UPDATE jobs SET state = 'done' WHERE id = ?").bind(id).run(); return to(`/ask/${id}`); });

// ───────── 벽만 보여주세요: 구매자는 벽 사진과 예산만, 고르고 거는 일은 작가가 한다
// 구매자 주소(24자리)를 아는 사람과 승인된 작가만 사진을 본다. 작가 화면 주소에는 앞 12자리만 쓴다
const WALL_DAYS = 30, HANGS = 2, BUDGET = [[30, '30만 원까지'], [50, '50만 원까지'], [100, '100만 원까지'], [300, '300만 원까지'], [0, '상관없어요'], [-1, '빌리고 싶어요']], SPANS = [[200, '2m'], [300, '3m'], [400, '4m'], [600, '더 넓게']];
const fresh = () => kst(-WALL_DAYS), budget = (n) => BUDGET.find(([x]) => x === +n)?.[1] || won(n);
const wallOf = (c, id) => (/^[0-9a-f]{24}$/.test(id) ? c.db.prepare('SELECT * FROM walls WHERE id = ? AND created >= ?').bind(id, fresh()).first() : null);
const shortWall = (c, k) => (/^[0-9a-f]{12}$/.test(k) ? c.db.prepare('SELECT * FROM walls WHERE id LIKE ? AND created >= ?').bind(`${k}%`, fresh()).first() : null);
const wallCount = async (c) => +(await c.db.prepare('SELECT COUNT(*) n FROM walls WHERE created >= ?').bind(fresh()).first()).n;
const hungOn = async (c, id) => (await c.db.prepare(`SELECT h.x, h.y, h.note, h.id hid, w.*, a.name artist, a.visit * a.trust visit FROM hangs h JOIN works w ON w.id = h.work_id JOIN artists a ON a.id = w.artist_id WHERE ${OPEN} AND w.state = 'on' AND h.wall_id = ? ORDER BY h.created`).bind(today(), id).all()).results;
const myWall = async (c) => { const id = /(?:^|; )dnhl=([0-9a-f]{24})/.exec(c.req.headers.get('cookie') || '')?.[1], w = id && await wallOf(c, id); return w ? { ...w, n: (await hungOn(c, id)).length } : null; };
const dropWall = async (c, w) => { await c.db.batch([c.db.prepare('DELETE FROM hangs WHERE wall_id = ?').bind(w.id), c.db.prepare('DELETE FROM walls WHERE id = ?').bind(w.id)]); await c.env.IMAGES.delete(w.img); };
const wallPic = async (c, w) => { const o = w && await c.env.IMAGES.get(w.img); return o ? new Response(o.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex', 'x-content-type-options': 'nosniff' } }) : new Response('없음', { status: 404 }); };
form('/wall', async (c, v, e) => {
  const my = await myWall(c), towns = await openCities(c);
  return page({ title: '벽만 보여주세요', back: '/buy/home', index: true, url: `${c.base}/wall`, desc: '빈 벽 사진 한 장이면 됩니다. 우리지역 작가들이 작품을 골라 걸어 보여드리고, 마음에 들면 들고 가서 진짜 걸어봅니다. 안 사면 도로 가져갑니다.', body: `${my ? row(`/wall/${my.id}`, '내 벽 보기', +my.n ? `작품 ${my.n}점이 걸렸습니다` : '작가들에게 보여주고 있습니다') : ''}<div><h1>벽만 보여주세요<br>작가들이 골라드립니다</h1><p class="sub">먼저 <strong class="good">사진 속 벽에</strong> 걸어 보내드립니다. 마음에 들면 <strong class="good">작가가 들고 가서 진짜 걸어봅니다.</strong></p></div>${err(e)}<form method="post" enctype="multipart/form-data">${photo('img', '', '벽 사진 고르기<small>바로 찍으셔도 됩니다</small>', false, 1600)}${radios('span', '사진 속 벽의 가로는? (3인 소파가 2m쯤입니다)', SPANS, +v.span || 300, true)}${radios('won', '얼마까지 생각하세요?', BUDGET, v.won === undefined ? '' : +v.won, true)}${wide() ? field('where', '어느 동네인가요?', v, { attr: 'maxlength="30" placeholder="예) 충주 연수동"' }) + (citiesIn(v.where || '').length > 1 ? radios('city', '어느 지역인가요?', citiesIn(v.where).map((k) => [k, CITIES[k].n]), v.city) : '') : cityPick('어느 지역에 계세요?', towns, towns.includes(v.city) ? v.city : towns.includes(c.home) ? c.home : '')}${field('phone', '걸리면 문자로 알려드릴 번호 (안 적어도 됩니다)', v, { optional: true, type: 'tel', attr: 'inputmode="numeric" autocomplete="tel" placeholder="010-0000-0000" maxlength="13"' })}<p class="note">사진은 <strong class="good">확인된 작가와 한점만</strong> 보고 ${WALL_DAYS}일 뒤 지웁니다. 전화번호는 작가에게 보이지 않습니다. <strong class="hot">얼굴이나 주소가 나오지 않게</strong> 찍어주세요.</p>${agree}${go('작가들에게 보여주기')}</form>${cfg.trial ? row('/wall/example', '이렇게 걸려서 옵니다', '견본 화면 보기') : ''}` });
}, async (c, f) => {
  const pick = (k, list, msg) => { const x = String(f.get(k) ?? ''), n = +x; if (!x || !list.some(([y]) => y === n)) throw new Bad(msg); return n; };
  const span = pick('span', SPANS, '벽의 넓이를 골라주세요.'), n = pick('won', BUDGET, '얼마까지 생각하시는지 골라주세요.'), p = String(f.get('phone') ?? '').trim() ? phone(f) : '', city = wide() ? placeOf(text(f, 'where', '동네를', 30, 2), f.get('city')) : (await openCities(c)).includes(f.get('city')) ? f.get('city') : 'chungju'; consent(f);
  await limit(c, `wall|${c.ip}`, 30, 3600);
  const img = await saveImage(c, f.get('img'), 'wall'); if (!img) throw new Bad('벽 사진을 골라주세요.');
  const id = rid(12); await c.db.prepare('INSERT INTO walls (id, img, span, won, phone, city, created) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, img, span, n, p, city, kst()).run();
  return to(`/wall/${id}?new=1`, `dnhl=${id}; Path=${cfg.prefix || '/'}; HttpOnly; Secure; SameSite=Lax; Max-Age=${WALL_DAYS * 86400}`);
});
// 새로 올라온 벽 작품
const freshWalls = async (c, where, n) => (await c.db.prepare(`SELECT w.*, a.name artist, a.visit * a.trust visit FROM works w JOIN artists a ON a.id = w.artist_id WHERE w.live = 1 AND w.state = 'on' AND w.id NOT LIKE 'sample%' AND w.kind IN ('paint', 'photo', 'letter') AND w.city IN (${quoted(await openCities(c))}) AND ${where} ORDER BY w.created DESC LIMIT ${n}`).all()).results;
// 아직 걸린 작품이 없을 때 스스로 걸어보는 작품: 예산에 맞는 것부터
const fitsWall = async (c, n) => {
  const results = (await freshWalls(c, 'w.w > 0', 200)).concat((await samples(c)).filter((w) => w.state === 'on' && isWall(w.kind) && +w.w > 0));
  const ok = results.filter((w) => (n < 0 ? w.rent > 0 : !n || w.won <= n)); return (ok.length ? ok : results).sort((a, b) => isSample(a.id) - isSample(b.id) || b.w - a.w).slice(0, 12);
};
// 견본: 시험 운영에서만 보이며 저장하지 않는다
const HUNG_SAMPLE = [['sampleautumn', 0.5, 0.3, '소파가 낮아서 가로로 넓은 그림이 어울립니다.'], ['samplequiet', 0.5, 0.3, '벽이 밝아서 흑백 사진을 걸면 차분해집니다.'], ['samplevase', 0.68, 0.32, '작은 그림은 옆으로 비켜 걸어도 예쁩니다.']];
on('GET', '/wall/example', async (c) => {
  if (!cfg.trial) return missing();
  const l = (await Promise.all(HUNG_SAMPLE.map(async ([id, x, y, note]) => { const w = await openWork(c, id); return w && { ...w, x, y, note }; }))).filter(Boolean); if (!l.length) return missing();
  return page({ title: '벽 견본', back: '/wall', nav: false, body: `<p class="note"><b>견본 화면입니다.</b> 실제 작가가 보낸 것이 아닙니다.</p><div><h1>작가 ${new Set(l.map((w) => w.artist_id)).size}명이<br>작품을 걸었습니다</h1><p class="sub">옆으로 넘겨보세요. 손으로 끌어 옮길 수도 있습니다.</p></div>${wallBox(c, l, '', { room: 1 })}<a class="go dark" href="/wall">내 벽 사진 올리기</a>` });
});
on('GET', '/wall/:id/photo', async (c, id) => wallPic(c, await wallOf(c, id)));
on('POST', '/wall/:id/close', async (c, id) => { const w = await wallOf(c, id); if (w) await dropWall(c, w); return to('/', `dnhl=; Path=${cfg.prefix || '/'}; HttpOnly; Secure; SameSite=Lax; Max-Age=0`); });
on('GET', '/wall/:id', async (c, id) => {
  const w = await wallOf(c, id); if (!w) return missing();
  const hung = await hungOn(c, id), l = hung.length ? hung : (await fitsWall(c, +w.won)).map((x) => ({ ...x, x: 0.5, y: 0.34 })), people = new Set(hung.map((x) => x.artist_id)).size;
  const ready = hung.length || +(await c.db.prepare(`SELECT COUNT(*) n FROM artists a WHERE ${OPEN} AND a.id NOT LIKE 'sample%'`).bind(today()).first()).n;
  return page({ title: '내 벽', back: '/', nav: false, body: `<div><h1>${hung.length ? `작가 ${people}명이<br>작품을 걸었습니다` : '작가들에게<br>보여주고 있습니다'}</h1><p class="sub">${hung.length ? '옆으로 넘겨보세요. 손으로 끌어 옮길 수도 있습니다.' : `작품이 걸리면 이 화면에 나옵니다. ${l.length ? '<strong class="good">기다리는 동안 먼저 걸어보세요.</strong>' : ''}`}</p></div>${ready ? '' : '<p class="note"><strong class="hot">지금은 작가가 아직 적어 늦을 수 있습니다.</strong> 새로 들어온 작가도 이 벽을 봅니다.</p>'}${l.length ? wallBox(c, l, +w.won < 0 ? 'shop' : '', { bg: `/wall/${id}/photo`, span: w.span }) : `<img class="hello" src="/wall/${id}/photo" alt="내 벽">`}<p class="note"><b>이 화면으로 다시 오셔야 볼 수 있습니다.</b> 카카오톡 “나와의 채팅”에 보내두세요.</p>${shareBtn({ url: `${c.base}/wall/${id}`, title: '내 벽에 걸린 작품', text: '작가들이 내 벽에 걸어준 작품을 보는 주소입니다.' }, '내 카카오톡에 보내두기', 'go line')}<p class="sub">크기는 어림한 모습입니다. 꼭 실물을 보고 결정하세요. 사진은 ${+w.created.slice(5, 7)}월 ${+w.created.slice(8, 10)}일에 올렸고 ${WALL_DAYS}일 뒤 지웁니다.</p><form method="post" action="/wall/${id}/close"><button class="text">지금 사진 지우고 마치기</button></form>` });
});

// ───────── 가게 벽 구독(시범): 직접 고르는 임대는 그대로 두고, 작가가 고르기부터 바꾸기까지 맡는 길을 따로 둔다. 가게를 찾는 것도 맡는 것도 작가라서 운영자가 할 일이 없다. 시범 동안 한점은 돈을 받지 않는다
const PLANS = [[3, 9, '작은 가게'], [5, 15, '카페, 식당'], [0, 0, '병원, 회사']], planText = (n) => (+n ? `작품 ${n}점, 월 ${PLANS.find(([x]) => x === +n)?.[1]}만 원` : '더 많이, 상의해서');
form('/space', async (c, v, e) => {
  const results = (await freshWalls(c, 'w.rent > 0 AND w.won <= 150 AND w.w > 0', 60)).concat((await samples(c)).filter((w) => w.state === 'on' && isWall(w.kind) && +w.w > 0 && w.rent > 0 && w.won <= 150)), l = results.sort((a, b) => isSample(a.id) - isSample(b.id) || (a.kind === 'photo') - (b.kind === 'photo') || b.w - a.w).slice(0, 8);
  return page({ title: '가게 벽 구독', back: '/buy/shop', index: true, url: `${c.base}/space`, desc: `작품 고르기, 걸기, 바꾸기까지 작가가 맡습니다. 우리 동네 작가의 진짜 작품을 월 ${PLANS[0][1]}만 원부터.`, body: `<div><h1>가게 벽,<br>작가가 맡습니다</h1><p class="sub">우리 동네 작가가 <strong class="good">진짜 작품</strong>을 골라 걸고, <strong class="good">3달마다 새 작품으로</strong> 바꿔드립니다.</p></div>${l.length ? wallBox(c, l, 'shop', { room: 1, pick: 1, plain: 1 }) : ''}
<ol class="three"><li><b>벽 보기</b><span>사진 한 장</span></li><li><b>걸어보기</b><span>작가가 와서</span></li><li><b>바꾸기</b><span>3달마다</span></li></ol>${err(e)}<form method="post" enctype="multipart/form-data"><fieldset><legend>몇 점이 좋으세요?</legend><div class="plans">${PLANS.map(([n, won, who]) => `<label><input type="radio" name="plan" value="${n}" ${String(v.plan ?? 5) === String(n) ? 'checked' : ''} required><span><b>${n ? `작품 ${n}점` : '더 많이'}</b><small>${who}</small></span><em>${n ? `월 ${won}만 원` : '상의'}</em></label>`).join('')}</div></fieldset>${field('name', '가게나 회사 이름', v, { attr: 'maxlength="40"' })}${field('place', '어느 동네인가요?', v, { attr: 'maxlength="30" placeholder="예) 충주 연수동"' })}${tel(v)}${photo('img', '', '벽 사진 고르기<small>나중에 보내셔도 됩니다</small>', false, 1600)}<p class="note"><b>시범 모집입니다.</b> 신청해도 <strong class="good">돈은 내지 않습니다.</strong> 걸어보고 마음에 드실 때 시작합니다. 전화번호는 <strong class="good">맡기로 한 작가에게만</strong> 보입니다.</p>${agree}${go('우리 가게 벽 신청하기')}</form>
<section class="worry"><h2>궁금하시죠?</h2>${[['작품이 마음에 안 들면요?', '걸어본 날 바로 바꾸거나, 시작하지 않으셔도 됩니다.'], ['사고 싶어지면요?', '걸려 있는 작품을 그대로 사실 수 있습니다. 값은 작가가 정한 값입니다.'], ['망가지면요?', '시작하기 전에 누가 얼마를 책임지는지 함께 적어둡니다.'], ['비용 처리가 되나요?', '사업에 쓰는 대여료는 비용으로 처리할 수 있는 경우가 많습니다. 정확한 것은 세무사에게 확인하세요.'], ['직접 고르고 싶어요', '아래에서 작가에게 바로 빌리셔도 됩니다. 걸고 바꾸는 일은 직접 챙기시고, <strong class="good">수수료는 0원</strong>입니다.']].map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</section>${row('/shop', '직접 골라서 빌리기', '작가와 직거래, 수수료 0원')}` });
}, async (c, f) => {
  const plan = String(f.get('plan') ?? ''); if (!PLANS.some(([n]) => String(n) === plan)) throw new Bad('몇 점이 좋은지 골라주세요.');
  const name = text(f, 'name', '가게 이름을', 40), place = text(f, 'place', '동네를', 30, 2), p = phone(f); consent(f); await limit(c, `space|${c.ip}`, 30, 3600);
  const from = c.url.searchParams.get('f') || '', by = /^\w{1,40}$/.test(from) && await c.db.prepare("SELECT id FROM artists WHERE id = ? AND state = 'on' AND trust = 1").bind(from).first();
  const img = await saveImage(c, f.get('img'), 'wall');
  await c.db.prepare('INSERT INTO spaces (id, name, place, phone, plan, img, by_id, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(rid(), name, place, p, +plan, img, by?.id || '', kst()).run();
  return to('/done/space');
});
const dropSpace = async (c, x) => { await c.db.prepare('DELETE FROM spaces WHERE id = ?').bind(x.id).run(); if (x.img) await c.env.IMAGES.delete(x.img); };

// ───────── 이용 순서: 때(언제) → 할 일 → 좋은 점. 시간이 흐르는 순서대로 한 줄로 내려간다
const GUIDE = {
  buy: { t: '살 때', h: '사기 전에, 우리 집에<br>걸어보고 삽니다', good: ['안 사면 도로 가져감', '직거래 수수료 0원'], go: ['/wall', '내 벽 사진 올리기'], s: [['art', '오늘, 1분', '벽 사진을 올립니다', '회원가입 없이 사진과 예산만 고릅니다.'], ['brush', '작가가 보면', '작품을 걸어 보냅니다', '사진 속 내 벽에 걸린 모습으로 받아 봅니다.'], ['ok', '마음에 드는 작품이 있으면', '들고 와 달라고 부탁합니다', '동네와 전화번호만 남깁니다. <strong class="hot">아직 돈을 보내지 마세요.</strong>'], ['home', '작가가 오는 날', '진짜 벽에 걸어봅니다', '집이 부담되면 가게나 작업실에서 봅니다. <strong class="good">안 사면 도로 가져갑니다.</strong>'], ['won', '마음에 들면', '그때 값을 치릅니다', '작가에게 직접 드립니다. <strong class="good">직거래라 수수료가 없습니다.</strong>']] },
  ask: { t: '부탁할 때', h: '필요한 것만 적으면<br>작가가 답합니다', good: ['세상에 하나뿐인 선물', '예산에 맞춰 고르기'], go: ['/ask', '작품 부탁하기'], s: [['pen', '오늘, 2분', '쓸 곳과 예산을 적습니다', '예) 개업 선물, 20만 원, 한 달 안'], ['talk', '답이 오면', '값과 날짜를 견줘봅니다', '작가마다 할 수 있는 것을 제안합니다.'], ['phone', '마음에 드는 작가를 고르면', '서로 전화번호가 보입니다', '<strong class="good">고르지 않은 작가에게는 보이지 않습니다.</strong>'], ['eye', '만나는 날', '작품을 보고 정합니다', '크기, 값, 받는 날, 계약금을 함께 적어둡니다. <strong class="hot">만나기 전에는 돈을 보내지 마세요.</strong>'], ['gift', '다 되는 날', '보고 받습니다', '약속한 대로 되었는지 보고 남은 값을 치릅니다.']] },
  rent: { t: '가게에 빌릴 때', h: '먼저 걸어보고<br>천천히 정합니다', good: ['큰돈 없이 원작을', '달마다 바꿔볼 수 있음'], go: ['/shop', '가게에 둘 작품 보기'], s: [['art', '오늘, 1분', '작품을 고릅니다', '작가가 빌려주기로 한 작품만 보입니다.'], ['phone', '바로 이어서', '가게 이름과 번호를 남깁니다', '고른 작품의 작가가 전화합니다.'], ['pen', '만나는 날', '보고 약속서를 적습니다', '기간, 보증금, <strong class="hot">깨졌을 때 물어줄 금액</strong>을 적습니다. 양식은 준비되어 있습니다.'], ['shop', '걸어둔 동안', '달마다 임대료를 드립니다', '작가에게 직접 드립니다. 직거래라 수수료가 없습니다.'], ['won', '약속한 날', '돌려주거나 삽니다', '<strong class="good">작가가 허락한 작품은 그동안 낸 임대료를 빼드립니다.</strong>']] },
  artist: { t: '작가', h: '올려두면<br>세 가지 길이 열립니다', good: ['첫 1년 무료', '판매 수수료 0원', '값은 작가가 정함'], go: ['/join', '작가로 시작하기'], s: [['brush', '오늘, 10분', '소개와 작품을 올립니다', '사진은 휴대전화로 찍어도 됩니다. <strong class="good">승인을 기다리지 않습니다.</strong> 처음 여는 지역은 확인된 작가 5명이 모이면 한꺼번에 공개됩니다.'], ['people', '바로 이어서', '확인을 받습니다', '확인된 동료 작가가 눌러주거나, 작품 옆에 번호 적은 종이를 두고 한 장 찍습니다. <strong class="good">전화는 드리지 않습니다.</strong>'], ['ok', '확인되면', '구매자의 벽이 열립니다', '구매자의 집 사진이라 확인된 작가에게만 보입니다. 그동안에도 작품은 계속 보입니다.'], ['share', '공개된 날 바로', '많이 알리고, 동료를 초대합니다', `내 링크로 온 사람이 많을수록 <strong class="good">내 작품이 분야 맨 위로</strong> 올라갑니다. 그림 ${MIN.paint}점처럼 분야마다 정한 수를 채우면 동료 초대가 열립니다.`, '/card', '초대 카드 보내기'], ['art', '벽이 올라오면', '구매자의 벽에 겁니다', '구매자가 올린 벽 사진에 내 작품을 걸어 보냅니다. <strong class="good">예산도 함께 보입니다.</strong>'], ['talk', '연락이 오면', '구매, 임대, 주문을 받습니다', '<strong class="good">다른 지역 구매자도 연락합니다.</strong> 번호가 내 페이지에 보입니다. 먼 곳은 <strong class="good">택배로 보내 걸어보게</strong> 할 수 있습니다. 주문은 <strong class="good">값과 날짜를 작가가 정해</strong> 답합니다.'], ['eye', '만나는 날', '실물을 보여줍니다', '<strong class="hot">보여주기 전에 돈을 받지 않습니다.</strong>'], ['won', '팔리면', '값은 모두 작가님 것입니다', '<strong class="good">직거래 수수료는 0원입니다.</strong>']] },
};
const guide = async (c, k) => {
  const g = GUIDE[k], artist = k === 'artist', tab = (href, i, t, d, on) => `<a href="${href}" ${on ? 'aria-current="page"' : ''}><i aria-hidden="true">${ico(i)}</i><span><b>${t}</b><small>${d}</small></span></a>`;
  return page({ title: artist ? '작가 이용 순서' : `${g.t} 이용 순서`, back: '/', index: true, open: artist, url: `${c.base}/guide${k === 'buy' ? '' : `/${k}`}`, desc: `한점 이용 순서. ${g.h.replace('<br>', ' ')}.`, body: `<nav class="sides" aria-label="누구신가요">${tab('/guide', 'home', '구매자', '작품 사기', !artist)}${tab('/guide/artist', 'brush', '작가', '작품 팔기', artist)}</nav>${artist ? '' : `<nav class="kinds three soft" aria-label="무엇을 하시나요">${['buy', 'ask', 'rent'].map((x) => `<a class="chip" href="/guide${x === 'buy' ? '' : `/${x}`}" ${x === k ? 'aria-current="true"' : ''}>${GUIDE[x].t}</a>`).join('')}</nav>`}<div><h1>${g.h}</h1>${artist ? REACH : `<ul class="goods">${g.good.map((x) => `<li>${x}</li>`).join('')}</ul>`}</div>${artist ? PERK + WHY : k === 'buy' ? tipRows() + row('/art', '직접 고르셔도 됩니다', '작품 구경하기') : k === 'rent' ? row('/space', '다 맡기고 싶으세요?', `가게 벽 구독, 월 ${PLANS[0][1]}만 원부터`) : ''}<ol class="flow">${g.s.map(([i, w, t, p, to, label]) => `<li${to ? ' class="key"' : ''}><i aria-hidden="true">${ico(i)}</i><div><small>${w}</small><b>${t}</b><p>${p}</p>${to ? `<a class="go" href="${to}">${label}</a>` : ''}</div></li>`).join('')}</ol>${k === 'buy' ? `<nav class="list">${Object.entries(DAYS).map(([x, d]) => row(`/for/${x}`, d.t, d.s)).join('')}</nav>` : ''}<a class="go" href="${artist && c.artist ? '/me' : g.go[0]}">${artist && c.artist ? '내 페이지로 가기' : g.go[1]}</a>${artist ? `<div class="list">${Object.values(TOOLS).map((x) => row(...x)).join('')}${tipRows('', 'artist')}</div>` : ''}` });
};
on('GET', '/guide', (c) => guide(c, 'buy'));
// 바탕화면 바로가기. 기기를 알아보고 맞는 안내 하나만 보여준다(view.js의 JS)
on('GET', '/app.webmanifest', () => new Response(JSON.stringify({ id: `${cfg.prefix}/`, name: SITE, short_name: SITE, description: '우리지역 작가의 작품을 직접 보고 만나는 곳', lang: 'ko', start_url: `${cfg.prefix}/`, scope: `${cfg.prefix}/`, display: 'standalone', background_color: '#ffffff', theme_color: '#ffffff', icons: [['icon-192.png', '192x192', 'any'], ['icon-512.png', '512x512', 'any'], ['icon-round.png', '512x512', 'maskable']].map(([f, sizes, purpose]) => ({ src: `${cfg.prefix}/${f}`, sizes, type: 'image/png', purpose })) }), { headers: { 'content-type': 'application/manifest+json' } }));
const steps3 = (l) => `<ol class="flow">${l.map(([i, t, p]) => `<li><i aria-hidden="true">${ico(i)}</i><div><b>${t}</b>${p ? `<p>${p}</p>` : ''}</div></li>`).join('')}</ol>`;
// ───────── 첫 화면에서 갈라진 두 길. 구매자는 어디에 둘지 → 살지 빌릴지, 작가는 파는 방법 → 입점 방법. 한 화면에서 하나만 묻는다
const BUY = {
  home: { t: '우리 집', s: '거실, 방, 현관', i: 'home', h: '우리 집에 둘 작품,<br>사실래요, 빌리실래요?', l: [['살래요', 'y', [['/wall', '작가에게 골라달라고 하기', '벽 사진만 올리면 걸어서 보여줍니다'], ['/art', '내가 직접 고르기', '집에 걸어보고 살 수 있는 작품도 있습니다']]], ['빌릴래요', 'b', [['/shop/list?for=home', '빌릴 작품 고르기', '달마다 임대료를 냅니다']]]] },
  shop: { t: '가게, 사무실', s: '카페, 식당, 병원, 회사', i: 'shop', h: '가게에 둘 작품,<br>사실래요, 빌리실래요?', l: [['살래요', 'y', [['/shop', '작품 골라서 사기', '여러 점을 한 번에 고를 수 있습니다']]], ['빌릴래요', 'b', [['/space', '작가에게 다 맡기기', `월 ${PLANS[0][1]}만 원부터, 3달마다 교체`], ['/shop', '내가 직접 골라 빌리기', '작품마다 임대료가 다릅니다']]]] },
  gift: { t: '선물할 거예요', s: '개업, 집들이, 생일', i: 'gift', h: '선물할 작품,<br>어떻게 찾을까요?', l: [['살래요', 'y', [['/for/gift', '예산에 맞춰 고르기', '값부터 보고 고릅니다'], ['/ask', '세상에 하나뿐인 선물 부탁하기', '작가들이 값과 날짜로 답합니다']]]] },
};
on('GET', '/buy', () => page({ title: '작품 찾기', back: '/', step: '1 / 2', body: `<h1>어디에 두실 건가요?</h1><nav class="menu" aria-label="어디에 두실 건가요">${Object.entries(BUY).map(([k, x]) => menu(`/buy/${k}`, x.i, x.t, x.s)).join('')}</nav>${row('/art', '아직 모르겠어요', '작품부터 구경하기')}` }));
on('GET', '/buy/:k', (c, k) => { if (!Object.hasOwn(BUY, k)) return missing(); const x = BUY[k]; return page({ title: `${x.t} 작품`, back: '/buy', step: '2 / 2', body: `<h1>${x.h}</h1>${x.l.map(([t, tone, l]) => `<section class="way2 ${tone}">${x.l.length > 1 ? `<h2>${t}</h2>` : ''}<div class="list">${l.map((r) => row(...r)).join('')}</div></section>`).join('')}<p class="note"><b>직거래라 수수료가 없습니다.</b> <strong class="hot">실물을 보기 전에는 돈을 보내지 마세요.</strong></p>` }); });
on('GET', '/sell', (c) => page({ title: '작가: 파는 방법과 입점 방법', back: '/', index: true, open: true, url: `${c.base}/sell`, desc: '그림, 사진, 서예, 도자기, 공예, 조각을 직접 파는 네 가지 방법과 입점 순서. 첫 1년 무료, 판매 수수료 0원.', body: `<div><h1>내 작품,<br>네 가지로 팔립니다</h1><ul class="goods"><li>첫 1년 무료</li><li>판매 수수료 0원</li><li>값은 작가가 정함</li></ul></div><ul class="ways4">${[['art', '바로 팔기', '작품을 올려두면 구매자가 연락합니다'], ['home', '벽에 걸어주기', '구매자의 벽 사진에 내 작품을 걸어 보냅니다'], ['shop', '빌려주기', '가게와 집에 걸고 달마다 받습니다'], ['pen', '주문받기', '선물, 간판 글씨를 부탁받아 만듭니다']].map(([i, t, p]) => `<li><i aria-hidden="true">${ico(i)}</i><b>${t}</b><small>${p}</small></li>`).join('')}</ul><h2>입점 방법</h2>${steps3([['me', '이름과 작업실 주소를 적습니다', '구매자에게는 동네까지만 보입니다'], ['talk', '나를 소개합니다', '두세 줄이면 됩니다'], ['art', '작품 사진과 값을 올립니다', '휴대전화로 찍은 사진이면 됩니다'], ['ok', '작가 확인을 받습니다', '작품 옆에 번호 적은 종이를 두고 한 장 찍습니다. <strong class="good">전화는 드리지 않습니다.</strong>']])}<a class="go" href="${c.artist ? '/me' : '/join'}">${c.artist ? '내 페이지로 가기' : '입점하기'}</a><div class="list">${row('/guide/artist', '더 자세히 보기', '가입부터 팔리는 날까지')}${c.artist ? '' : row('/login', '이미 가입했어요', '로그인')}${row('/card', '아는 작가에게 알려주기', '초대 카드 보내기')}</div>` }));
on('GET', '/app', () => page({ title: '바탕화면에 바로가기 만들기', back: '/', nav: false, body: `<h1>바탕화면에서<br>한 번에 여세요</h1><div class="icon-new"><img src="/icon-180.png" width="72" height="72" alt=""><span><b>한점</b><span>이 노란 아이콘이 생깁니다</span></span></div>
<div data-on="android"><a class="go" href="/app">바탕화면에 만들기</a><p>누르고 <strong class="good">설치</strong>나 <strong class="good">추가</strong>를 한 번 더 누르면 끝입니다. 아무 창도 안 뜨면 아래대로 해주세요.</p>${steps3([['dots', '인터넷 화면의 메뉴를 누릅니다', '점 세 개나 줄 세 개 모양입니다'], ['add', '‘홈 화면에 추가’를 누릅니다', '‘현재 페이지 추가’ 안에 있기도 합니다'], ['ok', '‘추가’를 누르면 끝']])}</div>
<div data-on="ios">${steps3([['up', '이 모양의 공유 버튼을 누릅니다', '화면 아래에 있습니다. 안 보이면 <b>점 세 개(···)</b>를 먼저 누르세요'], ['add', '‘홈 화면에 추가’를 누릅니다', '안 보이면 목록을 위로 밀어 올리세요'], ['ok', '오른쪽 위 ‘추가’를 누르면 끝']])}</div>
<div data-on="inapp" hidden><p>지금은 다른 앱 안에서 보고 계십니다. 아래 버튼을 누르면 인터넷 앱으로 옮겨서 이어집니다.</p><a class="go" href="/app">인터넷 앱으로 열기</a></div>
<div data-on="pc" hidden>${steps3([['add', '주소창 오른쪽 끝의 설치 단추를 누릅니다', '크롬과 엣지에서 됩니다'], ['ok', '‘설치’를 누르면 바탕화면에 생깁니다']])}</div>` }));
on('GET', '/guide/:k', (c, k) => (Object.hasOwn(GUIDE, k) ? guide(c, k) : missing()));

// ───────── 내 페이지: 구매자, 작가, 관리자. 아래 메뉴는 지금 들어와 있는 쪽으로 바로 연다
const meTabs = (on) => `<nav class="tabs t3" aria-label="누구로 보시나요">${[['my', '/my', '구매자'], ['me', '/me', '작가'], ['admin', '/admin', '관리자']].map(([k, u, t]) => `<a href="${u}" ${k === on ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
on('GET', '/my/go', (c) => to(c.artist ? '/me' : c.who === 'admin' ? '/admin' : '/my'));
// 좋아요한 작품에서 바로 사기: 가까우면 들고 가기, 멀면 택배, 둘 다 아니면 먼저 보기
const buyWay = (c, w) => { const near = citiesIn(c.info.place).includes(w.city); return atHome(w) && (near || !byPost(w)) ? ['?at=home', '우리 집에 걸어보기'] : byPost(w) ? ['?at=post', '택배로 걸어보기'] : oneOnly(w) ? ['', '먼저 보기'] : ['', '구매하기']; };
const HELD = { ask: '들고 와 달라고 부탁함', yes: '작가가 들고 오기로 함', no: '작업실에서 보기로 함', post: '택배로 부탁함', send: '택배로 보내기로 함', got: '받아서 걸어보는 중', keep: '사기로 함', ret: '돌려보내는 중' };
on('GET', '/my', async (c) => {
  const q = (t) => (c.cheer ? c.db.prepare(t).bind(c.cheer, today()).all().then((r) => r.results) : []), old = /(?:^|; )dnhj=([0-9a-f]{24})/.exec(c.req.headers.get('cookie') || '')?.[1];
  const W = 'w.*, a.name artist, a.town, a.city, a.home, a.visit * a.trust visit, a.post * a.trust post';
  const [likes, holds, wall, job] = await Promise.all([q(`SELECT ${W} FROM cheers k JOIN works w ON w.id = k.work_id JOIN artists a ON a.id = w.artist_id WHERE k.who = ? AND ${OPEN} ORDER BY CASE WHEN w.state = 'on' THEN 0 ELSE 1 END, k.created DESC LIMIT 100`), q(`SELECT h.way, h.until, h.due, w.id, w.title, w.img, w.won, a.name artist FROM holds h JOIN works w ON w.id = h.work_id JOIN artists a ON a.id = w.artist_id WHERE h.who = ? AND ${OPEN} ORDER BY h.created DESC`), myWall(c), old ? jobOf(c, old) : null]), held = new Set(holds.map((h) => h.id)), i = c.info, any = INFO.some((k) => i[k]);
  const mini = (w, sub) => `<a class="mini" href="/art/${w.id}"><img src="/img/${w.img}" alt="" loading="lazy"><span><b>${esc(w.title)}</b><br>${sub}</span></a>`;
  return page({ title: '내 페이지', body: `${meTabs('my')}${holds.length ? `<h2>지금 잡아둔 작품 ${holds.length}점</h2>${holds.map((h) => mini(h, `${won(h.won)} · ${h.until || HELD[h.way] ? `<strong class="good">${HELD[h.way] || `${dayText(h.until)}까지 내 차례`}</strong>` : '차례를 기다리는 중'}`)).join('')}` : ''}<h2>좋아요한 작품 ${likes.length}점</h2>${likes.map((w) => { const [u, t] = buyWay(c, w); return `<div class="liked">${mini(w, `${esc(w.artist)} · ${townOf(w)}<br>${won(w.won)}`)}<div class="duo">${w.state !== 'on' ? '<p class="cheer">판매된 작품입니다</p>' : held.has(w.id) ? `<a class="cheer" href="/art/${w.id}">잡아둔 작품입니다</a>` : `<a class="cheer buy" href="/art/${w.id}/ask${u}">${t}</a>`}<form method="post" action="/art/${w.id}/like?my=1"><button class="cheer">좋아요 빼기</button></form></div></div>`; }).join('') || `<p class="note"><b>아직 좋아요한 작품이 없습니다.</b> 작품에서 좋아요를 누르면 여기에 모입니다.</p><a class="go" href="/art">작품 보러 가기</a>`}${wall ? row(`/wall/${wall.id}`, '내 벽 보기', +wall.n ? `작품 ${wall.n}점이 걸렸습니다` : '작가들에게 보여주고 있습니다') : ''}${job ? row(`/ask/${old}`, '보낸 부탁 보기', '작가의 답을 확인하세요') : ''}<h2>내 정보</h2>${any ? `<dl class="spec"><dt>이름</dt><dd>${esc(i.name) || '-'}</dd><dt>전화번호</dt><dd>${i.phone ? phoneText(i.phone) : '-'}</dd><dt>사는 동네</dt><dd>${esc(i.place) || '-'}</dd></dl>` : '<p class="sub">한 번 적어두면 구매할 때 저절로 채워집니다.</p>'}${row('/my/info', any ? '이사하셨나요? 정보 고치기' : '내 정보 적어두기', '이 휴대폰에만 저장됩니다')}` });
});
form('/my/info', (c, v, e) => { const i = e ? v : { ...c.info, phone: phoneText(c.info.phone) }, any = INFO.some((k) => c.info[k]); return page({ title: '내 정보', back: '/my', body: `<div><h1>내 정보</h1><p class="sub">구매할 때 저절로 채워집니다. <strong class="good">이 휴대폰에만 저장</strong>되고, 신청하기 전에는 누구에게도 보내지 않습니다.</p></div>${err(e)}<form method="post">${field('name', '이름', i, { attr: 'maxlength="20" autocomplete="name"', optional: true })}${field('phone', '전화번호', i, { type: 'tel', attr: 'inputmode="numeric" autocomplete="tel" placeholder="010-0000-0000" maxlength="13"', optional: true })}${field('place', '사는 동네', i, { attr: 'maxlength="20" placeholder="예) 충주시 연수동"', optional: true })}<p class="sub">이사하셨으면 동네만 고치면 됩니다. 가까운 작가의 작품부터 보여드립니다. 자세한 주소는 작가와 전화로 정합니다.</p>${go('저장하기')}</form>${any ? '<form method="post" action="/my/clear"><button class="text">이 휴대폰에서 지우기</button></form>' : ''}` }); }, async (c, f) => {
  const get = (k) => clean(String(f.get(k) ?? '').replace(/\s+/g, ' ').trim().slice(0, 20), ''), o = { name: get('name'), phone: String(f.get('phone') ?? '').trim() ? phone(f) : '', place: get('place') }, l = citiesIn(o.place);
  // 진행 중인 신청에도 새 전화번호와 동네를 알린다. 이미 택배를 보낸 것은 동네를 바꾸지 않는다
  if (c.cheer && (o.phone || o.place)) {
    const { results: hs } = await c.db.prepare('SELECT * FROM holds WHERE who = ?').bind(c.cheer).all();
    for (const h of hs) {
      const place = o.place && h.place && ['ask', 'post', 'yes'].includes(h.way) ? o.place : h.place, p = o.phone || h.phone, what = h.place && place !== h.place ? h.what.replace(h.place, place) : h.what;
      if (p === h.phone && place === h.place || p !== h.phone && await c.db.prepare('SELECT 1 FROM holds WHERE work_id = ? AND phone = ?').bind(h.work_id, p).first()) continue;
      await c.db.batch([c.db.prepare('UPDATE holds SET phone = ?, place = ?, what = ? WHERE id = ?').bind(p, place, what, h.id), c.db.prepare('UPDATE asks SET phone = ?, what = ? WHERE id = ?').bind(p, what, h.id)]);
    }
  }
  const headers = new Headers({ location: `${cfg.prefix}/my` }); headers.append('set-cookie', infoCookie(o));
  if (l.length === 1) headers.append('set-cookie', `dnhr=${l[0]}; Path=${cfg.prefix || '/'}; HttpOnly; Secure; SameSite=Lax; Max-Age=15552000`);
  return new Response(null, { status: 303, headers });
});
on('POST', '/my/clear', () => to('/my', infoCookie({ name: '', phone: '', place: '' })));

// ───────── 작가 가입과 로그인
// 초대는 정식 작가만 할 수 있다
const inviter = async (c) => {
  const id = c.url.searchParams.get('by') || ''; if (!/^\w{1,40}$/.test(id)) return null;
  const a = await c.db.prepare("SELECT id, name FROM artists WHERE id = ? AND state = 'on' AND trust = 1 AND id NOT LIKE 'sample%'").bind(id).first();
  return a && grade(await worksOf(c, a.id)).full ? a : null;
};
on('GET', '/join/seat', async (c) => { const l = citiesIn((c.url.searchParams.get('q') || '').slice(0, 40)).filter((k) => joinable().includes(k)); return new Response(l.length === 1 ? await seatText(c, l[0]) : '', { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } }); });
form('/join', async (c, v, e) => {
  if (c.artist) return to('/me'); const by = await inviter(c), l = joinable(), now = l.includes(v.city) ? v.city : l.length > 6 ? '' : l.includes(c.home) ? c.home : l[0];
  return page({ title: by ? `${by.name} 작가의 초대` : '작가 입점', back: '/sell', step: '1 / 4', index: !by, open: !by, url: `${c.base}/join${by ? `?by=${by.id}` : ''}`, desc: '우리지역에서 활동하는 그림, 사진, 서예, 도자기, 공예, 조각 작가가 작품을 직접 파는 곳입니다. 첫 1년 무료, 판매 수수료 0원.', img: `${c.base}/card/artist-wide.jpg?v=10`, body: `${by ? '<img class="hello" src="/card/artist-wide.jpg?v=10" width="1200" height="630" alt="벽만 보고 있는 그 작품, 이제 앞을 보게 해주세요">' : ''}<div><h1>내 작품, 직접 파세요</h1>${REACH}</div>${PERK}${by ? `<p class="note"><b>${esc(by.name)} 작가님의 초대입니다.</b> 가입하시면 ${esc(by.name)} 작가님께 확인을 부탁드립니다.</p>` : ''}${row('/guide/artist', '순서 먼저 보기', '가입부터 팔리는 날까지')}${err(e)}<form method="post">${field('real', '이름', v, { attr: 'maxlength="20" autocomplete="name"' })}${tel(v, '연락처')}${wide() ? '' : cityPick('어느 지역에서 작업하세요?', l, now)}${field('addr', '작업실 주소', v, { attr: 'maxlength="100" autocomplete="street-address" placeholder="예) 충주시 연수동 12"' })}<p class="sub" data-seat="${cfg.prefix}/join/seat" aria-live="polite"></p>${wide() && citiesIn(v.addr || '').length > 1 ? radios('city', '어느 지역인가요?', citiesIn(v.addr).map((k) => [k, CITIES[k].n]), v.city) : ''}<label class="chk"><input type="checkbox" name="home" value="1" ${v.home ? 'checked' : ''}><span>집에서 작업합니다 (집 주소를 적어주세요)</span></label><p class="sub">구매자에게는 <strong class="good">동네까지만</strong> 보입니다. 자세한 주소와 이름은 확인하는 데만 씁니다.</p>${field('pass', '비밀번호 (6자 이상)', v, { type: 'password', attr: 'minlength="6" maxlength="60" autocomplete="new-password"' })}<details class="more" ${v.name || v.town || /동네/.test(e) ? 'open' : ''}><summary>활동 이름이 따로 있으세요?</summary><div>${field('name', '활동 이름', v, { optional: true, attr: 'maxlength="20" placeholder="구매자에게 보이는 이름"' })}${field('town', '동네 (주소와 다르게 보이려면)', v, { optional: true, attr: 'maxlength="12" placeholder="동 이름만"' })}</div></details><div><label class="chk"><input type="checkbox" name="terms" value="1" required><span><a href="/terms" target="_blank">이용약관</a>에 동의합니다 (필수)</span></label>${agree}</div>${go('다음')}</form><a class="text" href="/login">이미 가입했어요</a>` });
}, async (c, f) => {
  const real = text(f, 'real', '이름을', 20), name = text(f, 'name', '활동 이름을', 20, 0) || real, p = phone(f), addr = text(f, 'addr', '작업실 주소를', 100, 5), town = text(f, 'town', '동네를', 12, 0) || townIn(addr), pass = String(f.get('pass') ?? '');
  const l = joinable(), at = wide() ? placeOf(addr, f.get('city')) : l.length > 1 ? String(f.get('city') ?? '') : l[0]; if (!l.includes(at)) throw new Bad('작업하시는 지역을 골라주세요.');
  const cn = CITIES[at].word; if (!wide() && !addr.includes(cn)) throw new Bad(`${cn}에서 작업하는 작가만 입점할 수 있습니다. 주소를 ${cn}부터 적어주세요.`);
  if (pass.length < 6 || pass.length > 60) throw new Bad('비밀번호를 6자 이상으로 적어주세요.');
  if (!f.get('terms')) throw new Bad('이용약관에 동의해 주세요.'); consent(f);
  await limit(c, `join|${c.ip}`, 60, 3600);
  if (await c.db.prepare('SELECT 1 FROM artists WHERE phone = ?').bind(p).first()) throw new Bad('이미 가입된 번호입니다. 로그인해 주세요.');
  const id = rid(), by = await inviter(c), rec = { id, city: at, phone: p, pass: await passHash(c.env, pass), name, real_name: real, addr, town: town.replace(new RegExp(`^${cn}(시|군|특별시|광역시)?\\s+`), '') || town, home: f.get('home') ? 1 : 0, code: rid(10), plan: 10, created: kst() };
  await c.db.prepare(`INSERT INTO artists (${Object.keys(rec).join(', ')}) VALUES (${Object.keys(rec).map(() => '?').join(', ')})`).bind(...Object.values(rec)).run();
  // 초대한 작가가 "아는 작가가 맞습니다"를 눌러야 확인이 된다
  if (by) await c.db.prepare('INSERT INTO vouches (id, artist_id, by_id, name, org, created) VALUES (?, ?, ?, ?, ?, ?)').bind(rid(), id, by.id, by.name, '한점 작가', kst()).run();
  return to('/me/intro', await login(c, id));
});
// 동료가 여는 확인 화면. 가입하지 않은 협회나 동호회 사람도 할 수 있다
const byCode = (c, code) => c.db.prepare("SELECT * FROM artists WHERE code = ? AND code <> ''").bind(code).first();
form('/vouch/:code', async (c, v, e, code) => {
  const a = await byCode(c, code); if (!a) return missing(c);
  if (a.id === c.artist?.id) return to('/me');
  if (a.state === 'off' || +a.trust) return page({ title: '확인', body: done('확인이 이미 끝났습니다', '마음 써주셔서 고맙습니다.', row('/art', '작품 구경하기')) });
  const works = (await worksOf(c, a.id)).slice(0, 4), known = c.artist?.state === 'on';
  return page({ title: `${a.name} 작가 확인`, back: '/', share: { url: `${c.base}/vouch/${code}` }, body: `<h1>${esc(a.name)} 님을<br>아시나요?</h1><p>한점은 <strong class="good">동료가 확인해 준 작가</strong>만 소개합니다. 아는 분이 맞으면 확인해 주세요.</p><div class="who">${face(a)}<div><b>${esc(a.name)}</b><p>${townOf(a)}</p></div></div>${works.length ? `<div class="grid">${works.map((w) => card(w, `/img/${w.img}`)).join('')}</div>` : ''}${err(e)}<form method="post">${known ? `<p class="note"><b>${esc(c.artist.name)} 작가님</b> 이름으로 확인합니다.</p>` : `${field('name', '내 이름', v, { attr: 'maxlength="20" autocomplete="name"' })}${field('org', '활동하는 협회나 동호회', v, { attr: 'maxlength="30" placeholder="예) ○○미술협회"' })}${tel(v, '내 전화번호')}`}<div><label class="chk"><input type="checkbox" name="know" value="1" required><span><strong class="hot">직접 작품을 만드는 작가</strong>가 맞습니다 (필수)</span></label>${known ? '' : agree}</div>${go('확인해 주기')}</form><p class="sub">이름, 소속, 전화번호는 한점이 확인 전화를 드릴 때만 쓰고 공개하지 않습니다.</p>` });
}, async (c, f, code) => {
  const a = await byCode(c, code); if (!a || a.state === 'off' || +a.trust || a.id === c.artist?.id) return missing(c);
  if (!f.get('know')) throw new Bad('직접 작품을 만드는 작가가 맞는지 눌러주세요.');
  const known = c.artist?.state === 'on' && +c.artist.trust === 1, name = known ? c.artist.name : text(f, 'name', '이름을', 20), org = known ? '한점 작가' : text(f, 'org', '협회나 동호회를', 30), p = known ? c.artist.phone : phone(f);
  if (!known) consent(f); if (p === a.phone) throw new Bad('본인은 확인할 수 없습니다. 동료에게 부탁해 주세요.');
  await limit(c, `vouch|${c.ip}`, 60, 3600);
  await c.db.prepare('DELETE FROM vouches WHERE artist_id = ? AND (phone = ? OR (by_id <> ? AND by_id = ?))').bind(a.id, p, '', known ? c.artist.id : '-').run();
  await c.db.prepare("INSERT INTO vouches (id, artist_id, by_id, name, org, phone, state, created) VALUES (?, ?, ?, ?, ?, ?, 'yes', ?)").bind(rid(), a.id, known ? c.artist.id : '', name, org, p, kst()).run();
  if (known) await setTrust(c, a);
  return to('/thanks');
});
on('GET', '/thanks', async (c) => page({ title: '고맙습니다', body: TICK + done('확인해 주셔서 고맙습니다', '작가님이 고마워하실 겁니다.', row('/app', '바탕화면에 바로가기 만들기', '다음부터 한 번에 열기') + row('/join', '저도 작가예요', FREE) + row('/art', '작품 구경하기')) }));
form('/login', (c, v, e) => (c.artist ? to('/me') : page({ title: '작가 로그인', body: `${meTabs('me')}<h1>작가 로그인</h1>${err(e)}<form method="post">${tel(v)}${field('pass', '비밀번호', v, { type: 'password', attr: 'autocomplete="current-password"' })}${go('들어가기')}</form><a class="text" href="/join">처음이세요? 작가로 가입하기</a>` })), async (c, f) => {
  const p = phone(f); await limit(c, `in|${p}`, 10, 1800); await limit(c, `in|${c.ip}`, 200, 1800);
  const a = await c.db.prepare('SELECT id, pass FROM artists WHERE phone = ?').bind(p).first();
  const ok = await passOk(c.env, String(f.get('pass') ?? '').slice(0, 60), a?.pass ?? `${'0'.repeat(32)}:${'0'.repeat(64)}`);
  if (!a || !ok) throw new Bad('전화번호나 비밀번호가 맞지 않습니다.');
  return to('/me', await login(c, a.id));
});
on('POST', '/logout', async (c) => { if (c.token) await c.db.prepare('DELETE FROM sessions WHERE token = ?').bind(c.token).run(); return to('/', `dnhg=; Path=${cfg.prefix || '/'}; HttpOnly; Secure; SameSite=Lax; Max-Age=0`); });

// ───────── 내 작가 페이지
const mine = (fn) => (c, ...p) => (c.artist ? fn(c, ...p) : to('/login'));
on('GET', '/me', mine(async (c) => {
  const a = c.artist, all = (q, ...b) => c.db.prepare(q).bind(...b).all().then((r) => r.results), on = a.state === 'on', here = on && stageOf(a.city) !== 'open' ? (await manned(c))[a.city] || 0 : CITY_MIN, live = on && here >= CITY_MIN;
  const [works, asks, known, guests, jobs] = await Promise.all([worksOf(c, a.id), all('SELECT * FROM asks WHERE artist_id = ? AND done = 0 AND seen = 0 ORDER BY created DESC LIMIT 50', a.id), all("SELECT * FROM vouches WHERE artist_id = ? AND state <> 'no'", a.id), on ? all("SELECT v.id, g.name, g.town, g.city FROM vouches v JOIN artists g ON g.id = v.artist_id WHERE v.by_id = ? AND v.state = 'wait' ORDER BY v.created", a.id) : [], live ? all("SELECT j.id, b.id bid, b.picked FROM jobs j LEFT JOIN bids b ON b.job_id = j.id AND b.artist_id = ? WHERE j.state = 'open'", a.id) : []]);
  await Promise.all([...new Set((await all('SELECT work_id FROM holds WHERE artist_id = ?', a.id)).map((h) => h.work_id))].map((id) => queue(c.db, id)));
  const [line, qs] = await Promise.all([all('SELECT * FROM holds WHERE artist_id = ? ORDER BY created, id', a.id), all("SELECT q.*, w.title FROM questions q JOIN works w ON w.id = q.work_id WHERE q.artist_id = ? AND q.answer = '' ORDER BY q.created LIMIT 30", a.id)]), first = line.filter((h) => h.until), ids = new Set(first.map((h) => h.id));
  const news = jobs.filter((j) => !j.bid).length, walls = live ? await wallCount(c) : 0, shops = live ? await spacesFor(c) : [], chose = jobs.filter((j) => +j.picked).length;
  if (a.state === 'draft' && !a.intro) return to('/me/intro');
  if (a.state === 'draft' && !works.length) return to('/me/work/new');
  const gr = grade(works), goal = !on || gr.full ? '' : `<section class="safe"><b>정식 작가까지 ${KIND[gr.k]} ${gr.left}점 남았습니다</b><progress class="bar" max="${MIN[gr.k]}" value="${gr.n}" aria-label="${MIN[gr.k]}점 가운데 ${gr.n}점"></progress><p class="mins">${Object.keys(MIN).map((k) => `<span>${KIND[k]} <b>${MIN[k]}점</b></span>`).join('')}</p><p>한 분야만 채우면 <strong class="good">정식 작가</strong>가 되고, <strong class="good">동료 작가 초대</strong>가 열립니다. 팔린 작품도 셉니다.</p></section>`;
  // 내 링크로 온 사람과 분야 순위
  let reach = '';
  if (live && a.until >= today() && works.some((w) => w.state === 'on')) {
    const k = works.some((w) => w.state === 'on' && w.kind === gr.k) ? gr.k : works.find((w) => w.state === 'on').kind, [l, v] = await Promise.all([ranking(c, k, a.city), all('SELECT COUNT(*) n FROM visits WHERE artist_id = ? AND created >= ?', a.id, since())]), at = l.findIndex((x) => x.id === a.id), me = l[at]?.score ?? 0, up = at < TOP && me >= TOP_MIN, need = Math.max(TOP_MIN, at >= TOP ? l[TOP - 1].score + 1 : 0) - me;
    const sh = { url: `${c.base}/artist/${a.id}`, title: `${a.name} 작가의 작품`, text: `${SITE}에 제 작품을 올렸습니다. 다른 작가들 작품도 함께 구경 오세요.` };
    reach = `<section class="safe reach"><b>최근 ${SPAN}일, 내 링크로 온 사람 <em>${v[0].n}명</em></b><p class="big-line">${up ? `<strong class="good">지금 ${KIND[k]} 분야 맨 위에 보이고 있습니다</strong> (${at + 1}번째)` : `<strong class="good">${need}명만 더 오면</strong> ${KIND[k]} 분야 맨 위에 보입니다`}</p>${shareBtn(sh, '내 작품 보내기')}<p>내 지인은 다른 작가의 구매자가, <strong class="good">다른 작가의 지인은 내 구매자가 될 수 있습니다.</strong> 모두가 보낼수록 모두에게 기회가 옵니다. <a href="/me/share">자세히 보기</a></p></section>`;
  }
  const yes = known.filter((k) => k.state === 'yes'), hold = known.find((k) => k.state === 'wait');
  const s = { url: `${c.base}/vouch/${a.code}`, title: `${a.name} 작가 확인 부탁`, text: `${a.name}입니다. ${SITE}에 작가로 입점합니다. 제가 작가가 맞다고 확인 부탁드립니다.` };
  const came = a.free ? await brought(c, a.id, nextYear(a.free, -1), a.free) : 0;
  const check = !on || +a.trust ? '' : `<section class="safe"><b>확인되면 구매자의 벽에 걸 수 있습니다</b><p>${proved(a) ? '<strong class="good">확인 사진을 잘 받았습니다.</strong> 한점이 보면 벽이 열립니다. 전화는 드리지 않습니다.' + (live ? ' 그동안에도 작품은 계속 보이고 문의도 받습니다.' : '') : `${live ? '작품은 이미 공개되었습니다. ' : '확인된 작가만 지역의 작가 수에 셉니다. '}구매자의 집 사진을 지키려고, 벽 보기와 집 방문은 확인된 작가에게만 엽니다.`}</p>${a.proof === 'redo' ? '<p class="hot">확인 사진을 알아보기 어렵습니다. 다시 한 장 부탁드립니다.</p>' : ''}${proved(a) ? '' : '<a class="go" href="/me/proof">확인 사진 찍기</a>'}<p>${hold ? `${esc(hold.name)} 작가님이 아는 분이라고 눌러주시면 바로 열립니다.` : yes.length ? `${esc(yes[0].name)} 님이 확인해 주셨습니다.` : '이미 확인된 한점 작가가 링크를 열어 눌러주면 <strong class="good">바로 열립니다.</strong>'}</p>${yes.length ? '' : shareBtn(s, '동료에게 확인 부탁하기', 'go line')}</section>`;
  const top = a.state === 'draft' ? `<p class="note"><b>구매자에게 이렇게 보입니다.</b> 마음에 드시면 아래 단추를 눌러주세요.</p>`
    : on && !live ? `<section class="safe"><b>${cityOf(a)} 작가 ${CITY_MIN - here}명이 더 모이면 열립니다</b><progress class="bar" max="${CITY_MIN}" value="${here}" aria-label="${CITY_MIN}명 가운데 ${here}명"></progress><p>확인된 작가가 ${CITY_MIN}명이 되면 <strong class="good">${cityOf(a)}의 모든 작품이 한꺼번에 전국에 공개</strong>됩니다. 지금 <b>${here}명</b>입니다. 아는 작가에게 알려주세요.</p>${shareBtn({ url: `${c.base}/join`, title: CARD.artist.title, text: `${cityOf(a)}에서 함께 시작할 작가를 찾습니다. ${FREE}입니다. ${CARD.artist.text}` }, '아는 작가에게 알리기')}</section>`
    : a.state === 'off' ? `<p class="err">지금은 페이지가 닫혀 있습니다.</p>` : `<p class="note"><b>구매자에게 보이고 있습니다.</b>${a.free >= today() ? `<br><strong class="good">${+a.free.slice(0, 4)}년 ${+a.free.slice(5, 7)}월 ${+a.free.slice(8)}일까지 무료</strong>입니다.</p><section class="safe"><b>${came >= BRING ? '다음 1년도 무료입니다' : `구매자 ${BRING - came}명만 더 오면 다음 1년도 무료`}</b><progress class="bar" max="${BRING}" value="${Math.min(came, BRING)}" aria-label="${BRING}명 가운데 ${came}명"></progress><p>올해 내 링크로 처음 온 분이 <b>${came}명</b>입니다.${came >= BRING ? '' : ` 아래 <strong class="good">내 작품 보내기</strong>로 알려주세요.${a.asked >= nextYear(a.free, -1) ? '' : ' 그때까지 구매 문의가 없어도 한 해 더 무료입니다.'}`}</p></section><p class="sub">그 뒤는 연 ${FEE}만 원` : ''}</p>`;
  return page({ title: '내 페이지', me: true, share: live ? { url: `${c.base}/artist/${a.id}`, title: `${a.name} 작가의 작품` } : undefined, step: a.state === 'draft' ? '4 / 4' : '', wide: true, body: `${a.state === 'draft' ? '' : meTabs('me')}${top}${check}${shops.some((x) => !x.artist_id) ? row('/me/spaces', `벽을 맡길 가게 ${shops.filter((x) => !x.artist_id).length}곳`, '맡으면 매달 들어옵니다') : ''}${walls && +a.trust ? row('/me/walls', `벽 ${walls}곳이 작품을 기다립니다`, '내 작품을 걸어 보내세요') : ''}${chose || news ? row('/me/jobs', chose ? `작가님을 고른 부탁 ${chose}건` : `새로 들어온 부탁 ${news}건`, chose ? '전화번호가 보입니다. 지금 전화해 보세요' : '작품을 만들어 달라는 구매자가 있습니다') : ''}${guests.map((x) => `<div class="ask"><p><b>${esc(x.name)}</b> (${townOf(x)}) 님이 작가님의 초대로 가입했습니다. <strong class="hot">아는 작가가 맞나요?</strong></p><form method="post" action="/me/vouch/${x.id}/yes">${go('네, 아는 작가입니다')}</form><form method="post" action="/me/vouch/${x.id}/no"><button class="text">모르는 사람입니다</button></form></div>`).join('')}${first.map((h) => { const n = line.filter((x) => x.work_id === h.work_id).length - 1; if (h.way === 'post') return `<div class="ask"><p><b>${esc(h.what)}</b><br><strong class="good">택배로 받아 ${POST_DAYS}일 걸어보고 싶어</strong> 하십니다</p><p class="sub">${esc(h.place)} · ${dayText(h.until)}까지 답해주세요. 수락하면 이름과 전화번호가 보입니다.</p><p class="sub">값은 걸어본 뒤에 받습니다. 보내는 택배비는 작가님, 돌아오는 택배비는 구매자가 냅니다. <strong class="hot">통화해 보고 마음이 놓이지 않으면 보내지 마세요.</strong></p><form method="post" action="/me/post/${h.id}/yes">${go('택배로 보내겠습니다')}</form><form method="post" action="/me/post/${h.id}/no"><button class="text">작업실에서만 보여드리겠습니다</button></form></div>`;
    if (OUT.includes(h.way)) { const late = h.way === 'got' && h.due < kst(), btn = (k, t, main) => `<form method="post" action="/me/post/${h.id}/${k}">${main ? go(t, 'line') : `<button class="text">${t}</button>`}</form>`; return `<div class="ask"><p><b>${esc(h.what)}</b><br>${{ send: '택배로 보내기로 하셨습니다', got: late ? '<strong class="hot">걸어보는 날이 지났습니다. 전화해 보세요</strong>' : `구매자가 받았습니다. <strong class="good">${dayText(h.due)}까지</strong> 걸어봅니다`, keep: '<strong class="good">사기로 하셨습니다.</strong> 값을 받을 방법을 전화로 정하세요', ret: '돌려보내기로 하셨습니다' }[h.way]}</p><a class="go" href="tel:${h.phone}">${esc(h.name)} 님 ${phoneText(h.phone)}</a>${h.way === 'send' ? POSTTIP : ''}${row(`/me/work/${h.work_id}/sold`, '값을 받았어요', '판매됨으로 바꾸기')}${h.way === 'send' ? btn('got', '구매자가 받았다고 하십니다') + `<form method="post" action="/me/hold/${h.id}"><button class="text">안 보내기로 했어요</button></form>` : btn('back', '작품을 돌려받았어요', 1)}</div>`; }
    if (h.way === 'ask') return `<div class="ask"><p><b>${esc(h.what)}</b><br>작품을 들고 와서 <strong class="good">직접 걸어봐 달라고</strong> 하십니다</p><p class="sub">${esc(h.place)} · ${dayText(h.until)}까지 답해주세요. 수락하면 전화번호가 보입니다.</p><form method="post" action="/me/home/${h.id}/yes">${go('들고 가겠습니다')}</form><form method="post" action="/me/home/${h.id}/no"><button class="text">작업실에서 보여드리겠습니다</button></form></div>`; return `<div class="ask"><p><b>${esc(h.what)}</b> ${h.way === 'yes' ? '들고 가기로 하셨습니다' : '먼저 보고 싶어 하십니다'}<br><strong class="hot">${dayText(h.until)}까지</strong>${n ? ` · 기다리는 분 ${n}명` : ''}</p><a class="go" href="tel:${h.phone}">${phoneText(h.phone)} 전화하기</a>${h.way === 'yes' ? '<p class="sub">날과 주소를 전화로 정하세요. <strong class="good">두 분이 함께 가셔도 됩니다.</strong> 못은 새로 박지 말고, <strong class="hot">걸어본 뒤에</strong> 값을 받아주세요. 옮기고 거는 동안은 작가님이 책임집니다.</p>' : '<p class="sub">구매자께는 <strong class="good">안 사셔도 괜찮다고</strong> 안내했습니다. 편하게 보여드리고, <strong class="hot">실물을 보여드린 뒤에</strong> 값을 받아주세요.</p>'}${+h.pay ? row(`/art/${h.work_id}/paper?n=${h.pay}`, '나눠 내기 약속서 열기', `${h.pay}달. 만나서 함께 채우세요`) : ''}${row(`/me/work/${h.work_id}/sold`, '사기로 하셨어요', '판매됨으로 바꾸기')}${h.way === 'yes' ? `<form method="post" action="/me/home/${h.id}/back"><button class="text">걸어봤지만 안 사셨어요</button></form>` : ''}<form method="post" action="/me/hold/${h.id}"><button class="text">${h.way === 'yes' ? '못 가게 됐어요' : '안 사기로 하셨어요'}${n ? ' (다음 분께 넘기기)' : ''}</button></form></div>`; }).join('')}${qs.map((q) => `<div class="ask"><p><b>${esc(q.title)}</b>에 질문이 왔습니다</p><p class="talk">${esc(q.note)}</p><a class="go" href="/me/question/${q.id}">답하기</a><form method="post" action="/me/question/${q.id}/delete"><button class="text">질문 지우기</button></form></div>`).join('')}${asks.filter((q) => !ids.has(q.id)).map((q) => `<div class="ask"><p><b>${esc(q.what)}</b> ${q.kind === 'shop' ? '작품을 빌리고 싶어 하십니다' : '작품을 보고 싶어 하십니다'}${q.name ? ` (${esc(q.name)})` : ''}</p><a class="go" href="tel:${q.phone}">${phoneText(q.phone)} 전화하기</a><p class="sub">${q.kind === 'shop' ? `<strong class="hot">깨지거나 잃어버렸을 때</strong> 물어줄 금액을 먼저 정하세요. <a href="/lease/${q.work_id}">임대 약속서 열기</a>` : '만나서 <strong class="hot">실물을 보여드린 뒤에</strong> 값을 받아주세요.'}</p><form method="post" action="/me/ask/${q.id}"><button class="text">연락했어요</button></form></div>`).join('')}
${reach}${goal}${profile(a, works, (w) => `/me/work/${w.id}`)}${a.state === 'draft' ? `<form method="post" action="/me/open">${go(stageOf(a.city) === 'open' || (await manned(c))[a.city] >= CITY_MIN ? '바로 공개하기' : '다 올렸습니다')}</form>` : ''}<div class="list">${on && gr.full && +a.trust ? row('/me/invite', '작가 초대하기', '동료 작가에게 보내기') : ''}${row('/me/work/new', '작품 더 올리기')}${live ? row('/me/share', '내 작품 자랑하기', '단톡방에 보내기') : ''}${live ? row('/card', '초대 카드 보내기', '작가와 지인에게') : ''}${live && +a.trust ? row('/me/spaces', '가게 벽 구독', '아는 가게에 보내고 매달 받기') : ''}${live && +a.trust ? row('/me/walls', '작품을 기다리는 벽', '구매자의 벽에 걸기') : ''}${live ? row('/me/jobs', '들어온 부탁', '선물과 주문 제작') : ''}${row('/me/intro', '소개 고치기')}${row('/guide/artist', '이용 순서 보기')}${row(...TOOLS.price)}${row(...TOOLS.size)}${live ? row(`/artist/${a.id}`, '구매자 화면으로 보기') : ''}${row('/app', '바탕화면에 바로가기 만들기', '다음부터 한 번에 열기')}</div><p class="sub">작품을 누르면 고치거나 팔린 것으로 바꿀 수 있습니다.</p><form method="post" action="/logout"><button class="text">로그아웃</button></form><a class="text" href="/me/leave">탈퇴하기</a>` });
}));
on('POST', '/me/hold/:id', mine(async (c, id) => { const h = await c.db.prepare('SELECT * FROM holds WHERE id = ? AND artist_id = ?').bind(id, c.artist.id).first(); if (h && !['got', 'keep', 'ret'].includes(h.way)) { await endTrial(c.db, id, 'off'); await endHold(c.db, h); await queue(c.db, h.work_id); } return to('/me'); }));
// 들고 가기 수락. 수락하면 날을 맞출 수 있게 순서를 일주일로 늘린다
on('POST', '/me/post/:id/:k', mine(async (c, id, k) => {
  const h = await c.db.prepare("SELECT * FROM holds WHERE id = ? AND artist_id = ? AND until <> ''").bind(id, c.artist.id).first(); if (!h) return to('/me');
  // 작품이 밖에 나가 있는 동안에는 차례가 저절로 넘어가면 안 되므로 넉넉히 잡아둔다
  if (['yes', 'no'].includes(k) && h.way === 'post') await c.db.batch([c.db.prepare('UPDATE holds SET way = ?, until = ? WHERE id = ?').bind(k === 'yes' ? 'send' : 'no', kst(k === 'yes' ? 180 : HOLD), id), c.db.prepare('UPDATE trials SET state = ? WHERE id = ?').bind(k, id)]);
  if (k === 'got' && h.way === 'send') await c.db.prepare("UPDATE holds SET way = 'got', due = ? WHERE id = ?").bind(kst(POST_DAYS), id).run();
  if (k === 'back' && ['got', 'keep', 'ret'].includes(h.way)) { await endTrial(c.db, id, 'back'); await endHold(c.db, h); await queue(c.db, h.work_id); }
  return to('/me');
}));
on('POST', '/me/home/:id/:k', mine(async (c, id, k) => {
  const h = await c.db.prepare("SELECT * FROM holds WHERE id = ? AND artist_id = ? AND until <> ''").bind(id, c.artist.id).first(); if (!h) return to('/me');
  if (['yes', 'no'].includes(k) && h.way === 'ask') await c.db.batch([c.db.prepare('UPDATE holds SET way = ?, until = ? WHERE id = ?').bind(k, kst(k === 'yes' ? 7 : HOLD), id), c.db.prepare('UPDATE trials SET state = ? WHERE id = ?').bind(k, id)]);
  if (k === 'back' && h.way === 'yes') { await endTrial(c.db, id, 'back'); await endHold(c.db, h); await queue(c.db, h.work_id); }
  return to('/me');
}));
const myQuestion = (c, id) => c.db.prepare('SELECT q.*, w.title FROM questions q JOIN works w ON w.id = q.work_id WHERE q.id = ? AND q.artist_id = ?').bind(id, c.artist.id).first();
form('/me/question/:id', mine(async (c, v, e, id) => {
  const q = await myQuestion(c, id); if (!q) return to('/me');
  return page({ title: '질문에 답하기', back: '/me', body: `<h1>${esc(q.title)}</h1><p class="say">${esc(q.note)}</p>${err(e)}<form method="post"><label class="f">답<textarea name="answer" rows="4" maxlength="300" required placeholder="예) 직사광선만 피하시면 괜찮습니다.">${esc(e ? v.answer : q.answer)}</textarea></label><p class="sub">답하면 질문과 답이 <strong class="hot">모두에게 보입니다.</strong></p>${go('답 올리기')}</form>` });
}), mine(async (c, f, id) => {
  const q = await myQuestion(c, id); if (!q) return to('/me');
  await c.db.prepare('UPDATE questions SET answer = ? WHERE id = ?').bind(clean(text(f, 'answer', '답을', 300, 2)), id).run();
  return to(`/art/${q.work_id}`);
}));
on('POST', '/me/question/:id/delete', mine(async (c, id) => { await c.db.prepare('DELETE FROM questions WHERE id = ? AND artist_id = ?').bind(id, c.artist.id).run(); return to('/me'); }));
// 들어온 부탁: 공개된 작가만 본다. 구매자가 고르기 전에는 이름과 전화번호를 보여주지 않는다
const working = (a) => a.state === 'on' && a.until >= today() && ['open', 'soon'].includes(stageOf(a.city));
on('GET', '/me/jobs', mine(async (c) => {
  if (!working(c.artist)) return to('/me');
  const kinds = new Set((await worksOf(c, c.artist.id)).map((w) => w.kind)), { results } = await c.db.prepare("SELECT j.*, b.id bid, b.won bwon, b.days, b.picked FROM jobs j LEFT JOIN bids b ON b.job_id = j.id AND b.artist_id = ? WHERE j.state = 'open' ORDER BY j.created DESC LIMIT 100").bind(c.artist.id).all();
  const fit = (j) => (j.picked ? 0 : j.bid ? 3 : j.kind && !kinds.has(j.kind) ? 2 : 1), l = results.sort((a, b) => fit(a) - fit(b));
  return page({ title: '들어온 부탁', back: '/me', body: `<div><h1>들어온 부탁 ${l.length}건</h1><p class="sub">할 수 있는 부탁에만 답하세요. <strong class="good">값과 날짜는 작가님이 정합니다.</strong></p></div>${l.map((j) => `<div class="ask"><p><b>${jobText(j)}</b></p><p class="talk">${esc(j.note)}</p>${j.picked ? `<p><strong class="good">작가님을 고르셨습니다.</strong> ${esc(j.name)}</p><a class="go" href="tel:${j.phone}">${phoneText(j.phone)} 전화하기</a><p class="sub">만나서 <strong class="hot">그동안 만든 작품을 보여드린 뒤에</strong> 계약금을 정하세요.</p>` : j.bid ? `<p class="sub">${won(j.bwon)}, ${esc(j.days)}라고 답하셨습니다. 고르면 여기에 전화번호가 보입니다.</p><a class="text" href="/me/job/${j.id.slice(0, 12)}">답 고치기</a>` : `<a class="go" href="/me/job/${j.id.slice(0, 12)}">답하기</a>`}</div>`).join('') || '<p>아직 들어온 부탁이 없습니다.</p>'}` });
}));
// 구매자가 올린 벽: 확인된 작가만 보고, 내 작품을 골라 걸어 보낸다
const trusted = (a) => working(a) && +a.trust === 1;
on('GET', '/me/walls', mine(async (c) => {
  if (!trusted(c.artist)) return to('/me');
  const { results } = await c.db.prepare('SELECT * FROM walls WHERE created >= ? ORDER BY created DESC LIMIT 60').bind(fresh()).all(), my = (await c.db.prepare('SELECT wall_id, COUNT(*) n FROM hangs WHERE artist_id = ? GROUP BY wall_id').bind(c.artist.id).all()).results, did = Object.fromEntries(my.map((x) => [x.wall_id, +x.n]));
  const l = byNear(c.artist.city, [...new Set(results.map((w) => w.city))]), at = (w) => l.indexOf(w.city), list = results.sort((a, b) => !!did[a.id] - !!did[b.id] || at(a) - at(b));
  return page({ title: '작품을 기다리는 벽', back: '/me', body: `<div><h1>${list.length ? `벽 ${list.length}곳이<br>작품을 기다립니다` : '아직 올라온 벽이<br>없습니다'}</h1><p class="sub">어울리는 내 작품을 골라 걸어 보내세요. 벽마다 <strong class="good">${HANGS}점까지</strong> 됩니다.</p></div>${list.map((w) => { const k = w.id.slice(0, 12); return `<a class="wallcard" href="/me/wall/${k}"><img src="/me/wall/${k}/photo" alt="구매자의 벽" loading="lazy"><span><b>${budget(w.won)}</b><small>${cityOf(w)} · 벽 ${w.span / 100}m쯤${+w.span === 600 ? '보다 넓음' : ''}</small></span><em>${did[w.id] ? `${did[w.id]}점 걸었음` : '작품 걸기'}</em></a>`; }).join('')}<p class="sub">벽 사진은 구매자의 집이나 가게입니다. <strong class="hot">저장하거나 다른 곳에 보내지 마세요.</strong></p>` });
}));
on('GET', '/me/wall/:k/photo', mine(async (c, k) => (trusted(c.artist) ? wallPic(c, await shortWall(c, k)) : missing())));
on('POST', '/me/wall/:k/down/:h', mine(async (c, k, h) => { await c.db.prepare('DELETE FROM hangs WHERE id = ? AND artist_id = ?').bind(h, c.artist.id).run(); return to(`/me/wall/${k}`); }));
form('/me/wall/:k', mine(async (c, v, e, k) => {
  const w = trusted(c.artist) && await shortWall(c, k); if (!w) return to('/me/walls');
  const did = (await hungOn(c, w.id)).filter((x) => x.artist_id === c.artist.id), all = (await worksOf(c, c.artist.id)).filter((x) => x.state === 'on' && isWall(x.kind) && +x.w > 0 && !did.some((d) => d.id === x.id));
  const n = +w.won, fit = (x) => (n < 0 ? x.rent > 0 : !n || x.won <= n), l = all.sort((a, b) => fit(b) - fit(a)).slice(0, 60).map((x) => ({ ...x, artist: x.size, x: 0.5, y: 0.34 })), full = did.length >= HANGS;
  const hung = did.map((d) => `<div class="mini"><img src="/img/${d.img}" alt=""><span><b>${esc(d.title)}</b><br>걸어 보냈습니다</span><form method="post" action="/me/wall/${k}/down/${d.hid}"><button class="text">내리기</button></form></div>`).join('');
  return page({ title: '이 벽에 걸기', back: '/me/walls', nav: false, body: `<div><h1>${full ? '잘 걸었습니다' : '어떤 작품이<br>어울릴까요?'}</h1><p class="sub">${cityOf(w)} · <strong class="good">${budget(w.won)}</strong></p></div>${hung}${err(e)}${full || !l.length ? `<img class="hello" src="/me/wall/${k}/photo" alt="구매자의 벽">${full ? `<p>구매자가 마음에 들면 <strong class="good">먼저 보기</strong>를 누르고, 전화번호가 내 페이지에 나옵니다.</p>` : `<p>벽에 걸 수 있는 작품(그림, 사진, 서예)이 ${did.length ? '더 ' : ''}없습니다.</p>${row('/me/work/new', '작품 올리기')}`}` : `${wallBox(c, l, n < 0 ? 'shop' : '', { bg: `/me/wall/${k}/photo`, span: w.span, pick: 1 })}<p class="sub">옆으로 넘겨 고르고, 손으로 끌어 자리를 잡으세요.${all.some(fit) ? '' : ' <strong class="hot">예산에 맞는 작품이 없습니다.</strong> 그래도 보내실 수 있습니다.'}</p><form method="post" class="hangup"><input type="hidden" name="work" value="${l[0].id}"><input type="hidden" name="x" value="0.5"><input type="hidden" name="y" value="0.34">${field('note', '한마디 (안 적어도 됩니다)', v, { optional: true, attr: 'maxlength="80" placeholder="예) 벽이 밝아서 짙은 그림이 어울립니다"' })}${go('이 작품 걸어 보내기')}</form>`}` });
}), mine(async (c, f, k) => {
  const w = trusted(c.artist) && await shortWall(c, k); if (!w) return to('/me/walls');
  const id = String(f.get('work') ?? ''), x = /^\w{1,40}$/.test(id) && await myWork(c, id); if (!x || x.state !== 'on' || !isWall(x.kind)) throw new Bad('걸 작품을 골라주세요.');
  const note = clean(text(f, 'note', '한마디를', 80, 0), ''), at = (q, d) => { const n = parseFloat(f.get(q)); return n >= 0 && n <= 1 ? Math.round(n * 1000) / 1000 : d; };
  if (+(await c.db.prepare('SELECT COUNT(*) n FROM hangs WHERE wall_id = ? AND artist_id = ?').bind(w.id, c.artist.id).first()).n >= HANGS) throw new Bad(`벽마다 ${HANGS}점까지 걸 수 있습니다.`);
  await c.db.prepare('INSERT INTO hangs (id, wall_id, artist_id, work_id, x, y, note, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (wall_id, work_id) DO NOTHING').bind(rid(), w.id, c.artist.id, id, at('x', 0.5), at('y', 0.34), note, kst()).run();
  return to(`/me/wall/${k}`);
}));
// 가게 벽 구독: 소개한 작가가 사흘 먼저 보고, 그 뒤에는 확인된 작가 모두가 본다. 맡기 전에는 가게 이름과 번호를 보여주지 않는다
const spacesFor = async (c) => (trusted(c.artist) ? (await c.db.prepare("SELECT * FROM spaces WHERE state <> 'end' AND (artist_id = ?1 OR (artist_id = '' AND (by_id = '' OR by_id = ?1 OR created < ?2))) ORDER BY CASE WHEN artist_id = '' THEN 0 ELSE 1 END, created LIMIT 40").bind(c.artist.id, kst(-3)).all()).results.sort((x, y) => citiesIn(y.place).includes(c.artist.city) - citiesIn(x.place).includes(c.artist.city)) : []);
const spaceShare = (c) => ({ url: `${c.base}/space`, title: '가게 벽, 작가가 맡습니다', text: `${c.artist.name}입니다. 가게 벽에 제 작품을 골라 걸고 3달마다 바꿔드립니다. 먼저 걸어보고 정하셔도 됩니다.` });
on('GET', '/me/spaces', mine(async (c) => {
  if (!trusted(c.artist)) return to('/me');
  const l = await spacesFor(c);
  return page({ title: '가게 벽 구독', back: '/me', share: spaceShare(c), body: `<div><h1>가게 벽을 맡으면<br>매달 들어옵니다</h1><p class="sub">작품을 골라 걸고 3달마다 바꿔주는 일입니다. <strong class="good">시범 동안에는 받은 돈이 모두 작가님 몫입니다.</strong></p></div>${l.map((x) => x.artist_id ? `<div class="ask"><p><b>${esc(x.name)}</b>${x.state === 'on' ? ' · <strong class="good">구독 중</strong>' : ''}<br>${esc(x.place)} · ${planText(x.plan)}</p><a class="go" href="tel:${x.phone}">${phoneText(x.phone)} 전화하기</a>${x.img ? `<a class="text" href="/me/space/${x.id}/photo">벽 사진 보기</a>` : ''}<p class="sub">먼저 걸어보고, 기간과 <strong class="hot">깨졌을 때 물어줄 금액</strong>을 적은 뒤 받으세요.</p>${x.state === 'new' ? `<form method="post" action="/me/space/${x.id}/on">${go('첫 달을 받았어요', true)}</form>` : ''}<form method="post" action="/me/space/${x.id}/end"><button class="text">${x.state === 'on' ? '구독이 끝났어요' : '안 하기로 하셨어요'}</button></form></div>` : `<div class="ask"><p><b>${planText(x.plan)}</b><br>${esc(x.place)}${x.by_id === c.artist.id ? ' · <strong class="good">작가님이 소개한 가게</strong>' : ''}</p><form method="post" action="/me/space/${x.id}/take">${go('제가 맡겠습니다')}</form><p class="sub">맡으면 가게 이름과 전화번호가 보입니다.</p></div>`).join('') || '<p>아직 신청한 가게가 없습니다.</p>'}<section class="safe"><b>단골 가게에 보내보세요</b><ol><li>아는 가게에 아래 단추로 보냅니다</li><li>가게가 신청하면 작가님께 먼저 보입니다</li><li>걸어보고, 매달 받습니다</li></ol><p>사흘 동안은 작가님에게만 보입니다. 그 뒤에는 다른 작가도 맡을 수 있습니다.</p></section>${shareBtn(spaceShare(c), '아는 가게에 보내기')}` });
}));
const mySpace = (c, id) => c.db.prepare('SELECT * FROM spaces WHERE id = ? AND artist_id = ?').bind(id, c.artist.id).first();
on('GET', '/me/space/:id/photo', mine(async (c, id) => { const x = await mySpace(c, id); return wallPic(c, x?.img ? x : null); }));
on('POST', '/me/space/:id/:k', mine(async (c, id, k) => {
  if (k === 'take' && (await spacesFor(c)).some((x) => x.id === id && !x.artist_id)) await c.db.prepare("UPDATE spaces SET artist_id = ? WHERE id = ? AND artist_id = ''").bind(c.artist.id, id).run();
  if (['on', 'end'].includes(k) && await mySpace(c, id)) await c.db.prepare('UPDATE spaces SET state = ? WHERE id = ?').bind(k, id).run();
  return to('/me/spaces');
}));
// 작가 화면 주소에는 부탁 번호의 앞부분만 쓴다. 전체 번호를 알면 구매자 화면이 열리기 때문이다
const openJob = (c, k) => (/^[0-9a-f]{12}$/.test(k) ? c.db.prepare("SELECT * FROM jobs WHERE id LIKE ? AND state = 'open'").bind(`${k}%`).first() : null);
form('/me/job/:id', mine(async (c, v, e, k) => {
  const j = await openJob(c, k); if (!j || !working(c.artist)) return to('/me/jobs');
  const old = await c.db.prepare('SELECT won, days, note FROM bids WHERE job_id = ? AND artist_id = ?').bind(j.id, c.artist.id).first(), x = e ? v : old || {};
  return page({ title: '부탁에 답하기', back: '/me/jobs', body: `<div><h1>이렇게 만들어<br>드리겠습니다</h1><p class="sub">${jobText(j)}</p></div><p class="say">${esc(j.note)}</p>${err(e)}<form method="post"><label class="f">어떻게 만들지 적어주세요<textarea name="note" rows="4" maxlength="300" required placeholder="예) 가게 이름을 붓으로 써서 액자에 넣어드리겠습니다.">${esc(x.note)}</textarea></label>${field('won', '값 (만 원)', x, { attr: 'inputmode="numeric" maxlength="5" data-num placeholder="작가님이 정하세요"' })}${field('days', '얼마나 걸리나요?', x, { attr: 'maxlength="20" placeholder="예) 2주면 됩니다"' })}<p class="note">구매자가 작가님을 고르면 <strong class="good">서로의 전화번호가 보입니다.</strong></p>${go('답 보내기')}</form>` });
}), mine(async (c, f, k) => {
  const j = await openJob(c, k); if (!j || !working(c.artist)) return to('/me/jobs');
  const note = text(f, 'note', '어떻게 만들지', 300, 5), n = price(f), days = text(f, 'days', '걸리는 시간을', 20);
  await c.db.prepare('INSERT INTO bids (id, job_id, artist_id, won, days, note, created) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (job_id, artist_id) DO UPDATE SET won = excluded.won, days = excluded.days, note = excluded.note').bind(rid(), j.id, c.artist.id, n, days, note, kst()).run();
  return to('/me/jobs');
}));
// 초대 카드 두 장. 보내면 카카오톡에서 카드 그림이 미리보기로 뜬다. 그림은 card/make.py로 만든다
const cardBox = (c, k, s) => { const x = CARD[k]; return `<section class="card-box"><h2>${x.t}</h2><img src="/card/${k}.jpg?v=10" width="1080" height="1350" alt="${x.alt}">${shareBtn(s || { url: c.base + x.path, title: x.title, text: x.text }, '카카오톡으로 보내기')}<a class="text" href="/card/${k}.jpg?v=10" download="hanjum-${k}.jpg">카드 그림 저장하기</a></section>`; };
on('GET', '/card', (c) => page({ title: '초대 카드', back: '/', wide: true, share: { url: `${c.base}/card` }, body: `<div><h1>마음을 전하는<br>카드 두 장</h1><p class="sub">누구나 보내실 수 있습니다. 모임에서는 그림을 저장해 QR코드를 보여주세요.</p></div>${c.artist ? WHY : ''}<div class="two">${cardBox(c, 'artist')}${cardBox(c, 'friend')}</div>` }));
on('GET', '/hello', async (c) => page({ title: CARD.friend.title, back: '/', index: true, url: `${c.base}/hello`, desc: CARD.friend.text, img: `${c.base}/card/friend-wide.jpg?v=10`, share: { url: `${c.base}/hello`, title: CARD.friend.title, text: CARD.friend.text }, body: `<h1>늘 인사하던 그분이<br>작가일지도 모릅니다</h1><img class="hello" src="/card/friend-wide.jpg?v=10" width="1200" height="630" alt=""><p>우리 동네에도 그리고, 빚고, 새기는 사람이 살고 있습니다. 작품은 직접 보고, 작가에게 바로 삽니다.</p><a class="go" href="/art">우리 동네 작품 보기</a><div class="list">${row('/card', '아는 작가에게 전하기', '초대 카드 보내기')}${row('/join', '저도 작가예요', FREE)}</div>` }));
on('GET', '/me/invite', mine(async (c) => {
  const a = c.artist; if (a.state !== 'on' || !+a.trust || !grade(await worksOf(c, a.id)).full) return to('/me');
  const n = +(await c.db.prepare("SELECT COUNT(*) n FROM vouches v JOIN artists g ON g.id = v.artist_id WHERE v.by_id = ? AND v.state = 'yes' AND g.state = 'on'").bind(a.id).first()).n;
  const s = { url: `${c.base}/join?by=${a.id}`, title: `${a.name} 작가의 초대`, text: `${a.name}입니다. 작업실에 세워둔 작품, 이제 함께 보여주면 좋겠습니다. 시작은 우리 지역이지만 전국에서 보고 살 수 있습니다. ${FREE}입니다.` };
  return page({ title: '작가 초대하기', back: '/me', share: s, body: `<h1>함께할 작가를<br>초대해 주세요</h1>${WHY}<section class="safe"><b>이렇게 진행됩니다</b><ol><li>동료 작가에게 초대를 보냅니다</li><li>동료가 가입하면 작가님께 알려드립니다</li><li><span><strong class="hot">아는 작가가 맞다고</strong> 눌러주세요</span></li></ol><p>작가님이 눌러주시면 그분도 <strong class="good">바로 확인된 작가</strong>가 되어 구매자의 벽을 봅니다. <strong class="hot">잘 아는 분만</strong> 눌러주세요.</p></section>${cardBox(c, 'artist', s).replace(CARD.artist.t, '함께 가는 카드').replace(/<a class="text"[^]*?<\/a>/, '')}${n ? `<p>지금까지 작가 <b>${n}명</b>을 초대하셨습니다.</p>` : ''}` });
}));
on('POST', '/me/vouch/:id/:k', mine(async (c, id, k) => { 
  const v = c.artist.state === 'on' && +c.artist.trust === 1 && ['yes', 'no'].includes(k) && await c.db.prepare("SELECT artist_id FROM vouches WHERE id = ? AND by_id = ? AND state = 'wait'").bind(id, c.artist.id).first(); if (!v) return to('/me');
  await c.db.prepare('UPDATE vouches SET state = ?, phone = ? WHERE id = ?').bind(k, c.artist.phone, id).run();
  if (k === 'yes') await setTrust(c, await c.db.prepare('SELECT * FROM artists WHERE id = ?').bind(v.artist_id).first());
  return to('/me');
}));
// 내 작품 자랑하기: 작가가 자기 작품을 단톡방에 보내는 것이 가장 큰 홍보다
on('GET', '/me/share', mine(async (c) => {
  const a = c.artist, id = c.url.searchParams.get('w') || '', w = /^\w{1,40}$/.test(id) ? await myWork(c, id) : null; if (a.state !== 'on' || a.until < today()) return to('/me');
  const s = w ? { url: `${c.base}/art/${w.id}`, title: `${w.title} - ${a.name}`, text: `${a.name} 작가의 ${KIND[w.kind]} ‘${w.title}’입니다.` } : { url: `${c.base}/artist/${a.id}`, title: `${a.name} 작가의 작품`, text: `${SITE}에 제 작품을 올렸습니다. 구경 오세요.` };
  const pic = w ? w.img : (await worksOf(c, a.id))[0]?.img;
  return page({ title: '자랑하기', back: '/me', share: s, body: `<h1>구매자에게 보이고 있습니다.<br>이제 자랑해 보세요</h1>${pic ? `<div class="mini"><img src="/img/${pic}" alt=""><span><b>${esc(w ? w.title : a.name)}</b><br>${w ? esc(a.name) : '내 작가 페이지'}</span></div>` : ''}${shareBtn(s, w ? '이 작품 보내기' : '내 페이지 보내기')}<p class="sub">가족, 친구, 동호회 단톡방에 보내면 사진과 함께 나갑니다. <strong class="hot">모르는 분께 광고처럼 보내지는 마세요.</strong></p>${WHY}${w ? row(`/me/work/${w.id}/label`, '작품 이름표 만들기', '작품 옆에 놓는 QR 카드') : ''}${row('/me', '내 페이지로 가기')}` });
}));
on('GET', '/me/work/:id/label', mine(async (c, id) => {
  const w = await myWork(c, id); if (!w || w.state === 'sold') return missing(c);
  const q = qrcode(0, 'L'); q.addData(`${c.base}/art/${id}?f=${c.artist.id}`); q.make();
  const n = q.getModuleCount(), rows = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (q.isDark(i, j) ? 1 : 0)).join(''));
  const data = { t: w.title, a: c.artist.name, s: [w.kind === 'paint' ? '' : KIND[w.kind], w.material, w.size].filter(Boolean), q: rows };
  return page({ title: '작품 이름표', back: `/me/work/${id}`, share: { url: `${c.base}/art/${id}`, title: w.title }, body: `<h1 class="noprint">작품 옆에 놓아두세요</h1><canvas class="label" width="1080" height="660" data-label="${esc(JSON.stringify(data))}" role="img" aria-label="${esc(w.title)} 이름표"></canvas><p class="noprint">휴대폰 카메라로 비추면 이 작품 화면이 열립니다. 명함 크기(90 × 55mm)입니다.</p>${cfg.trial ? '<p class="note noprint"><b>지금은 시험 운영 중입니다.</b> 정식 주소가 정해지면 QR이 바뀌니, 많이 인쇄하는 것은 그때 해주세요.</p>' : ''}<button type="button" class="go noprint" data-save>사진으로 저장하기</button><button type="button" class="go dark noprint" data-print>바로 인쇄하기</button>` });
}));
// 확인된 작가로 올린다. 첫 작가 자리도 이때 정해진다
const setTrust = async (c, a) => {
  if (!a || +a.trust) return;
  await c.db.prepare('UPDATE artists SET trust = 1 WHERE id = ?').bind(a.id).run(); await dropProof(c, a);
};
// 본인 확인 사진. 번호가 작가마다 달라 인터넷에서 받은 사진으로는 할 수 없다
const proved = (a) => a.proof.startsWith('wall'), proofNo = (a) => String((parseInt(a.code.slice(0, 6), 16) || 0) % 9000 + 1000);
const dropProof = async (c, a, to = '') => { await c.db.prepare('UPDATE artists SET proof = ? WHERE id = ?').bind(to, a.id).run(); if (proved(a)) await c.env.IMAGES.delete(a.proof); };
form('/me/proof', mine((c, v, e) => (c.artist.state !== 'on' || +c.artist.trust ? to('/me') : page({ title: '확인 사진', back: '/me', body: `<h1>작품 옆에 이 번호를<br>적어 함께 찍어주세요</h1><p class="proof">${proofNo(c.artist)}</p><p>종이에 번호를 크게 적고, <strong class="good">직접 만든 작품 옆에</strong> 두고 찍으시면 됩니다. 얼굴은 나오지 않아도 됩니다.</p>${err(e)}<form method="post" enctype="multipart/form-data">${photo('img', '', '확인 사진 찍기', false, 1400)}<p class="sub">한점만 보고, 확인이 끝나면 지웁니다. 구매자에게는 보이지 않습니다.</p>${go('보내기')}</form>` }))), mine(async (c, f) => {
  const a = c.artist; if (a.state !== 'on' || +a.trust) return to('/me'); await limit(c, `proof|${a.id}`, 10, 3600);
  const key = await saveImage(c, f.get('img'), 'wallproof'); if (!key) throw new Bad('확인 사진을 골라주세요.');
  await dropProof(c, a, key); return to('/me');
}));
on('POST', '/me/open', mine(async (c) => { await c.db.prepare("UPDATE artists SET state = 'on', until = ?, opened = ? WHERE id = ? AND state = 'draft' AND intro <> '' AND EXISTS (SELECT 1 FROM works WHERE artist_id = ?)").bind(FOREVER, today(), c.artist.id, c.artist.id).run(); await setFree(c); return to('/me'); }));
on('POST', '/me/ask/:id', mine(async (c, id) => { await c.db.prepare("UPDATE asks SET seen = 1, done = 1 WHERE id = ? AND artist_id = ?").bind(id, c.artist.id).run(); return to('/me'); }));
form('/me/intro', mine((c, v, e) => { const a = c.artist, d = a.state === 'draft'; return page({ title: '작가 소개', back: d && !a.intro ? '/' : '/me', step: d ? '2 / 4' : '', body: `<h1>작가님을 소개해 주세요</h1>${err(e)}<form method="post" enctype="multipart/form-data">${photo('photo', a.photo, '얼굴 사진<br>고르기', true, 500)}<label class="f">한마디<textarea name="intro" rows="5" maxlength="300" required placeholder="예) 흙을 빚어 그릇을 만듭니다.">${esc(v.intro ?? a.intro)}</textarea></label><label class="chk"><input type="checkbox" name="show" value="1" ${(e ? v.show : a.show_phone) ? 'checked' : ''}><span>구매자가 바로 전화할 수 있게 번호를 보여주기</span></label><label class="chk"><input type="checkbox" name="visit" value="1" ${(e ? v.visit : d && !a.intro ? 1 : +a.visit) ? 'checked' : ''}><span>작품을 들고 가서 걸어볼 수 있습니다<small>벽에 거는 작품만, 부탁이 올 때마다 직접 수락하십니다</small></span></label><label class="chk"><input type="checkbox" name="post" value="1" ${(e ? v.post : +a.post) ? 'checked' : ''}><span>먼 곳에는 택배로 보내 걸어보게 할 수 있습니다<small>20호쯤까지, ${POST_MAX}만 원까지만. 값은 걸어본 뒤에 받으니 통화해 보고 정하세요</small></span></label>${go(d ? '다음' : '저장하기')}</form>` }); }), mine(async (c, f) => {
  const a = c.artist, intro = text(f, 'intro', '한마디를', 300), key = await saveImage(c, f.get('photo'));
  await c.db.prepare('UPDATE artists SET intro = ?, photo = ?, show_phone = ?, visit = ?, post = ? WHERE id = ?').bind(intro, key || a.photo, f.get('show') ? 1 : 0, f.get('visit') ? 1 : 0, f.get('post') ? 1 : 0, a.id).run();
  if (key) await dropImage(c, a.photo);
  return to('/me');
}));
const workForm = (v, img, label) => {
  const k = KIND[v.kind] ? v.kind : 'paint', cm = 'inputmode="decimal" maxlength="5"', hang = (x) => `<div class="hang">${x}</div>`, put = (x) => `<div class="put">${x}</div>`;
  return `<form method="post" enctype="multipart/form-data"><fieldset><legend>어떤 작품인가요?</legend><div class="kinds">${Object.entries(KIND).map(([x, t]) => `<label><input type="radio" name="kind" value="${x}" class="${isWall(x) ? 'wall' : 'set'}" ${x === k ? 'checked' : ''}>${t}</label>`).join('')}</div></fieldset>${photo('img', img, '작품 사진 고르기<small>바로 찍으셔도 됩니다</small>', false, 1400)}${field('title', '제목', v, { attr: 'maxlength="40"' })}<div class="pair">${field('w', '가로 (cm)', { w: +v.w || '' }, { attr: `${cm} placeholder="예) 53"` })}${field('h', '<span class="hang">세로 (cm)</span><span class="put">높이 (cm)</span>', { h: +v.h || '' }, { attr: `${cm} placeholder="예) 45.5"` })}</div>${hang(`<p class="note" data-ho aria-live="polite">${+v.w && +v.h ? `${+v.w} × ${+v.h}cm = ${hoOf(HO, +v.w, +v.h)}호` : '가로와 세로를 적으면 몇 호인지 알려드립니다'}</p>`)}${put(field('d', '앞뒤 (cm, 안 적어도 됩니다)', { d: +v.d || '' }, { optional: true, attr: cm }))}${field('won', '한 점 값 (만 원)', v, { attr: 'inputmode="numeric" maxlength="5" data-num placeholder="작가님이 정하세요"' })}<div class="near" data-near="${cfg.prefix}/me/near?id=${esc(v.id || '')}" aria-live="polite"></div>${put(`<div class="many"><span>몇 점 있나요?<small>하나뿐이면 1</small></span>${stepper('stock', Math.max(1, +v.stock || 1), '작품', 1, 999)}</div>`)}${field('story', '작품 이야기 한 줄 (안 적어도 됩니다)', v, { optional: true, attr: 'maxlength="60" placeholder="예) 할머니 댁 마당에서 본 저녁입니다"' })}<details class="more" ${v.id && (+v.split || +v.rent || v.material || v.place) || v.lend || +v.split ? 'open' : ''}><summary>더 적기<small>재료, 나눠 받기, 가게에 빌려주기</small></summary><div>${field('material', '재료 (안 적어도 됩니다)', v, { optional: true, attr: 'maxlength="30" placeholder="예) 캔버스에 유채, 백자"' })}${field('place', '실물이 지금 있는 곳 (작업실이면 비워두세요)', v, { optional: true, attr: 'maxlength="30" placeholder="예) 연수동 ○○카페"' })}<fieldset class="splits"><legend>나눠 받아도 될까요?</legend><label class="chk"><input type="checkbox" name="split" value="1" ${+v.split ? 'checked' : ''}><span>네, 달마다 나눠 받아도 좋습니다</span></label><p class="sub">3, 6, 12달 가운데 구매자가 고르고 <strong class="good">작가님 계좌로 바로</strong> 들어옵니다. 다 받을 때까지 작품은 작가님 것입니다. 한 점뿐인 작품만 됩니다.</p></fieldset><fieldset class="lend"><legend>가게에 빌려주시겠어요?</legend><label class="chk"><input type="checkbox" name="lend" value="1" ${v.lend || (v.id && +v.rent) ? 'checked' : ''}><span>네, 달마다 빌려줘도 좋습니다</span></label><div class="lease">${field('rent', '한 달 임대료 (만 원)', { rent: +v.rent || '' }, { optional: true, attr: 'inputmode="numeric" maxlength="4" data-num placeholder="작가님이 정하세요"' })}<label class="chk"><input type="checkbox" name="credit" value="1" ${+v.credit ? 'checked' : ''}><span>빌려 쓰다 사면 낸 임대료를 빼줍니다</span></label></div><p class="sub">켜지 않으면 <strong class="good">판매만</strong> 하고, 임대는 보이지 않습니다.</p></fieldset></div></details><p class="sub">값은 모두 작가님이 정합니다. <strong class="good">직거래는 수수료 없이 전액 작가님 몫</strong>입니다.</p>${go(label)}</form>`;
};
const readWork = (f) => {
  const title = text(f, 'title', '제목을', 40), kind = String(f.get('kind') ?? ''); if (!Object.hasOwn(KIND, kind)) throw new Bad('작품 종류를 골라주세요.');
  const wall = isWall(kind), cm = (k) => Math.round(parseFloat(String(f.get(k) ?? '').replace(',', '.')) * 10) / 10, [w, h] = [cm('w'), cm('h')], ok = (n) => n >= (wall ? 3 : 0.5) && n <= 600;
  if (!ok(w) || !ok(h)) throw new Bad(`가로와 ${wall ? '세로' : '높이'}를 센티미터 숫자로 적어주세요.`);
  const d = wall ? 0 : cm('d') || 0; if (d && !ok(d)) throw new Bad('앞뒤 길이를 센티미터 숫자로 적어주세요.');
  const ho = wall ? hoOf(HO, w, h) : -2, size = wall ? `${w} × ${h}cm (${ho}호)` : `가로 ${w}${d ? `, 앞뒤 ${d}` : ''}, 높이 ${h}cm`;
  const rent = f.get('lend') ? +String(f.get('rent') ?? '').replace(/\D/g, '') : 0; if (f.get('lend') && !(rent >= 1 && rent <= 9999)) throw new Bad('한 달 임대료를 만 원 단위 숫자로 적어주세요.');
  return { title, kind, size, w, h, d, ho, won: price(f), material: text(f, 'material', '재료를', 30, 0), story: text(f, 'story', '작품 이야기를', 60, 0), rent, credit: rent && f.get('credit') ? 1 : 0, split: f.get('split') && (wall || (+f.get('stock') || 1) < 2) ? 1 : 0, place: text(f, 'place', '실물이 있는 곳을', 30, 0), stock: wall ? 1 : Math.max(1, Math.min(999, Math.floor(+f.get('stock')) || 1)) };
};
// 값을 정하는 데 도움: 비슷한 크기의 다른 작가 작품값. 세 작가의 작품이 모인 뒤에만, 누구의 것인지 없이 보여준다
on('GET', '/me/near', mine(async (c) => {
  const q = (k) => c.url.searchParams.get(k) || '', k = q('kind'), w = parseFloat(q('w')), h = parseFloat(q('h')), say = (t) => new Response(t, { headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store' } });
  if (!Object.hasOwn(KIND, k) || !(w > 0 && h > 0)) return say('');
  const { results } = await c.db.prepare(`SELECT w.won, w.w, w.h, w.artist_id FROM works w JOIN artists a ON a.id = w.artist_id WHERE ${OPEN} AND w.kind = ? AND w.artist_id <> ? AND w.id NOT LIKE 'sample%' LIMIT 3000`).bind(today(), k, c.artist.id).all();
  // 벽에 거는 작품은 넓이가, 놓는 작품은 높이와 가로가 비슷한 것끼리
  const like = (x) => (isWall(k) ? [(x.w * x.h) / (w * h)] : [x.w / w, x.h / h]).every((r) => r >= 0.7 && r <= 1.43), l = results.filter((x) => x.w > 0 && x.h > 0 && like(x)), v = l.map((x) => +x.won).sort((a, b) => a - b), at = (r) => v[Math.round((v.length - 1) * r)];
  if (new Set(l.map((x) => x.artist_id)).size < 3) return say(`<p>비슷한 크기의 ${KIND[k]}가 다른 작가 세 분에게서 모이면, 여기에 <b>다른 작가들의 값</b>이 보입니다.</p>`.replace('사진가', '사진이').replace('그림가', '그림이').replace('조각가', '조각이'));
  const [lo, mid, hi] = v.length < 8 ? [v[0], at(0.5), v.at(-1)] : [at(0.1), at(0.5), at(0.9)];
  return say(`<p><small>비슷한 크기의 ${KIND[k]} ${v.length}점</small><b>${lo === hi ? won(lo) : `${lo.toLocaleString('ko-KR')}만 ~ ${won(hi)}`}</b><span>가운데 값 ${won(mid)}</span></p><p class="sub">다른 작가들이 적어 둔 값입니다. 재료, 경력, 걸린 시간이 모두 다르니 <strong class="good">참고만 하시고 작가님이 정하세요.</strong></p>`);
}));
form('/me/work/new', mine((c, v, e) => page({ title: '작품 올리기', back: c.artist.state === 'draft' ? '/me/intro' : '/me', step: c.artist.state === 'draft' ? '3 / 4' : '', body: `<h1>작품을 올려주세요</h1>${err(e)}${workForm(v, '', '이 작품 올리기')}` })), mine(async (c, f) => {
  const a = c.artist, w = readWork(f);
  const n = (await c.db.prepare("SELECT COUNT(*) n FROM works WHERE artist_id = ? AND state = 'on'").bind(a.id).first()).n;
  if (n >= 500) throw new Bad('작품이 너무 많습니다. 오래된 작품을 지워주세요.');
  const img = await saveImage(c, f.get('img')); if (!img) throw new Bad('작품 사진을 골라주세요.');
  const id = rid(), row = { ...w, id, artist_id: a.id, img, created: kst() };
  await c.db.prepare(`INSERT INTO works (${Object.keys(row).join(', ')}) VALUES (${Object.keys(row).map(() => '?').join(', ')})`).bind(...Object.values(row)).run();
  return to(a.state === 'on' && a.until >= today() ? `/me/share?w=${id}` : '/me');
}));
const myWork = (c, id) => c.db.prepare('SELECT * FROM works WHERE id = ? AND artist_id = ?').bind(id, c.artist.id).first();
form('/me/work/:id', mine(async (c, v, e, id) => {
  const w = await myWork(c, id); if (!w) return missing(c);
  if (w.state === 'sold') return page({ title: w.title, back: '/me', body: `<div class="room"><img class="big" src="/img/${w.img}" alt=""></div><h1>${esc(w.title)}</h1><p class="note"><b>판매된 작품입니다.</b> 거래 기록이 남아 있어 고칠 수 없습니다.</p>${row(`/me/work/${id}/cert`, '진품증명서 만들기', '구매자에게 서명해 드리세요')}<form method="post" action="/me/work/${id}/delete"><button class="text">내 페이지에서 지우기</button></form>` });
  const qs = (await c.db.prepare("SELECT id, note FROM questions WHERE work_id = ? AND answer <> '' ORDER BY created DESC LIMIT 30").bind(id).all()).results;
  return page({ title: '작품 고치기', back: '/me', body: `<h1>작품 고치기</h1>${err(e)}${workForm(e ? v : w, w.img, '저장하기')}${c.artist.state === 'on' ? row(`/me/share?w=${id}`, '이 작품 자랑하기') : ''}${row(`/me/work/${id}/label`, '작품 이름표 만들기')}${row(`/me/work/${id}/sold`, '팔렸어요')}${qs.map((q) => `${row(`/me/question/${q.id}`, '답 고치기', esc(q.note))}<form method="post" action="/me/question/${q.id}/delete"><button class="text">이 질문과 답 지우기</button></form>`).join('')}<form method="post" action="/me/work/${id}/delete"><button class="text">이 작품 지우기</button></form>` });
}), mine(async (c, f, id) => {
  const w = await myWork(c, id); if (!w || w.state === 'sold') return missing(c);
  const x = readWork(f), key = await saveImage(c, f.get('img'));
  await c.db.prepare(`UPDATE works SET ${Object.keys(x).map((k) => `${k} = ?`).join(', ')}, img = ? WHERE id = ?`).bind(...Object.values(x), key || w.img, id).run();
  if (key) await dropImage(c, w.img);
  return to('/me');
}));
// 진품증명서. 문체부 "미술품 진품증명서에 관한 고시"(2026-10-29)의 기재 항목을 모두 담는다. 적은 내용은 이 화면 안에서만 쓰고 받지 않는다
const CERT = [['name', '작가명', '예) 김한점', 30], ['title', '작품명', '예) 새벽 물안개', 40], ['year', '제작연도', '예) 2026년', 12], ['way', '재료와 기법', '예) 캔버스에 유채', 40], ['size', '크기', '예) 53 × 45.5cm (10호)', 40], ['who', '구매하신 분', '비워두고 손으로 적어도 됩니다', 30], ['day', '구매일자', '예) 2026년 12월 25일', 20], ['shop', '구매처', '예) 작가에게 직접', 30], ['made', '발행일자', '예) 2026년 12월 25일', 20], ['addr', '작가 주소', '예) 충주시 연수동 12', 60], ['tel', '작가 연락처', '예) 010-0000-0000', 40]];
const longDay = (d) => `${+d.slice(0, 4)}년 ${+d.slice(5, 7)}월 ${+d.slice(8, 10)}일`, certNo = (id) => `${today().slice(0, 4)}-${(id || rid(4)).slice(0, 8).toUpperCase()}`;
const certBody = (v, img, no) => `<form class="noprint" data-cert>${img ? '' : '<label class="go line"><input type="file" accept="image/*" data-cimg hidden>작품 사진 고르기</label>'}${CERT.map(([k, t, ph, max]) => field(k, t, v, { optional: true, attr: `maxlength="${max}" placeholder="${ph}" autocomplete="off"` })).join('')}</form><section class="lease-paper cert"><h2>진품증명서</h2><img ${img ? `src="/img/${img}"` : 'hidden'} alt="작품 사진" data-oimg><table><tbody>${CERT.map(([k, t]) => `<tr><th>${t}</th><td data-o="${k}">${esc(v[k] || '')}</td></tr>`).join('')}<tr><th>문서번호</th><td>${no}</td></tr></tbody></table><p>이 작품은 제가 직접 만든 진품이며,<br>위에 적은 내용이 사실임을 보증합니다.</p><p class="sign">발행인 (작가) <span data-o="name">${esc(v.name || '')}</span> <span class="fill">&nbsp;</span>(서명 또는 도장)</p></section><button type="button" class="go noprint" data-print>인쇄하거나 PDF로 저장하기</button>`;
on('GET', '/me/work/:id/cert', mine(async (c, id) => {
  const w = await myWork(c, id); if (!w || w.state !== 'sold') return missing(c);
  const d = (await c.db.prepare('SELECT sold_on FROM deals WHERE work_id = ? ORDER BY created DESC LIMIT 1').bind(id).first())?.sold_on || today();
  return page({ title: '진품증명서', back: `/me/work/${id}`, nav: false, body: `<div class="noprint"><h1>진품증명서</h1><p class="sub">빈칸을 채우고 인쇄해서 서명한 뒤 작품과 함께 드리세요. 나눠 받는 작품은 <strong class="hot">값을 다 받은 뒤에</strong> 드립니다. 적은 내용은 저장되지 않습니다.</p></div>${certBody({ name: c.artist.name, title: w.title, way: w.material, size: w.size, day: longDay(d), shop: '작가에게 직접', made: longDay(today()), addr: '', tel: phoneText(c.artist.phone) }, w.img, certNo(id))}` });
}));
// ───────── 작가라면 누구나 쓰는 도구. 가입 없이 쓰고, 검색으로 들어온다
const TOOLS = { cert: ['/cert', '진품증명서 만들기', '정해진 항목을 한 장에'], size: ['/size', '그림 호수 계산기', '몇 호인지, 몇 센티미터인지'], price: ['/price', '작품값 계산기', '호당 가격과 손에 남는 돈'] };
const toolEnd = (me) => `<section class="tools-end noprint"><h2>작가에게 필요한 다른 도구</h2>${Object.entries(TOOLS).filter(([k]) => k !== me).map(([, x]) => row(...x)).join('')}${tipRows('', 'artist')}</section><section class="perk noprint"><b>만든 작품,<br>전국에 보여주세요</b><p>첫 1년은 누구나 무료, 판매 수수료는 0원입니다. 구매자 ${BRING}명을 데려온 해도 <b>연회비가 무료</b>입니다.</p><a class="go dark" href="/join">작품 올리기</a></section>`;
const tool = (c, k, o) => page({ back: '/', nav: false, index: true, open: true, url: `${c.base}${TOOLS[k][0]}`, ...o, body: o.body + toolEnd(k) });
on('GET', '/cert', (c) => tool(c, 'cert', { title: '미술품 진품증명서 양식, 무료로 만들기', desc: '문화체육관광부 고시에 나온 기재 항목을 한 장에 담은 미술품 진품증명서 양식입니다. 가입 없이 적어서 바로 인쇄하거나 PDF로 저장하세요.', body: `<div class="noprint"><h1>진품증명서를<br>바로 만드세요</h1><p class="sub">작품을 산 분은 작가에게 <strong class="good">진품증명서를 요구할 수 있습니다.</strong> 정부가 정한 항목을 모두 담았습니다. <strong class="good">가입하지 않아도 되고, 적은 내용은 저장하지 않습니다.</strong></p></div>${certBody({ shop: '작가에게 직접', made: longDay(today()) }, '', certNo())}<section class="worry noprint"><h2>자주 묻는 것</h2><details><summary>꼭 만들어 드려야 하나요?</summary><p>미술진흥법에 따라 구매자가 요구할 수 있습니다. 만들어 드릴 수 없으면 <strong class="hot">팔기 전에</strong> 그 사실을 알려야 합니다.</p></details><details><summary>어떤 내용이 들어가야 하나요?</summary><p>작가명, 작품명, 제작연도, 재료와 기법, 크기, 작품 사진, 보증 내용, 구매일자와 구매처, 발행일자, 발행한 사람의 이름과 서명, 주소와 연락처, 문서번호입니다. 2026년 10월 29일 문화체육관광부 고시를 따랐습니다. 정부의 실무지침이 나오면 거기에 맞춰 고칩니다.</p></details><details><summary>감정서와 다른가요?</summary><p>다릅니다. 진품증명서는 작가가 자기 작품이라고 보증하는 서류이고, 감정서는 신고한 감정업자만 낼 수 있습니다.</p></details></section>` }));
on('GET', '/size', (c) => tool(c, 'size', { title: '그림 호수 계산기와 캔버스 크기표', img: `${c.base}/tip/size.jpg?v=1`, desc: '가로와 세로를 적으면 몇 호인지 바로 알려드립니다. 0호부터 200호까지 캔버스 크기를 센티미터로 볼 수 있습니다.', body: `<div><h1>이 그림은<br>몇 호일까요?</h1></div><form data-size><div class="pair">${field('w', '가로 (cm)', {}, { optional: true, attr: 'inputmode="decimal" maxlength="5" placeholder="예) 53"' })}${field('h', '세로 (cm)', {}, { optional: true, attr: 'inputmode="decimal" maxlength="5" placeholder="예) 45.5"' })}</div><p class="note" data-out aria-live="polite">가로와 세로를 적으면 가장 가까운 호수를 알려드립니다</p></form>${pic('size')}<h2>호수별 크기</h2><p class="sub">국내에서 많이 쓰는 인물형(F) 기준입니다. 풍경형(P)과 해경형(M)은 긴 변이 같고 짧은 변이 더 짧습니다. 만드는 곳에 따라 조금씩 다릅니다.</p><section class="lease-paper"><table><thead><tr><th>호수</th><th>크기 (cm)</th></tr></thead><tbody>${Object.entries(HO).map(([k, x]) => `<tr data-row="${k}"><td><b>${k}호</b></td><td>${x[0]} × ${x[1]}</td></tr>`).join('')}</tbody></table></section>${row('/wall', '우리 집 벽에는 몇 호가 맞을까요?', '벽 사진을 올리면 작가들이 골라 걸어드립니다')}` }));
on('GET', '/price', (c) => tool(c, 'price', { title: '작품값 계산기, 호당 가격으로 그림값 정하기', desc: '호당 가격과 크기를 적으면 작품값, 수수료를 뺀 뒤 손에 남는 돈, 한 시간에 번 돈까지 한 번에 계산합니다.', body: `<div><h1>작품값,<br>얼마가 맞을까요?</h1><p class="sub">숫자를 바꾸면 바로 계산됩니다. <strong class="good">적은 내용은 저장하지 않습니다.</strong></p></div><form data-price><div class="pair">${field('per', '호당 가격 (만 원)', { per: 5 }, { optional: true, attr: 'inputmode="decimal" maxlength="5"' })}<label class="f">크기<select name="ho">${Object.keys(HO).filter((k) => +k).map((k) => `<option value="${k}" ${k === '10' ? 'selected' : ''}>${k}호</option>`).join('')}</select></label></div><div class="pair">${field('cost', '재료와 액자 (만 원)', { cost: 5 }, { optional: true, attr: 'inputmode="decimal" maxlength="5"' })}${field('time', '걸린 시간', { time: 20 }, { optional: true, attr: 'inputmode="decimal" maxlength="5"' })}</div>${field('fee', '맡겨 파는 곳의 수수료 (%)', { fee: 40 }, { optional: true, attr: 'inputmode="decimal" maxlength="4"' })}<section class="lease-paper"><table><tbody><tr><th>작품값</th><td><b data-r="won"></b></td></tr><tr><th>수수료를 떼면</th><td><b data-r="net"></b><br><span data-r="hour"></span></td></tr><tr><th>수수료가 없으면</th><td><b class="good" data-r="net0"></b><br><span data-r="hour0"></span></td></tr></tbody></table></section></form><p class="sub">재료값까지 뺀 금액입니다. 세금은 넣지 않았습니다.</p><section class="worry"><h2>값을 정할 때</h2><details open><summary>호당 가격이 뭔가요?</summary><p>그림 크기 1호에 매기는 값입니다. 호당 5만 원이면 10호는 50만 원입니다. 작은 그림은 이보다 조금 높게, 아주 큰 그림은 조금 낮게 매기는 일이 많습니다.</p></details><details><summary>처음이라 기준이 없어요</summary><p>재료값과 걸린 시간을 먼저 적어보세요. 한 시간에 번 돈이 너무 적다면 호당 가격을 올려야 오래 할 수 있습니다. <strong class="good">같은 크기는 같은 값</strong>으로 맞추면 구매자가 믿습니다.</p></details><details><summary>한 번 정한 값을 내려도 되나요?</summary><p>먼저 산 분이 서운해하십니다. 조금 낮게 시작해 <strong class="good">천천히 올리는 편</strong>이 낫습니다.</p></details></section>` }));
form('/me/work/:id/sold', mine(async (c, v, e, id) => {
  const w = await myWork(c, id); if (!w || w.state === 'sold') return missing(c);
  return page({ title: '팔렸어요', back: `/me/work/${id}`, body: `<h1>축하드립니다!<br>얼마에 파셨어요?</h1><div class="mini"><img src="/img/${w.img}" alt=""><b>${esc(w.title)}</b></div>${err(e)}<form method="post">${w.stock > 1 ? `<div class="many"><span>몇 점 파셨어요?<small>${w.stock}점 가운데</small></span>${stepper('n', +v.n || 1, '판매', 1, w.stock)}</div>` : ''}${field('won', w.stock > 1 ? '받은 값 모두 합해서 (만 원)' : '판 가격 (만 원)', e ? v : w, { attr: 'inputmode="numeric" maxlength="5" data-num' })}${field('day', '판 날짜', { day: v.day || today() }, { type: 'date', attr: `max="${today()}"` })}<p class="sub">미술진흥법에 따라 거래 기록을 남깁니다. 구매자에게는 보이지 않습니다.</p>${go(w.stock > 1 ? '판매 기록하기' : '판매됨으로 바꾸기')}</form>` });
}), mine(async (c, f, id) => {
  const w = await myWork(c, id), n = price(f), day = String(f.get('day') ?? ''); if (!w || w.state === 'sold') return missing(c);
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || day > today() || isNaN(Date.parse(day))) throw new Bad('판 날짜를 확인해 주세요.');
  const h = (await c.db.prepare("SELECT id FROM holds WHERE work_id = ? AND way IN ('yes', 'send', 'got', 'keep', 'ret') AND until <> ''").bind(id).first())?.id; if (h) await endTrial(c.db, h, 'bought');
  const sold = Math.max(1, Math.min(w.stock, Math.floor(+f.get('n')) || 1)), left = w.stock - sold;
  await c.db.batch([c.db.prepare('UPDATE works SET state = ?, stock = ? WHERE id = ?').bind(left ? 'on' : 'sold', left || 1, id), c.db.prepare('INSERT INTO deals VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(rid(), id, w.stock > 1 ? `${w.title} (${sold}점)` : w.title, w.size, c.artist.name, `${c.artist.name} (${phoneText(c.artist.phone)})`, n, w.img, day, kst()), ...(left ? [] : endWork(c, id))]);
  return to('/me');
}));
on('POST', '/me/work/:id/delete', mine(async (c, id) => { const w = await myWork(c, id); if (w) { await c.db.batch([...endWork(c, id), c.db.prepare('DELETE FROM questions WHERE work_id = ?').bind(id), c.db.prepare('DELETE FROM works WHERE id = ?').bind(id)]); await dropImage(c, w.img); } return to('/me'); }));
form('/me/leave', mine((c, v, e) => page({ title: '탈퇴하기', back: '/me', body: `<h1>정말 탈퇴하시겠어요?</h1><p>소개와 작품, 받은 문의가 <strong class="hot">모두 지워지고 되돌릴 수 없습니다.</strong> 판매 기록만 법에 따라 남습니다.</p>${err(e)}<form method="post">${field('pass', '비밀번호', v, { type: 'password', attr: 'autocomplete="current-password"' })}${go('탈퇴하기', true)}</form>` })), mine(async (c, f) => {
  const a = c.artist; await limit(c, `in|${a.phone}`, 10, 1800);
  if (!(await passOk(c.env, String(f.get('pass') ?? '').slice(0, 60), a.pass))) throw new Bad('비밀번호가 맞지 않습니다.');
  const works = await worksOf(c, a.id);
  await c.db.batch(['DELETE FROM hangs WHERE artist_id = ?', 'DELETE FROM trials WHERE artist_id = ?', "UPDATE spaces SET artist_id = '' WHERE artist_id = ?", 'DELETE FROM reports WHERE artist_id = ?', 'DELETE FROM holds WHERE artist_id = ?', 'DELETE FROM questions WHERE artist_id = ?', 'DELETE FROM asks WHERE artist_id = ?', 'DELETE FROM bids WHERE artist_id = ?', 'DELETE FROM vouches WHERE artist_id = ?', 'DELETE FROM cheers WHERE artist_id = ?', 'DELETE FROM visits WHERE artist_id = ?', 'DELETE FROM works WHERE artist_id = ?', 'DELETE FROM sessions WHERE who = ?', 'DELETE FROM artists WHERE id = ?'].map((q) => c.db.prepare(q).bind(a.id)));
  if (proved(a)) await c.env.IMAGES.delete(a.proof);
  for (const k of [a.photo, ...works.map((w) => w.img)]) await dropImage(c, k);
  return to('/', `dnhg=; Path=${cfg.prefix || '/'}; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
}));

// ───────── 관리자
const boss = (fn) => (c, ...p) => (c.who === 'admin' ? fn(c, ...p) : to('/admin/login'));
// 관리자 비밀번호는 대표가 1회용 링크(/admin/set/열쇠)에서 직접 정한다. 코드에는 열쇠의 지문만 둔다. 한 번 쓰면 못 쓴다.
// 잊어버리면 새 열쇠를 만들어 아래 지문을 바꾼다
const SETUP = 'de13fd38da7e08854a1933da0359902b003af64d2f520bd9b1ff318b11e61f03';
const setting = async (c, k) => (await c.db.prepare('SELECT v FROM settings WHERE k = ?').bind(k).first())?.v || '';
const setTo = (c, k, v) => c.db.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v').bind(k, v);
const setForm = (t, sub, e) => page({ title: '관리자 비밀번호', me: 'admin', body: `<div><h1>${t}</h1><p class="sub">${sub}</p></div>${err(e)}<form method="post">${field('pass', '비밀번호 (8자 이상)', {}, { type: 'password', attr: 'minlength="8" maxlength="60" autocomplete="new-password"' })}${field('again', '비밀번호 확인', {}, { type: 'password', attr: 'minlength="8" maxlength="60" autocomplete="new-password"' })}${go('정하기')}</form>` });
const setPass = async (c, f, more = []) => {
  const a = String(f.get('pass') ?? ''), b = String(f.get('again') ?? '');
  if (a.length < 8 || a.length > 60) throw new Bad('비밀번호를 8자 이상으로 적어주세요.');
  if (a !== b) throw new Bad('두 비밀번호가 다릅니다. 똑같이 적어주세요.');
  await c.db.batch([setTo(c, 'admin', await passHash(c.env, a)), c.db.prepare("DELETE FROM sessions WHERE who = 'admin'"), ...more]);
  return to('/admin', await login(c, 'admin'));
};
const setupOk = async (c, key) => same(await sha(key), SETUP) && (await setting(c, 'admin_setup')) !== SETUP;
const usedUp = () => page({ title: '관리자', status: 404, me: 'admin', body: done('이미 쓴 링크입니다', '비밀번호를 정하셨다면 로그인해 주세요.', row('/admin', '관리자 로그인')) });
on('GET', '/admin/set/:key', async (c, key) => ((await setupOk(c, key)) ? setForm('관리자 비밀번호를<br>정해주세요', '이 링크는 한 번만 쓸 수 있습니다.') : usedUp()));
on('POST', '/admin/set/:key', async (c, key) => {
  await limit(c, `admin|${c.ip}`, 20, 1800); if (!(await setupOk(c, key))) return usedUp();
  try { return await setPass(c, await c.req.formData(), [setTo(c, 'admin_setup', SETUP)]); } catch (e) { if (!(e instanceof Bad)) throw e; return setForm('관리자 비밀번호를<br>정해주세요', '이 링크는 한 번만 쓸 수 있습니다.', e.message); }
});
form('/admin/login', (c, v, e) => page({ title: '관리자', me: 'admin', body: `${meTabs('admin')}<h1>관리자 로그인</h1>${err(e)}<form method="post">${field('pass', '비밀번호', v, { type: 'password', attr: 'autocomplete="current-password"' })}${go('들어가기')}</form>` }), async (c, f) => {
  await limit(c, `admin|${c.ip}`, 8, 1800);
  const pass = String(f.get('pass') ?? '').slice(0, 60), own = await setting(c, 'admin');
  if (!(own ? await passOk(c.env, pass, own) : c.env.ADMIN_PASSWORD && same(await sha(pass), await sha(c.env.ADMIN_PASSWORD)))) throw new Bad('비밀번호가 맞지 않습니다.');
  return to('/admin', await login(c, 'admin'));
});
on('GET', '/admin/pass', boss(() => setForm('비밀번호 바꾸기', '바꾸면 다른 기기에서는 로그아웃됩니다.')));
on('POST', '/admin/pass', boss(async (c) => { try { return await setPass(c, await c.req.formData()); } catch (e) { if (!(e instanceof Bad)) throw e; return setForm('비밀번호 바꾸기', '바꾸면 다른 기기에서는 로그아웃됩니다.', e.message); } }));
// 전국 현황: 161곳을 한 화면에서 본다
const adminTabs = (todo) => `${meTabs('admin')}<nav class="kinds soft half" aria-label="관리자 화면"><a class="chip" href="/admin" ${todo ? '' : 'aria-current="true"'}>전국 현황</a><a class="chip" href="/admin/todo" ${todo ? 'aria-current="true"' : ''}>할 일</a></nav>`;
const REAL = "a.id NOT LIKE 'sample%'";
on('GET', '/admin', boss(async (c) => {
  const [byCity, works, days, more] = (await c.db.batch([
    c.db.prepare(`SELECT a.city, COUNT(*) n, SUM(CASE WHEN a.state = 'on' AND a.trust = 1 THEN 1 ELSE 0 END) ok FROM artists a WHERE ${REAL} GROUP BY a.city`),
    c.db.prepare(`SELECT a.city, COUNT(*) n FROM works w JOIN artists a ON a.id = w.artist_id WHERE ${REAL} GROUP BY a.city`),
    c.db.prepare(`SELECT SUM(CASE WHEN a.created >= ? THEN 1 ELSE 0 END) d, SUM(CASE WHEN a.created >= ? THEN 1 ELSE 0 END) w FROM artists a WHERE ${REAL}`).bind(today(), kst(-7)),
    c.db.prepare(`SELECT (SELECT COUNT(*) FROM asks) asks, (SELECT COUNT(*) FROM walls) walls, (SELECT COUNT(*) FROM jobs) jobs, (SELECT COUNT(*) FROM artists a WHERE ${REAL} AND a.state = 'on' AND a.trust = 0) wait`),
  ])).map((r) => r.results);
  const A = Object.fromEntries(byCity.map((x) => [x.city, { n: +x.n, ok: +x.ok }])), W = Object.fromEntries(works.map((x) => [x.city, +x.n])), at = (k) => A[k] || { n: 0, ok: 0 }, live = (k) => stageOf(k) === 'open' || at(k).ok >= CITY_MIN, all = Object.keys(CITIES), sum = (f) => all.reduce((n, k) => n + f(k), 0), num = (n) => n.toLocaleString('ko-KR');
  const tile = (k) => { const x = at(k); return `<a class="spot${live(k) ? ' live' : x.n ? ' some' : ''}" href="/admin/city/${k}"><b>${CITIES[k].n}</b><strong>${num(x.n)}</strong><small>${live(k) ? '열림' : x.n ? `${CITY_MIN - x.ok}명 더` : ''}</small></a>`; };
  const box = (t, n, s = '') => `<div><dt>${t}</dt><dd>${n}</dd>${s ? `<dd class="sub">${s}</dd>` : ''}</div>`;
  return page({ title: '전국 현황', me: 'admin', wide: true, body: `${adminTabs()}<h1>전국 ${all.length}곳</h1><dl class="count">${box('가입한 작가', num(sum((k) => at(k).n)), `오늘 ${num(+days[0].d || 0)} · 7일 ${num(+days[0].w || 0)}`)}${box('확인된 작가', num(sum((k) => at(k).ok)), `확인 기다림 ${num(+more[0].wait)}`)}${box('올라온 작품', num(sum((k) => W[k] || 0)))}${box('열린 지역', `${all.filter(live).length}<small> / ${all.length}</small>`, `작가 있는 곳 ${all.filter((k) => at(k).n).length}`)}${box('구매 문의', num(+more[0].asks))}${box('벽 사진 · 부탁', `${num(+more[0].walls)} · ${num(+more[0].jobs)}`)}</dl><p class="sub">숫자는 가입한 작가 수입니다. 확인된 작가가 ${CITY_MIN}명이 되면 그 지역이 열립니다. 견본은 세지 않습니다.</p>${((l) => (l.length ? `<h2>작가가 있는 곳</h2><div class="spots">${l.slice(0, 24).map(tile).join('')}</div>` : ''))(all.filter((k) => at(k).n).sort((a, b) => at(b).n - at(a).n))}${AREAS.map((g) => { const l = all.filter((k) => CITIES[k].area === g).sort((a, b) => at(b).n - at(a).n || CITIES[a].n.localeCompare(CITIES[b].n, 'ko')); return `<h2>${g} <small>${num(l.reduce((n, k) => n + at(k).n, 0))}명</small></h2><div class="spots">${l.map(tile).join('')}</div>`; }).join('')}<a class="text" href="/admin/pass">비밀번호 바꾸기</a><form method="post" action="/logout"><button class="text">로그아웃</button></form>` });
}));
on('GET', '/admin/city/:k', boss(async (c, k) => {
  if (!Object.hasOwn(CITIES, k)) return missing(c);
  const { results: l } = await c.db.prepare(`SELECT a.*, (SELECT COUNT(*) FROM works WHERE artist_id = a.id) n FROM artists a WHERE ${REAL} AND a.city = ? ORDER BY a.created DESC LIMIT 300`).bind(k).all(), ok = l.filter((a) => a.state === 'on' && +a.trust).length;
  return page({ title: CITIES[k].n, me: 'admin', wide: true, back: '/admin', body: `<h1>${CITIES[k].n}</h1><p>${stageOf(k) === 'open' || ok >= CITY_MIN ? '<strong class="good">열린 지역입니다.</strong>' : `확인된 작가가 <b>${CITY_MIN - ok}명</b> 더 모이면 열립니다.`} 가입 ${l.length}명, 확인 ${ok}명.</p>${l.map((a) => `<div class="ask"><p><b>${esc(a.name)}</b> · ${esc(a.town) || CITIES[k].n} · 작품 ${a.n}점<br>${a.created.slice(5, 10).replace('-', '월 ')}일 가입 · ${a.state === 'draft' ? '작품 올리는 중' : a.state === 'off' ? '닫힘' : +a.trust ? '<strong class="good">확인됨</strong>' : '<strong class="hot">확인 기다림</strong>'}</p><a class="text" href="/admin/artist/${a.id}">작품 살펴보기</a></div>`).join('') || '<p class="note">아직 가입한 작가가 없습니다.</p>'}` });
}));
on('GET', '/admin/todo', boss(async (c) => {
  const q = (s, ...b) => c.db.prepare(s).bind(...b).all().then((r) => r.results);
  const [holds, qs] = await Promise.all([q("SELECT id, until FROM holds WHERE until <> ''"), q("SELECT q.*, w.title, a.name artist, a.phone aphone FROM questions q JOIN works w ON w.id = q.work_id JOIN artists a ON a.id = q.artist_id ORDER BY CASE WHEN q.answer = '' THEN 0 ELSE 1 END, q.created DESC LIMIT 40")]), turn = Object.fromEntries(holds.map((h) => [h.id, h.until])), open = qs.filter((x) => !x.answer).length;
  const walls = await q('SELECT w.*, (SELECT COUNT(*) FROM hangs WHERE wall_id = w.id) n FROM walls w ORDER BY w.created DESC LIMIT 60');
  const tr = Object.fromEntries((await q('SELECT state, COUNT(*) n FROM trials GROUP BY state')).map((x) => [x.state, +x.n])), t = (k) => tr[k] || 0, hungUp = t('bought') + t('back');
  const spaces = await q("SELECT * FROM spaces ORDER BY CASE state WHEN 'new' THEN 0 WHEN 'on' THEN 1 ELSE 2 END, created DESC LIMIT 100"), paid = spaces.filter((x) => x.state === 'on').length;
  const reps = await q('SELECT r.*, a.name, a.state FROM reports r JOIN artists a ON a.id = r.artist_id ORDER BY r.created DESC LIMIT 60');
  const [wait, asks, artists, deals, vouch, jobs] = await Promise.all([q("SELECT * FROM artists WHERE state = 'on' AND trust = 0 AND id NOT LIKE 'sample%' ORDER BY CASE WHEN proof LIKE 'wall%' THEN 0 ELSE 1 END, created"), q("SELECT q.*, a.name artist, a.phone aphone FROM asks q LEFT JOIN artists a ON a.id = q.artist_id WHERE q.done = 0 ORDER BY q.created DESC LIMIT 100"), q("SELECT a.*, (SELECT COUNT(*) FROM works WHERE artist_id = a.id) n FROM artists a WHERE state IN ('on', 'off') AND id NOT LIKE 'sample%' ORDER BY created DESC"), q('SELECT COUNT(*) n, COALESCE(SUM(won), 0) s FROM deals'), q("SELECT v.* FROM vouches v JOIN artists a ON a.id = v.artist_id WHERE a.trust = 0 ORDER BY v.created"), q("SELECT j.*, (SELECT COUNT(*) FROM bids WHERE job_id = j.id) n FROM jobs j WHERE j.state = 'open' ORDER BY j.created DESC LIMIT 100")]);
  const due = artists.filter((a) => a.state === 'on' && a.free && a.free < today()).length;
  const act = (id, k, t, main) => `<form method="post" action="/admin/artist/${id}/${k}">${main ? go(t) : `<button class="text">${t}</button>`}</form>`;
  return page({ title: '할 일', me: 'admin', wide: true, body: `${adminTabs(1)}${((a) => (a ? `<section class="safe"><b>${esc(a.name)} 작가를 확인했습니다</b><p>이제 구매자의 벽을 볼 수 있습니다. 소식을 보내고 싶으면 누르세요. 글은 적혀 있습니다.</p><a class="go" href="sms:${a.phone}?&body=${encodeURIComponent(`[${SITE}] ${a.name} 작가님, 확인되었습니다. 이제 구매자의 벽에 작품을 걸 수 있습니다: ${c.base}/me/walls`)}">문자로 알리기</a></section>` : ''))(artists.find((a) => a.id === c.url.searchParams.get('ok')))}<section class="safe"><b>걸어본 ${hungUp}집 가운데 ${t('bought')}집이 샀습니다</b><p>답을 기다림 ${t('ask')}건 · 들고 가기로 함 ${t('yes')}건 · 작업실에서 보기로 함 ${t('no')}건 · 못 감 ${t('off')}건<br>10집을 채운 뒤 3집이 넘으면 키우고, 1집 아래면 방법을 바꿉니다.</p></section><section class="safe"><b>가게 ${spaces.length}곳이 신청, ${paid}곳이 첫 달을 냈습니다</b><p>말이 아니라 실제로 돈을 낸 가게만 셉니다.</p></section><h1>오늘 할 일</h1>${row('/card', '초대 카드 보내기', '작가와 지인에게')}${reps.length ? `<h2>신고 ${reps.length}건</h2>${reps.map((x) => `<div class="ask"><p><b>${esc(x.name)}</b>${x.state === 'off' ? ' · 닫힘' : ''}<br>${esc(x.note)}</p><a class="text" href="/admin/artist/${x.artist_id}">작품 살펴보기</a>${x.state === 'off' ? '' : act(x.artist_id, 'off', '페이지 닫기')}${act(x.artist_id, 'clear', '문제없음, 신고 지우기')}</div>`).join('')}` : ''}<h2>확인할 작가 ${wait.length}명</h2><p class="sub">급하지 않습니다. 작품은 이미 공개되어 있고, 확인하면 구매자의 벽이 열립니다.</p>${wait.map((a) => { const l = vouch.filter((k) => k.artist_id === a.id); return `<div class="ask"><p><b>${esc(a.name)}</b>${a.real_name && a.real_name !== a.name ? ` (본명 ${esc(a.real_name)})` : ''}<br>${esc(a.addr)}${a.home ? ' · 집' : ' · 작업실'}<br>동네 표시: ${esc(a.town)}</p><p><b>동료 확인</b><br>${l.map((k) => `${esc(k.name)} · ${esc(k.org)} · ${{ yes: '<strong class="good">수락함</strong>', wait: '수락 기다림', no: '<strong class="hot">모르는 사람이라고 함</strong>' }[k.state]}${k.phone ? ` · <a class="tel" href="tel:${k.phone}">${phoneText(k.phone)}</a>` : ''}`).join('<br>') || '아직 없습니다'}</p>${proved(a) ? `<p><b>확인 사진</b> 종이에 <strong class="good">${proofNo(a)}</strong>이 적혀 있고 작품이 함께 보이면 됩니다</p><a href="/admin/proof/${a.id}"><img class="hello" src="/admin/proof/${a.id}" alt="확인 사진"></a>` : `<p><b>확인 사진</b> ${a.proof ? '다시 부탁해 두었습니다' : '아직 안 올렸습니다'}</p>`}<a class="text" href="/admin/artist/${a.id}">작품 살펴보기</a>${proved(a) ? act(a.id, 'ok', '확인하기', 1) : `<p class="sub">확인 사진이 오면 단추가 나옵니다. 잘 아는 작가일 때만 아래를 쓰세요.</p>${act(a.id, 'ok', '아는 작가라 바로 확인하기')}`}${proved(a) ? act(a.id, 'redo', '사진 다시 부탁하기') : ''}${act(a.id, 'off', '페이지 닫기')}</div>`; }).join('') || '<p class="sub">기다리는 작가가 없습니다.</p>'}
<h2>연락할 곳 ${asks.length}건</h2>${asks.map((k) => `<div class="ask"><p><b>${k.kind === 'shop' ? '가게 임대' : '구매 문의'}</b> · ${k.created.slice(5, 16).replace('T', ' ')}<br>${esc(k.what)}${k.name ? ` · ${esc(k.name)}` : ''}</p><p>${esc(k.artist)} 작가에게 전달됨</p><a class="go" href="sms:${k.aphone}?&body=${encodeURIComponent(`[${SITE}] ${k.what} 문의가 왔습니다. 확인하기: ${c.base}/me`)}">작가에게 문자로 알리기</a>${turn[k.id] ? `<a class="pick" href="sms:${k.phone}?&body=${encodeURIComponent(`[${SITE}] ${k.what} 먼저 보실 차례입니다. ${dayText(turn[k.id])}까지 다른 분께 넘어가지 않습니다. ${c.base}/art/${k.work_id}`)}"><span>구매자에게 차례 알리기<small>${dayText(turn[k.id])}까지</small></span><span>→</span></a>` : ''}<form method="post" action="/admin/ask/${k.id}"><button class="text">끝냈어요</button></form></div>`).join('') || '<p class="sub">새 연락이 없습니다.</p>'}
<h2>답을 기다리는 질문 ${open}건</h2>${qs.map((x) => `<div class="ask"><p><b>${esc(x.title)}</b> · ${esc(x.artist)}<br>${esc(x.note)}${x.answer ? `<br><b>답</b> ${esc(x.answer)}` : ''}</p>${x.answer ? '' : `<a class="go" href="sms:${x.aphone}?&body=${encodeURIComponent(`[${SITE}] ${x.title}에 질문이 왔습니다. 답하기: ${c.base}/me`)}">작가에게 문자로 알리기</a>`}<form method="post" action="/admin/question/${x.id}"><button class="text">지우기</button></form></div>`).join('') || '<p class="sub">질문이 없습니다.</p>'}
<h2>가게 벽 구독 ${spaces.length}곳</h2><p class="sub">작가가 직접 맡고 연락합니다. 하실 일은 없습니다.</p>${spaces.map((x) => `<div class="ask"><p><b>${esc(x.name)}</b> · ${x.state === 'on' ? '<strong class="good">구독 중</strong>' : x.state === 'end' ? '안 함' : x.artist_id ? '작가가 맡음' : '맡을 작가를 기다림'}<br>${esc(x.place)} · ${planText(x.plan)}</p>${x.img ? `<a class="text" href="/admin/space/${x.id}/photo">벽 사진 보기</a>` : ''}<form method="post" action="/admin/space/${x.id}/drop"><button class="text">지우기</button></form></div>`).join('') || '<p class="sub">신청한 가게가 없습니다.</p>'}
<h2>올라온 벽 ${walls.length}곳</h2>${walls.map((w) => `<div class="ask"><p><b>${budget(w.won)}</b> · ${cityOf(w)}<br>${+w.n ? `작품 ${w.n}점이 걸렸습니다` : '아직 걸린 작품이 없습니다'}</p>${+w.n && w.phone ? `<a class="go" href="sms:${w.phone}?&body=${encodeURIComponent(`[${SITE}] 보내주신 벽에 작가들이 작품 ${w.n}점을 걸었습니다. 보기: ${c.base}/wall/${w.id}`)}">구매자에게 문자로 알리기</a>` : ''}<a class="text" href="/admin/wall/${w.id.slice(0, 12)}/photo">사진 확인하기</a><form method="post" action="/admin/wall/${w.id.slice(0, 12)}"><button class="text">벽 지우기</button></form></div>`).join('') || '<p class="sub">올라온 벽이 없습니다.</p>'}
<h2>작품 부탁 ${jobs.length}건</h2>${jobs.map((j) => `<div class="ask"><p><b>${jobText(j)}</b><br>${esc(j.note)}</p><p>${+j.n ? `작가 ${j.n}명이 답했습니다` : '아직 답이 없습니다'}</p>${+j.n ? `<a class="go" href="sms:${j.phone}?&body=${encodeURIComponent(`[${SITE}] 부탁하신 작품에 작가 ${j.n}명이 답했습니다. 보기: ${c.base}/ask/${j.id}`)}">구매자에게 문자로 알리기</a>` : ''}<form method="post" action="/admin/job/${j.id}"><button class="text">부탁 내리기</button></form></div>`).join('') || '<p class="sub">새 부탁이 없습니다.</p>'}
<h2>작가 ${artists.length}명</h2>${due ? `<p class="sub"><strong class="hot">연회비 받을 때가 된 작가 ${due}명</strong></p>` : ''}${artists.map((a) => `<div class="ask"><p><b>${esc(a.name)}</b> · ${townOf(a)} · 작품 ${a.n}점 · <span class="tel">${phoneText(a.phone)}</span>${a.state === 'off' ? ' · 닫힘' : ''}<br><span class="sub">${esc(a.addr)}</span></p>${a.state === 'off' ? act(a.id, 'on', '다시 열기') : act(a.id, 'off', '페이지 닫기')}${act(a.id, 'pass', '비밀번호 새로 만들기')}</div>`).join('') || '<p class="sub">아직 없습니다.</p>'}
<h2>거래 기록 ${deals[0].n}건</h2><p>모두 ${won(deals[0].s)}</p><a class="pick" href="/admin/deals.csv"><span>엑셀 파일로 받기</span><span>↓</span></a><form method="post" action="/logout"><button class="text">로그아웃</button></form>` });
}));
on('GET', '/admin/proof/:id', boss(async (c, id) => { const a = await c.db.prepare('SELECT proof FROM artists WHERE id = ?').bind(id).first(); return wallPic(c, a && proved(a) ? { img: a.proof } : null); }));
on('GET', '/admin/artist/:id', boss(async (c, id) => { const a = await c.db.prepare('SELECT * FROM artists WHERE id = ?').bind(id).first(); return a ? page({ title: a.name, wide: true, back: '/admin/todo', body: profile(a, await worksOf(c, id), (w) => `/img/${w.img}`) }) : missing(c); }));
on('POST', '/admin/artist/:id/:k', boss(async (c, id, k) => {
  const a = await c.db.prepare('SELECT * FROM artists WHERE id = ?').bind(id).first(); if (!a) return missing(c);
  const set = (state, until) => c.db.prepare('UPDATE artists SET state = ?, until = ? WHERE id = ?').bind(state, until, id).run();
  if (k === 'ok') { await setTrust(c, a); return to(`/admin/todo?ok=${id}`); }
  else if (k === 'clear') await c.db.prepare('DELETE FROM reports WHERE artist_id = ?').bind(id).run();
  else if (k === 'redo' && !+a.trust) await dropProof(c, a, 'redo');
  else if (k === 'off') { await set('off', a.until); await dropProof(c, a); }
  else if (k === 'on') { await set('on', FOREVER); await c.db.prepare('DELETE FROM reports WHERE artist_id = ?').bind(id).run(); }
  else if (k === 'pass') {
    const p = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e8).padStart(8, '0');
    await c.db.batch([c.db.prepare('UPDATE artists SET pass = ? WHERE id = ?').bind(await passHash(c.env, p), id), c.db.prepare('DELETE FROM sessions WHERE who = ?').bind(id)]);
    return page({ title: '새 비밀번호', back: '/admin/todo', body: `<h1>${esc(a.name)} 작가의<br>새 비밀번호</h1><p class="won">${p}</p><p>이 화면을 벗어나면 다시 볼 수 없습니다. 본인인지 전화로 확인한 뒤 알려주세요.</p>` });
  } else return missing(c);
  return to('/admin/todo');
}));
on('POST', '/admin/ask/:id', boss(async (c, id) => { await c.db.prepare('UPDATE asks SET done = 1 WHERE id = ?').bind(id).run(); return to('/admin/todo'); }));
on('POST', '/admin/question/:id', boss(async (c, id) => { await c.db.prepare('DELETE FROM questions WHERE id = ?').bind(id).run(); return to('/admin/todo'); }));
on('GET', '/admin/space/:id/photo', boss(async (c, id) => { const x = await c.db.prepare('SELECT img FROM spaces WHERE id = ?').bind(id).first(); return wallPic(c, x?.img ? x : null); }));
on('POST', '/admin/space/:id/:k', boss(async (c, id, k) => {
  const x = await c.db.prepare('SELECT * FROM spaces WHERE id = ?').bind(id).first(); if (!x) return to('/admin/todo');
  if (k === 'drop') await dropSpace(c, x);
  return to('/admin/todo');
}));
on('GET', '/admin/wall/:k/photo', boss(async (c, k) => wallPic(c, await shortWall(c, k))));
on('POST', '/admin/wall/:k', boss(async (c, k) => { const w = await shortWall(c, k); if (w) await dropWall(c, w); return to('/admin/todo'); }));
on('POST', '/admin/job/:id', boss(async (c, id) => { await c.db.prepare("UPDATE jobs SET state = 'done' WHERE id = ?").bind(id).run(); return to('/admin/todo'); }));
on('GET', '/admin/deals.csv', boss(async (c) => {
  const { results } = await c.db.prepare('SELECT * FROM deals ORDER BY sold_on DESC').all();
  const cell = (v) => { const s = String(v); return `"${(/^[=+\-@\t]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"`; };
  const csv = [['거래일', '작품명', '크기', '작가', '판매자', '판매금액(원)', '작품사진'], ...results.map((d) => [d.sold_on, d.title, d.size, d.artist, d.seller, d.won * 10000, `${c.base}/img/${d.img}`])].map((r) => r.map(cell).join(',')).join('\r\n');
  return new Response('\ufeff' + csv, { headers: { 'content-type': 'text/csv;charset=utf-8', 'content-disposition': 'attachment; filename="deals.csv"', 'cache-control': 'no-store' } });
}));

// ───────── 검색으로 들어오는 읽을거리: 그림이 필요한 계기마다 한 장. 사실은 근거가 있는 것만 적는다
const longHo = (cm) => Object.entries(HO).map(([k, x]) => [+k, x[0]]).filter(([k]) => k > 0).sort((a, b) => Math.abs(a[1] - cm) - Math.abs(b[1] - cm))[0];
const sofaRows = [[150, '2인 소파'], [180, '3인 소파'], [210, '넓은 3인 소파'], [240, '4인 소파']].map(([w, t]) => { const [k, x] = longHo(w * 2 / 3); return `<tr><td><b>${t}</b><br>폭 ${w}cm</td><td><b>${k}호 안팎</b><br>긴 쪽 ${x}cm</td></tr>`; }).join('');
const TIPS = {
  open: { t: '개업 선물로 그림, 실패하지 않는 순서', row: ['개업 선물로 그림 고르기', '화분 대신 오래 남는 선물'], h: '개업 선물,<br>그림은 어떨까요?', d: '개업 선물로 그림을 고를 때 크기, 값, 전하는 방법. 화환과 화분 대신 가게에 오래 남는 선물을 작가에게 직접 사는 방법입니다.', lead: '화환은 며칠이면 치우지만, 그림은 <strong class="good">가게가 있는 동안</strong> 걸려 있습니다.',
    b: () => `<h2>고르는 순서</h2><ol class="flow">${[['eye', '걸 자리를 먼저 물어보세요', '벽 사진 한 장이면 됩니다. 비밀로 하고 싶으면 작은 작품이 안전합니다.'], ['art', '10호 안팎이 무난합니다', '긴 쪽이 53cm쯤이라 계산대 옆이나 입구에 두기 좋습니다. 벽에 못을 박지 않고 세워둘 수도 있습니다.'], ['pen', '이름을 넣고 싶으면 2~3주 전에', '가게 이름을 붓글씨로 쓰거나 그려 달라고 부탁할 수 있습니다. 걸리는 날은 작가마다 다릅니다.'], ['ok', '작가 이름과 한마디를 함께', '누가 만든 작품인지 적어 주면 주인이 손님에게 들려줄 이야기가 생깁니다.']].map(([i, t, d]) => `<li><i aria-hidden="true">${ico(i)}</i><div><b>${t}</b><p>${d}</p></div></li>`).join('')}</ol>`,
    q: [['취향에 안 맞으면 어떻게 하나요?', '작품을 고르지 말고 고를 기회를 선물하세요. 받는 분이 벽 사진을 올리면 작가들이 어울리는 작품을 걸어 보여줍니다.'], ['얼마쯤이 좋은가요?', '정해진 값은 없습니다. 한점에서는 예산을 고르면 그 안의 작품만 볼 수 있습니다.'], ['글씨나 그릇도 되나요?', '네. 서예, 도자기, 공예, 조각도 있습니다. 벽이 좁은 가게라면 놓는 작품이 낫습니다.']],
    go: [['/for/gift', '예산에 맞는 선물 보기', '값부터 고릅니다'], ['/ask', '가게 이름을 넣어 부탁하기', '작가들이 값과 날짜로 답합니다']] },
  move: { t: '이사한 집 거실 그림, 크기 고르는 법과 거는 높이', row: ['이사한 집 거실 그림 고르기', '소파 폭으로 정하는 크기'], h: '새 거실,<br>몇 호를 걸까요?', d: '소파 폭에 맞는 그림 호수와 거는 높이를 표로 정리했습니다. 사기 전에 우리 집 벽에 실제로 걸어보는 방법까지 안내합니다.', lead: '가장 흔한 실수는 <strong class="hot">너무 작은 그림</strong>을 사는 것입니다. 소파 폭의 3분의 2쯤 되면 안정돼 보입니다.',
    b: () => `<h2>소파 폭에 맞는 크기</h2><section class="lease-paper"><table><thead><tr><th>소파</th><th>어울리는 그림</th></tr></thead><tbody>${sofaRows}</tbody></table></section><p class="sub">큰 그림 한 점 대신 작은 그림 여러 점을 모아, 모두 합한 폭을 맞춰도 됩니다.</p><h2>거는 높이</h2><p>그림의 <strong>가운데가 바닥에서 145cm쯤</strong> 오게 겁니다. 미술관에서 많이 쓰는 높이입니다. 소파 위라면 등받이에서 한 뼘쯤 띄우세요.</p>`,
    q: [['전셋집인데 못을 박아도 되나요?', '집주인에게 먼저 물어보세요. 있는 못에 걸거나, 천장 몰딩에 거는 와이어를 쓰거나, 장식장 위에 세워두는 방법이 있습니다.'], ['걸어보고 안 어울리면요?', '한점에는 작가가 들고 와서 걸어보거나 택배로 받아 7일 걸어보는 작품이 있습니다. 안 사면 돌려보냅니다.'], ['몇 호가 몇 센티미터인가요?', '10호는 긴 쪽이 53cm, 30호는 90.9cm입니다. 호수 계산기에서 모두 볼 수 있습니다.']],
    go: [['/wall', '우리 집 벽에 걸어보기', '벽 사진 한 장이면 됩니다'], ['/size', '그림 호수 계산기', '센티미터를 호수로']] },
  office: { t: '사무실·병원·카페 그림, 살까 빌릴까? 비용 처리까지', row: ['사무실 그림, 살까 빌릴까?', '비용 처리까지 한눈에'], h: '우리 사무실 그림,<br>살까요 빌릴까요?', d: '사무실, 병원, 카페에 거는 그림을 살 때와 빌릴 때의 차이, 법인이 미술품을 비용으로 처리하는 기준(1천만 원 이하)을 정리했습니다.', lead: '한 작품을 오래 두려면 <strong class="good">구매</strong>, 계절마다 바꾸려면 <strong class="good">임대</strong>가 맞습니다.',
    b: () => `<h2>살 때와 빌릴 때</h2><section class="lease-paper"><table><thead><tr><th></th><th>구매</th><th>임대</th></tr></thead><tbody><tr><td><b>처음 드는 돈</b></td><td>작품값 전부</td><td>한 달치</td></tr><tr><td><b>바꾸고 싶을 때</b></td><td>되팔거나 옮겨야 함</td><td>다른 작품으로 교체</td></tr><tr><td><b>상했을 때</b></td><td>내 손해</td><td>약속서에 정한 만큼 물어줌</td></tr><tr><td><b>끝난 뒤</b></td><td>내 것</td><td>돌려줌</td></tr></tbody></table></section><h2>법인이라면 비용 처리</h2><p>사무실이나 복도처럼 <strong>여러 사람이 볼 수 있는 곳에 늘 걸어두는 미술품</strong>은, 거래 단위로 <strong class="good">1천만 원 이하</strong>이면 산 해의 비용으로 넣을 수 있습니다. 「법인세법 시행령」 제19조 제17호에 있는 내용입니다.</p><p class="note"><b>개인사업자는 다를 수 있습니다.</b> 업무와 관련이 없다고 보면 인정되지 않기도 하니, 사기 전에 세무사에게 확인하세요.</p>`,
    q: [['대표 방에 걸어도 비용이 되나요?', '여러 사람이 볼 수 있는 곳이 조건입니다. 혼자 보는 자리라면 인정되지 않을 수 있으니 세무사에게 확인하세요.'], ['증빙은 무엇을 받나요?', '작가가 사업자라면 계산서나 현금영수증을, 아니라면 어떤 증빙이 필요한지 세무사에게 먼저 물어보세요. 거는 자리 사진도 남겨두면 좋습니다.'], ['몇 점이 필요한지 모르겠어요', '벽 사진을 올리면 작가가 골라서 걸어 보여드립니다. 보고 나서 정하셔도 됩니다.']],
    go: [['/space', '가게와 사무실 벽 맡기기', `월 ${PLANS[0][1]}만 원부터`], ['/shop', '직접 골라 사거나 빌리기', '크기와 수를 정합니다']] },
  pack: { who: 'artist', t: '그림 택배 포장법, 몇 호까지 보낼 수 있을까?', row: ['그림 택배로 안전하게 보내기', '몇 호까지 되는지, 포장 순서'], h: '그림, 택배로<br>보내도 될까요?', d: '택배로 보낼 수 있는 그림 호수를 표로 정리하고, 캔버스와 액자를 포장하는 순서, 파손됐을 때 배상받는 법을 안내합니다.', lead: '<strong class="good">15호까지는 넉넉하고</strong> 20호는 빠듯합니다. 그보다 크면 직접 가져가거나 화물로 보내세요.',
    b: () => `<h2>몇 호까지 되나요?</h2><p>택배는 보통 상자의 <strong>세 변을 더해 160cm, 한 변 100cm</strong>까지 받습니다. 아래는 그림 둘레에 4cm씩 완충재를 두고, 두께를 8cm로 잡은 상자입니다.</p><section class="lease-paper"><table><thead><tr><th>그림</th><th>상자 세 변의 합</th></tr></thead><tbody>${[10, 15, 20, 30].map((k) => { const [a, b] = HO[k], n = Math.round(a + b + 24), ok = n <= 160 && a + 8 <= 100; return `<tr><td><b>${k}호</b><br>${a}×${b}cm</td><td><b>${n}cm</b><br>${ok ? (n > 150 ? '빠듯합니다. 재보고 보내세요' : '됩니다') : '<strong class="hot">넘습니다</strong>'}</td></tr>`; }).join('')}</tbody></table></section><h2>포장 순서</h2>${steps3([['eye', '사진부터 찍습니다', '앞면, 뒷면, 네 모서리를 찍어둡니다. 다툼이 생기면 이 사진이 증거입니다.'], ['art', '그림 앞면을 매끈한 종이로 덮습니다', '글라신지처럼 달라붙지 않는 종이를 씁니다. <strong class="hot">뽁뽁이를 물감에 바로 대면 자국이 남습니다.</strong> 덜 마른 유화는 보내지 마세요.'], ['home', '모서리 네 곳을 감쌉니다', '가장 먼저 부딪히는 곳입니다. 두꺼운 종이나 스펀지로 두 겹 감쌉니다.'], ['gift', '앞뒤에 판을 대고 상자에 넣습니다', '두꺼운 골판지를 앞뒤에 대면 눌림과 찔림을 막습니다. 흔들어서 소리가 나지 않을 때까지 채웁니다.'], ['pen', '운송장에 작품값을 적습니다', '값을 적지 않으면 배상 한도가 <strong class="hot">50만 원</strong>입니다(택배 표준약관). 비싼 작품은 추가 요금을 내야 한도가 올라갑니다.']])}<p class="note"><b>비싼 작품은 먼저 물어보세요.</b> 택배사마다 받는 물건과 배상 한도가 다릅니다. 미술품은 받지 않거나 배상하지 않는 곳도 있습니다.</p>`,
    q: [['유리 액자도 보낼 수 있나요?', '권하지 않습니다. 유리가 깨지면 그림까지 상합니다. 유리를 빼거나 아크릴로 바꿔 보내세요.'], ['받았는데 상했다고 하면요?', '포장까지 그대로 두고 사진을 찍어 보내달라고 하세요. 그리고 보낸 분이 택배사에 알립니다. 표준약관에서는 받은 날부터 14일이 지나면 배상받기 어렵습니다.'], ['말아서 보내도 되나요?', '종이 작품은 지관통에 느슨하게 말아 보낼 수 있습니다. 물감이 두꺼운 유화나 아크릴화는 갈라질 수 있어 말지 않는 편이 안전합니다.']],
    go: [['/sell', '내 작품 직접 팔기', '첫 1년 무료, 판매 수수료 0원'], ['/cert', '진품증명서 만들기', '상자에 함께 넣어 보내세요']] },
  first: { who: 'artist', t: '첫 작품 가격 정하기, 호당 얼마가 맞을까?', row: ['첫 작품 값 정하기', '기준이 없을 때 순서대로'], h: '첫 작품,<br>얼마에 내놓을까요?', d: '전시 경력이나 판매 기록이 없는 작가가 첫 작품값을 정하는 순서. 재료비와 시간에서 시작해 호당 가격으로 맞추는 방법을 예시로 설명합니다.', lead: '정답은 없습니다. 다만 <strong class="good">재료값과 시간에서 시작하면</strong> 이유를 말할 수 있는 값이 나옵니다.',
    b: () => `<h2>정하는 순서</h2>${steps3([['pen', '재료값을 모두 더합니다', '캔버스, 물감, 액자까지 넣습니다.'], ['won', '걸린 시간에 시간당 금액을 곱합니다', '적어도 최저임금보다 낮지 않게 잡아보세요.'], ['art', '크기로 나눠 호당 가격을 냅니다', '더한 금액을 호수로 나누면 내 호당 가격입니다.'], ['eye', '비슷한 작가와 견줘봅니다', '경력과 재료가 비슷한 작가의 전시나 온라인 가격표를 세 곳쯤 봅니다. 차이가 크면 이유를 생각해 봅니다.'], ['ok', '같은 크기는 같은 값으로 맞춥니다', '더 아끼는 작품이라고 값을 크게 달리하면 구매자가 헷갈립니다.']])}<h2>예를 들면</h2><section class="lease-paper"><table><tbody><tr><th>재료와 액자</th><td>8만 원</td></tr><tr><th>20시간 × 1만 5천 원</th><td>30만 원</td></tr><tr><th>더하면</th><td><b>38만 원</b></td></tr><tr><th>10호로 나누면</th><td><b class="good">호당 약 4만 원</b></td></tr></tbody></table></section><p class="sub">계산 방법을 보여드리는 예시이며, 권하는 값이 아닙니다.</p>`,
    q: [['지인에게는 깎아줘도 되나요?', '값은 그대로 두고 작은 작품이나 액자를 덤으로 드리는 편이 낫습니다. 깎아준 값이 알려지면 그것이 내 값이 됩니다.'], ['안 팔리면 값을 내려야 하나요?', '먼저 산 분이 있다면 내리지 않는 편이 좋습니다. 대신 작은 크기를 만들어 낮은 값의 작품을 함께 두세요.'], ['언제 올리면 되나요?', '작품이 꾸준히 팔리거나 전시 경력이 쌓였을 때 조금씩 올립니다. 올린 이유를 말할 수 있으면 됩니다.']],
    go: [['/price', '작품값 계산기', '내 숫자를 넣어 바로 계산'], ['/sell', '내 작품 직접 팔기', '첫 1년 무료, 판매 수수료 0원']] },
  shot: { who: 'artist', t: '그림 사진 잘 찍는 법, 휴대폰으로 충분합니다', row: ['작품 사진 잘 찍는 법', '휴대폰과 창가 빛이면 됩니다'], h: '작품 사진,<br>휴대폰이면 됩니다', d: '그림, 도자기, 공예품을 휴대폰으로 실물과 같은 색으로 찍는 방법. 빛, 각도, 배경, 꼭 찍어야 할 네 장을 정리했습니다.', lead: '사진을 망치는 것은 카메라가 아니라 <strong class="hot">조명과 각도</strong>입니다.',
    b: () => `<h2>찍는 순서</h2>${steps3([['home', '창가로 옮깁니다', '해가 바로 들지 않는 밝은 낮이 좋습니다. 방의 전등은 끄세요. 두 빛이 섞이면 색이 틀어집니다.'], ['art', '벽에 세우고 똑바로 마주 봅니다', '휴대폰 높이를 작품 가운데에 맞춥니다. 네 변이 화면과 나란해야 합니다.'], ['eye', '두세 걸음 물러나 2배로 당깁니다', '가까이서 찍으면 가장자리가 휘어 보입니다.'], ['ok', '화면에서 작품을 누르고 찍습니다', '초점과 밝기가 작품에 맞춰집니다. <strong class="hot">플래시는 끄세요.</strong>'], ['pen', '실물과 나란히 놓고 색을 봅니다', '다르면 밝기만 조금 고칩니다. 색을 예쁘게 바꾸는 필터는 쓰지 마세요. 받아 본 분이 실망합니다.']])}<h2>이 네 장이면 됩니다</h2><ul class="ways4">${[['art', '정면', '배경 없이 작품만'], ['eye', '가까이', '붓 자국이나 결이 보이게'], ['pen', '서명과 옆면', '두께와 마감까지'], ['home', '걸어둔 모습', '크기를 짐작할 수 있게']].map(([i, t, p]) => `<li><i aria-hidden="true">${ico(i)}</i><b>${t}</b><small>${p}</small></li>`).join('')}</ul>`,
    q: [['유리 액자에 내가 비쳐요', '되도록 액자에 넣기 전에 찍으세요. 이미 넣었다면 검은 옷을 입고, 창을 옆에 두고 찍으면 덜 비칩니다.'], ['도자기나 조각은요?', '흰 종이를 벽에서 바닥까지 이어 깔고 그 위에 올립니다. 정면, 옆, 위, 바닥을 돌아가며 찍으세요.'], ['컵이나 손을 함께 찍어도 되나요?', '크기를 보여주는 사진 한 장에는 좋습니다. 첫 사진은 작품만 나오게 하세요.']],
    go: [['/sell', '찍은 작품 올려서 팔기', '첫 1년 무료, 판매 수수료 0원'], ['/size', '그림 호수 계산기', '사진과 함께 적을 크기']] },
};
// 설명 그림은 tip/make.py로 만든다. 글로 읽어도 같은 내용을 알 수 있게 적는다
const PIC = {
  open: '계산대 옆에 못 없이 세워둔 10호 그림. 가로 53cm', move: '폭 180cm 3인 소파 위에 건 50호 그림. 가로 117cm이고 가운데가 바닥에서 145cm', office: '구매는 한 작품을 오래 두고 끝난 뒤에도 내 것, 임대는 달마다 내고 바꿔가며 걸다가 돌려줌',
  pack: '그림 택배 포장 네 단계. 사진 찍기, 종이로 덮기, 모서리 감싸기, 상자에 넣기', first: '재료와 액자 8만 원에 20시간 일한 값 30만 원을 더하면 38만 원, 10호로 나누면 호당 약 4만 원', shot: '창가 빛에 그림을 두고 두세 걸음 물러나 그림 가운데와 같은 높이에서 찍는 모습',
  size: '키 165cm인 사람과 견준 그림 크기. 10호 53cm, 30호 90.9cm, 50호 116.8cm, 100호 162.2cm',
};
const pic = (k, at = '') => `<img class="tip-pic" src="${at}/tip/${k}.jpg?v=1" width="1200" height="900" alt="${PIC[k]}">`;
const tipRows = (me, who = '') => Object.entries(TIPS).filter(([k, x]) => k !== me && (x.who || '') === who).map(([k, x]) => row(`/tip/${k}`, ...x.row)).join('');
on('GET', '/tip/:k', (c, k) => {
  const x = Object.hasOwn(TIPS, k) && TIPS[k]; if (!x) return missing(c);
  return page({ title: x.t, desc: x.d, back: '/', index: true, open: true, url: `${c.base}/tip/${k}`, img: `${c.base}/tip/${k}.jpg?v=1`, ld: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: x.q.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }, body: `<div><h1>${x.h}</h1><p>${x.lead}</p></div>${pic(k)}${x.b()}<h2>자주 묻는 것</h2><section class="worry">${x.q.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</section><h2>${x.who ? '이제 보여줄 차례입니다' : '이제 골라볼까요?'}</h2>${x.go.map((r) => row(...r)).join('')}<h2>함께 읽어보세요</h2>${tipRows(k, x.who)}` });
});

// ───────── 그 밖
on('GET', '/terms', () => page({ title: '이용약관', back: '/', body: `<div class="col doc">${TERMS}</div>` }));
on('GET', '/privacy', () => page({ title: '개인정보처리방침', back: '/', body: `<div class="col doc">${PRIVACY}</div>` }));
const NOW = 'b7e2c94d1f5a4e08a6c3d7f19b20e845';
on('GET', `/${NOW}.txt`, () => new Response(NOW, { headers: { 'content-type': 'text/plain' } }));
on('GET', '/robots.txt', (c) => new Response(`User-agent: *\nDisallow: /me\nDisallow: /my\nDisallow: /admin\nSitemap: ${c.base}/sitemap.xml\n`));
// 네이버에 내는 글 목록. 본문 전체를 담는다. 새 읽을거리를 쓰면 여기 날짜도 적는다
const WROTE = { open: '2026-12-25', move: '2026-12-25', office: '2026-12-25', pack: '2026-12-27', first: '2026-12-27', shot: '2026-12-27' };
on('GET', '/rss.xml', (c) => {
  const at = (d) => new Date(`${d}T09:00:00+09:00`).toUTCString(), l = Object.entries(TIPS).filter(([k]) => WROTE[k]).sort(([a], [b]) => WROTE[b].localeCompare(WROTE[a]));
  const text = (k, x) => `<p>${x.lead}</p>${pic(k, c.base)}${x.b()}${x.q.map(([q, a]) => `<h3>${q}</h3><p>${a}</p>`).join('')}`.replace(/<svg.*?<\/svg>|<i [^>]*><\/i>/gs, '').replace(/<i [^>]*>\s*<\/i>/g, '').replace(/ (class|aria-[a-z]+)="[^"]*"/g, '');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${SITE}</title><link>${c.base}/</link><description>작가와 구매자가 직접 만나는 곳, 한점의 읽을거리</description><language>ko</language><lastBuildDate>${at(WROTE[l[0][0]])}</lastBuildDate>${l.map(([k, x]) => `<item><title>${esc(x.t)}</title><link>${c.base}/tip/${k}</link><guid>${c.base}/tip/${k}</guid><pubDate>${at(WROTE[k])}</pubDate><description><![CDATA[${text(k, x)}]]></description></item>`).join('')}</channel></rss>`, { headers: { 'content-type': 'application/rss+xml; charset=utf-8' } });
});
on('GET', '/sitemap.xml', async (c) => {
  const d = today(), [a, w] = await c.db.batch([c.db.prepare(`SELECT a.id FROM artists a WHERE ${OPEN} LIMIT 5000`).bind(d), c.db.prepare(`SELECT w.id FROM works w JOIN artists a ON a.id = w.artist_id WHERE ${OPEN} ORDER BY w.created DESC LIMIT 20000`).bind(d)]);
  const towns = await openCities(c), kinds = await Promise.all(towns.map((at) => kindsOf(c, at))), urls = ['/', '/buy', '/sell', '/wall', '/space', '/art', '/artists', '/shop', '/join', '/ask', ...Object.keys(DAYS).map((k) => `/for/${k}`), '/guide', '/guide/artist', ...Object.values(TOOLS).map((x) => x[0]), ...towns.flatMap((at, i) => ['', 'rent', ...kinds[i]].map((k) => cityPath(k, at))), ...a.results.map((x) => `/artist/${x.id}`), ...w.results.map((x) => `/art/${x.id}`)];
  // 시험 중에는 검색에 열어둔 화면만 싣는다(견본은 빼고)
  if (cfg.trial) urls.splice(0, urls.length, '/', '/sell', '/join', '/guide/artist', ...Object.values(TOOLS).map((x) => x[0]), ...Object.keys(TIPS).map((k) => `/tip/${k}`));
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${c.base}${u}</loc></url>`).join('')}</urlset>`, { headers: { 'content-type': 'application/xml' } });
});
const missing = () => page({ title: '없는 페이지', status: 404, body: done('찾으시는 페이지가 없습니다', '작품이 내려갔거나 주소가 바뀌었을 수 있습니다.', row('/art', '작품 보러 가기')) });

async function image(req, env, ctx, key) {
  if (key.startsWith('wall')) return new Response('없음', { status: 404 }); // 구매자의 벽 사진은 아무나 열 수 없다
  if (isSample(key)) return to(`/sample/${key.slice(6).replace('jpeg', 'jpg')}`);
  const cache = globalThis.caches?.default, hit = await cache?.match(req.url); if (hit) return hit;
  const o = await env.IMAGES.get(key); if (!o) return new Response('없음', { status: 404 });
  const r = new Response(o.body, { headers: { 'content-type': o.httpMetadata?.contentType || 'image/jpeg', 'cache-control': 'public, max-age=2592000, s-maxage=2592000, immutable', 'x-content-type-options': 'nosniff' } });
  if (cache) ctx.waitUntil(cache.put(req.url, r.clone()));
  return r;
}

// 로그인한 작가가 누르는 모든 공유 단추에 그 작가 표시(f)를 붙인다. 구매자의 부탁과 동료 확인 링크는 건드리지 않는다
async function signed(c, path, res) {
  if (c.artist?.state !== 'on' || path.startsWith('/ask/') || path.startsWith('/wall/') || path.startsWith('/vouch/') || !(res.headers.get('content-type') || '').startsWith('text/html')) return res;
  return new Response((await res.text()).replace(/ data-share="([^"]*)"/g, (_, u) => ` data-share="${u}${u.includes('?') ? '&#38;' : '?'}f=${c.artist.id}"`), { status: res.status, headers: res.headers });
}
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), base = env.BASE || url.origin, method = req.method === 'HEAD' ? 'GET' : req.method;
    cfg.base = base;
    // 한 프로그램이 두 주소(하위 주소와 전용 주소)에서 열릴 때: PREFIX는 화면 속 링크, MOUNT는 들어온 주소에서 지울 마디
    if (env.PREFIX !== undefined) cfg.prefix = env.PREFIX;
    const mount = env.MOUNT ?? cfg.prefix;
    // Next.js는 basePath를 떼고 넘겨주기도 하므로 마지막 마디까지 지운다
    if (mount) url.pathname = url.pathname.replace(new RegExp(`^.*?/${mount.split('/').pop()}(?=/|$)`), '') || '/';
    try {
      const m = /^\/img\/([\w]+\.(?:jpeg|png|webp))$/.exec(url.pathname);
      if (m && method === 'GET') return await image(req, env, ctx, m[1]);
      if (!env.PEPPER) return new Response('설정이 끝나지 않았습니다.', { status: 503 });
      if (method === 'POST' && !(env.ORIGINS || [url.origin]).includes(req.headers.get('origin'))) return new Response('잘못된 요청입니다.', { status: 403 });
      if (+req.headers.get('content-length') > 8e6) return new Response('사진이 너무 큽니다.', { status: 413 });
      const c = { req, env, db: env.DB, url, base, ip: env.IP || req.headers.get('cf-connecting-ip') || '0' };
      c.info = infoOf(req);
      c.cheer = /(?:^|; )dnhc=([0-9a-f]{32})/.exec(req.headers.get('cookie') || '')?.[1] || '';
      const hm = /(?:^|; )dnhr=([a-z-]+)/.exec(req.headers.get('cookie') || '')?.[1]; c.home = Object.hasOwn(CITIES, hm || '') && stageOf(hm) ? hm : 'chungju';
      const t = /(?:^|; )dnhg=([0-9a-f]{48})/.exec(req.headers.get('cookie') || '')?.[1];
      if (t) {
        c.token = await sha(t);
        c.who = (await c.db.prepare('SELECT who FROM sessions WHERE token = ? AND until > ?').bind(c.token, now()).first())?.who;
        if (c.who && c.who !== 'admin') c.artist = await c.db.prepare('SELECT * FROM artists WHERE id = ?').bind(c.who).first();
        if (c.artist && !hm) c.home = c.artist.city;
      }
      const path = url.pathname.length > 1 ? url.pathname.replace(/\/$/, '') : '/';
      for (const [me, re, fn] of R) { const p = me === method && re.exec(path); if (p) return await signed(c, path, await fn(c, ...p.slice(1))); }
      return await missing();
    } catch (e) {
      if (e instanceof Bad) return page({ title: '확인해 주세요', status: 400, body: done('확인해 주세요', esc(e.message)) });
      console.error(e.stack || e);
      return page({ title: '잠시 문제가 생겼습니다', status: 500, body: done('잠시 문제가 생겼습니다', '조금 뒤에 다시 해주세요.') });
    }
  },
  async scheduled(_, env) {
    await setFree({ db: env.DB, env });
    // 지난 차례를 다음 사람에게 넘긴다
    for (const h of (await env.DB.prepare("SELECT DISTINCT work_id FROM holds WHERE until = '' OR until < ?").bind(kst()).all()).results) await queue(env.DB, h.work_id);
    for (const x of (await env.DB.prepare("SELECT * FROM spaces WHERE state <> 'on' AND created < ?").bind(kst(-180)).all()).results) await dropSpace({ db: env.DB, env }, x);
    for (const w of (await env.DB.prepare('SELECT * FROM walls WHERE created < ?').bind(kst(-WALL_DAYS)).all()).results) await dropWall({ db: env.DB, env }, w);
    await env.DB.prepare("DELETE FROM questions WHERE answer = '' AND created < ?").bind(kst(-180)).run();
    await env.DB.batch([env.DB.prepare('DELETE FROM asks WHERE created < ?').bind(kst(-365)), env.DB.prepare('DELETE FROM vouches WHERE created < ?').bind(kst(-365)), env.DB.prepare('DELETE FROM bids WHERE job_id IN (SELECT id FROM jobs WHERE created < ?)').bind(kst(-180)), env.DB.prepare('DELETE FROM jobs WHERE created < ?').bind(kst(-180)), env.DB.prepare('DELETE FROM visits WHERE created < ?').bind(kst(-365)), env.DB.prepare('DELETE FROM sessions WHERE until < ?').bind(now()), env.DB.prepare('DELETE FROM tries WHERE until < ?').bind(now())]);
  },
};
