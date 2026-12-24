import { cfg, page, esc, won, PLAN, SHOP, SITE, phoneText, err, field, tel, photo, go, row, menu, card, profile, agree, done } from './view.js';
import { TERMS, PRIVACY } from './docs.js';

const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const rid = (n = 8) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async (t) => hex(await crypto.subtle.digest('SHA-256', enc.encode(t)));
const now = () => Math.floor(Date.now() / 1000);
const kst = (days = 0) => new Date(Date.now() + 9 * 3600e3 + days * 864e5).toISOString();
const today = () => kst().slice(0, 10);
const addMonths = (day, m) => { const d = new Date(day + 'T00:00:00Z'), k = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + m); d.setUTCDate(Math.min(k, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); return d.toISOString().slice(0, 10); };
const same = (a, b) => { if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; };
const FREE = 30; // 6개월 무료 창립회원 수
const LIMIT = 20; // 생활예술인 그림 수
const OPEN = "a.state = 'on' AND a.until >= ?"; // 손님에게 보이는 작가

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
const consent = (f) => { if (!f.get('agree')) throw new Bad('개인정보 수집에 동의해 주세요.'); };

async function saveImage(c, file) {
  if (!file || typeof file === 'string' || !file.size) return '';
  if (file.size > 6e6) throw new Bad('사진이 너무 큽니다. 다른 사진을 골라주세요.');
  const b = new Uint8Array(await file.arrayBuffer());
  const type = b[0] === 0xff && b[1] === 0xd8 ? 'jpeg' : b[0] === 0x89 && b[1] === 0x50 ? 'png' : b[0] === 0x52 && b[8] === 0x57 && b[9] === 0x45 ? 'webp' : '';
  if (!type) throw new Bad('사진 파일만 올릴 수 있습니다.');
  const key = `${rid(12)}.${type}`;
  await c.env.IMAGES.put(key, b, { httpMetadata: { contentType: `image/${type}` } });
  return key;
}
const dropImage = async (c, key) => {
  if (key && !(await c.db.prepare('SELECT 1 FROM deals WHERE img = ?').bind(key).first())) await c.env.IMAGES.delete(key);
};
const worksOf = async (c, id) => (await c.db.prepare('SELECT * FROM works WHERE artist_id = ? ORDER BY created DESC').bind(id).all()).results;
const openWork = (c, id) => c.db.prepare(`SELECT w.*, a.name artist, a.show_phone, a.phone FROM works w JOIN artists a ON a.id = w.artist_id WHERE w.id = ? AND ${OPEN}`).bind(id, today()).first();

const R = [];
const on = (method, path, fn) => R.push([method, new RegExp(`^${path.replace(/:\w+/g, '([\\w-]+)')}$`), fn]);
// 양식 하나 = 보여주기와 받기 한 쌍. 잘못 적으면 적은 내용을 그대로 두고 알려준다.
const form = (path, show, save) => {
  on('GET', path, (c, ...p) => show(c, {}, '', ...p));
  on('POST', path, async (c, ...p) => {
    const f = await c.req.formData();
    try { return await save(c, f, ...p); } catch (e) { if (!(e instanceof Bad)) throw e; return show(c, Object.fromEntries([...f].filter(([, v]) => typeof v === 'string')), e.message, ...p); }
  });
};

// ───────── 손님
on('GET', '/', (c) => page({ home: true, me: c.artist, index: true, url: c.base + '/', img: c.base + '/hero.jpg', body: `<div class="wall"><div class="hang"><div class="frame"><img src="/hero.jpg" alt="해 질 무렵 호수에 돛단배가 떠 있는 유화"></div></div></div><div class="sheet"><h1>우리 동네 작가의 그림,<br>어떻게 도와드릴까요?</h1><nav class="menu" aria-label="할 일 고르기">${menu('/art', 'art', '그림을 사고 싶어요', '작가에게 바로, 수수료 0원')}${menu('/shop', 'shop', '가게에 걸고 싶어요', '월 3만 원부터, 3개월마다 새 그림')}${menu(c.artist ? '/me' : '/join', 'brush', '저는 그림을 그려요', '내 그림을 직접 올리고 팔기')}</nav></div>` }));

on('GET', '/art', async (c) => {
  const n = 24, p = Math.max(1, Math.min(500, +c.url.searchParams.get('p') || 1));
  const { results } = await c.db.prepare(`SELECT w.* FROM works w JOIN artists a ON a.id = w.artist_id WHERE ${OPEN} ORDER BY w.state = 'sold', w.created DESC LIMIT ? OFFSET ?`).bind(today(), n + 1, (p - 1) * n).all();
  const more = results.length > n;
  return page({ title: '그림 고르기', wide: true, back: p > 1 ? `/art?p=${p - 1}` : '/', step: '1 / 3', index: p === 1, url: c.base + '/art', body: results.length ? `<h1>마음에 드는 그림을 눌러주세요</h1><div class="grid">${results.slice(0, n).map((w) => card(w)).join('')}</div>${more ? `<a class="pick" href="/art?p=${p + 1}"><span>그림 더 보기</span><span>→</span></a>` : ''}` : `<h1>첫 그림을 기다리고 있습니다</h1><p>곧 우리 동네 작가의 그림이 올라옵니다.</p>${row('/join', '저는 그림을 그려요')}` });
});
on('GET', '/art/:id', async (c, id) => {
  const w = await openWork(c, id); if (!w) return missing(c);
  const img = `${c.base}/img/${w.img}`, url = `${c.base}/art/${id}`, desc = `${w.artist} 작가 · ${w.size} · ${won(w.won)}`;
  return page({ title: w.title, wide: true, back: '/art', step: '2 / 3', index: true, url, img, desc, ld: { '@context': 'https://schema.org', '@type': ['VisualArtwork', 'Product'], name: w.title, image: img, url, size: w.size, artMedium: w.material || undefined, creator: { '@type': 'Person', name: w.artist, url: `${c.base}/artist/${w.artist_id}` }, offers: { '@type': 'Offer', price: w.won * 10000, priceCurrency: 'KRW', availability: `https://schema.org/${w.state === 'sold' ? 'SoldOut' : 'InStock'}` } },
    body: `<div class="two"><div class="room"><img class="big" src="/img/${w.img}" alt="${esc(w.title)}"></div><div class="col"><div><h1>${esc(w.title)}</h1><p>${esc([w.size, w.material].filter(Boolean).join(' · '))}</p></div><p class="won">${won(w.won)}</p>${w.state === 'sold' ? '<p class="go dark">판매된 그림입니다</p>' : `<a class="go" href="/art/${id}/ask">이 그림 살래요</a>`}${row(`/artist/${w.artist_id}`, esc(w.artist), '작가 소개 보기')}<p class="sub">작가에게 직접 삽니다. ${SITE}는 연결만 해드리고 거래 당사자는 아닙니다.</p></div></div>` });
});
form('/art/:id/ask', async (c, v, e, id) => {
  const w = await openWork(c, id); if (!w || w.state === 'sold') return missing(c);
  return page({ title: '구매 문의', back: `/art/${id}`, step: '3 / 3', body: `<h1>전화번호를 남겨주세요</h1><div class="mini"><img src="/img/${w.img}" alt=""><span><b>${esc(w.title)}</b><br>${won(w.won)}</span></div>${err(e)}<form method="post">${tel(v)}${agree}${go('작가에게 전화 부탁하기')}</form>${w.show_phone ? `<a class="pick" href="tel:${w.phone}"><span>바로 전화하기<small>${phoneText(w.phone)}</small></span><span>→</span></a>` : ''}` });
}, async (c, f, id) => {
  const w = await openWork(c, id); if (!w || w.state === 'sold') return missing(c);
  const p = phone(f); consent(f); await limit(c, `ask|${c.ip}`, 10, 3600);
  await c.db.prepare("INSERT INTO asks (id, kind, work_id, artist_id, what, phone, created) VALUES (?, 'buy', ?, ?, ?, ?, ?)").bind(rid(), id, w.artist_id, `${w.title} (${won(w.won)})`, p, kst()).run();
  return to('/done/buy');
});
on('GET', '/artist/:id', async (c, id) => {
  const a = await c.db.prepare(`SELECT a.* FROM artists a WHERE a.id = ? AND ${OPEN}`).bind(id, today()).first(); if (!a) return missing(c);
  const works = await worksOf(c, id);
  return page({ title: `${a.name} 작가`, wide: true, back: '/art', index: true, url: `${c.base}/artist/${id}`, desc: a.intro.slice(0, 120), img: works[0] && `${c.base}/img/${works[0].img}`, body: profile(a, works) });
});

// ───────── 가게
on('GET', '/shop', (c) => page({ title: '가게에 그림 걸기', back: '/', step: '1 / 3', index: true, url: c.base + '/shop', desc: '월 3만 원부터 동네 작가의 그림을 가게에 걸고 3개월마다 바꿔드립니다.', body: `<h1>어떤 크기를 걸고 싶으세요?</h1><div class="list">${Object.keys(SHOP).map((n) => row(`/shop/${n}`, SHOP[n][0], SHOP[n][1], `월 ${n}만 원`)).join('')}</div>` }));
on('GET', '/shop/:n', (c, n) => (SHOP[n] ? page({ title: '가게에 그림 걸기', back: '/shop', step: '2 / 3', body: `<h1>월 ${n}만 원에 다 해드립니다</h1><div class="list"><p>그림을 골라 <b>걸어드리고</b></p><p>3개월마다 <b>바꿔드리고</b></p><p>마음에 들면 <b>사셔도 됩니다</b></p></div><a class="go" href="/shop/${n}/ask">좋아요, 신청할게요</a>` }) : missing(c)));
form('/shop/:n/ask', (c, v, e, n) => (SHOP[n] ? page({ title: '가게 신청', back: `/shop/${n}`, step: '3 / 3', body: `<h1>어디로 연락드릴까요?</h1><div class="mini"><span><b>${SHOP[n][0]}</b><br>월 ${n}만 원</span></div>${err(e)}<form method="post">${field('name', '가게 이름', v, { attr: 'maxlength="40"' })}${tel(v)}${agree}${go('상담 전화 받기')}</form>` }) : missing(c)), async (c, f, n) => {
  if (!SHOP[n]) return missing(c);
  const name = text(f, 'name', '가게 이름을', 40), p = phone(f); consent(f); await limit(c, `ask|${c.ip}`, 10, 3600);
  await c.db.prepare("INSERT INTO asks (id, kind, what, name, phone, created) VALUES (?, 'shop', ?, ?, ?, ?)").bind(rid(), `${SHOP[n][0]}, 월 ${n}만 원`, name, p, kst()).run();
  return to('/done/shop');
});
on('GET', '/done/:k', (c, k) => page({ title: '신청됐습니다', body: k === 'shop' ? done('신청됐습니다', '전화드린 뒤 가게에 찾아가 어울리는 그림을 골라드립니다.') : done('작가에게 전했습니다', '작가가 직접 전화드려 그림을 보여드리고 받는 방법을 정합니다.', row('/art', '다른 그림 더 보기')) }));

// ───────── 작가 가입과 로그인
on('GET', '/join', (c) => (c.artist ? to('/me') : page({ title: '작가 가입', back: '/', step: '1 / 5', index: true, url: c.base + '/join', desc: '연회비만 내면 그림이 팔려도 수수료 0원. 작가가 직접 소개와 그림을 올립니다.', body: `<h1>어느 쪽이세요?</h1><div class="list">${[10, 6].map((n) => row(`/join/${n}`, PLAN[n][0], PLAN[n][1], `연 ${n}만 원`)).join('')}</div><p><b>먼저 오신 ${FREE}분은 6개월 무료</b>이고, 그림이 팔려도 수수료는 0원입니다.</p><a class="text" href="/login">이미 가입했어요</a>` })));
form('/join/:n', (c, v, e, n) => (!PLAN[n] ? missing(c) : c.artist ? to('/me') : page({ title: '작가 가입', back: '/join', step: '2 / 5', body: `<h1>이름과 전화번호를 적어주세요</h1>${err(e)}<form method="post">${field('name', '작가 이름', v, { attr: 'maxlength="20" autocomplete="name"' })}${tel(v)}${field('pass', '비밀번호 (6자 이상)', v, { type: 'password', attr: 'minlength="6" maxlength="60" autocomplete="new-password"' })}<label class="chk"><input type="checkbox" name="show" value="1" ${v.show ? 'checked' : ''}><span>손님이 바로 전화할 수 있게 번호를 보여주기</span></label><label class="chk"><input type="checkbox" name="terms" value="1" required><span><a href="/terms" target="_blank">이용약관</a>에 동의합니다 (필수)</span></label>${agree}${go('다음')}</form>` })), async (c, f, n) => {
  if (!PLAN[n]) return missing(c);
  const name = text(f, 'name', '작가 이름을', 20), p = phone(f), pass = String(f.get('pass') ?? '');
  if (pass.length < 6 || pass.length > 60) throw new Bad('비밀번호를 6자 이상으로 적어주세요.');
  if (!f.get('terms')) throw new Bad('이용약관에 동의해 주세요.'); consent(f);
  await limit(c, `join|${c.ip}`, 5, 3600);
  if (await c.db.prepare('SELECT 1 FROM artists WHERE phone = ?').bind(p).first()) throw new Bad('이미 가입된 번호입니다. 로그인해 주세요.');
  const id = rid();
  await c.db.prepare('INSERT INTO artists (id, phone, pass, name, plan, show_phone, created) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, p, await passHash(c.env, pass), name, +n, f.get('show') ? 1 : 0, kst()).run();
  return to('/me/intro', await login(c, id));
});
form('/login', (c, v, e) => (c.artist ? to('/me') : page({ title: '작가 로그인', back: '/', body: `<h1>작가 로그인</h1>${err(e)}<form method="post">${tel(v)}${field('pass', '비밀번호', v, { type: 'password', attr: 'autocomplete="current-password"' })}${go('들어가기')}</form><a class="text" href="/join">처음이세요? 작가로 가입하기</a>` })), async (c, f) => {
  const p = phone(f); await limit(c, `in|${p}`, 10, 1800); await limit(c, `in|${c.ip}`, 30, 1800);
  const a = await c.db.prepare('SELECT id, pass FROM artists WHERE phone = ?').bind(p).first();
  const ok = await passOk(c.env, String(f.get('pass') ?? '').slice(0, 60), a?.pass ?? `${'0'.repeat(32)}:${'0'.repeat(64)}`);
  if (!a || !ok) throw new Bad('전화번호나 비밀번호가 맞지 않습니다.');
  return to('/me', await login(c, a.id));
});
on('POST', '/logout', async (c) => { if (c.token) await c.db.prepare('DELETE FROM sessions WHERE token = ?').bind(c.token).run(); return to('/', `dnhg=; Path=${cfg.prefix || '/'}; HttpOnly; Secure; SameSite=Lax; Max-Age=0`); });

// ───────── 내 작가 페이지
const mine = (fn) => (c, ...p) => (c.artist ? fn(c, ...p) : to('/login'));
on('GET', '/me', mine(async (c) => {
  const a = c.artist, works = await worksOf(c, a.id), old = a.state === 'on' && a.until < today();
  const asks = (await c.db.prepare('SELECT * FROM asks WHERE artist_id = ? AND done = 0 ORDER BY created DESC LIMIT 50').bind(a.id).all()).results;
  if (a.state === 'draft' && !a.intro) return to('/me/intro');
  if (a.state === 'draft' && !works.length) return to('/me/work/new');
  const top = a.state === 'draft' ? `<p class="note"><b>손님에게 이렇게 보입니다.</b> 마음에 드시면 맨 아래 단추를 눌러주세요.</p>`
    : a.state === 'wait' ? `<p class="note"><b>확인하고 있습니다.</b> 확인이 끝나면 손님에게 보입니다.</p>`
    : a.state === 'off' ? `<p class="err">지금은 페이지가 닫혀 있습니다.</p>`
    : old ? `<p class="err">회원 기간이 끝나 손님에게 보이지 않습니다. 연회비 ${a.plan}만 원을 내시면 다시 열립니다.</p>`
    : `<p class="note"><b>손님에게 보이고 있습니다.</b> <span class="tel">${a.until.replace(/-/g, '. ')}까지</span></p>`;
  return page({ title: '내 페이지', me: true, step: a.state === 'draft' ? '5 / 5' : '', wide: true, body: `${top}${asks.map((q) => `<div class="ask"><p><b>${esc(q.what)}</b> 그림을 사고 싶어 하십니다</p><a class="go" href="tel:${q.phone}">${phoneText(q.phone)} 전화하기</a><form method="post" action="/me/ask/${q.id}"><button class="text">연락했어요</button></form></div>`).join('')}
${profile(a, works, (w) => `/me/work/${w.id}`)}<div class="list">${a.state === 'draft' ? `<form method="post" action="/me/open">${go('이대로 열기')}</form>` : ''}${row('/me/work/new', '그림 더 올리기')}${row('/me/intro', '소개 고치기')}${a.state === 'on' && !old ? row(`/artist/${a.id}`, '손님 화면으로 보기') : ''}</div><p class="sub">그림을 누르면 고치거나 팔린 것으로 바꿀 수 있습니다.</p><form method="post" action="/logout"><button class="text">로그아웃</button></form><a class="text" href="/me/leave">탈퇴하기</a>` });
}));
on('POST', '/me/open', mine(async (c) => {
  // 시험 운영에서는 창립회원 30명까지 바로 열린다
  const free = cfg.trial && +(await c.db.prepare("SELECT COUNT(*) n FROM artists WHERE state IN ('on', 'off')").first()).n < FREE;
  await c.db.prepare("UPDATE artists SET state = ?, until = ? WHERE id = ? AND state = 'draft' AND intro <> '' AND EXISTS (SELECT 1 FROM works WHERE artist_id = ?3)").bind(free ? 'on' : 'wait', free ? addMonths(today(), 6) : null, c.artist.id).run(); return to('/me'); }));
on('POST', '/me/ask/:id', mine(async (c, id) => { await c.db.prepare('UPDATE asks SET done = 1 WHERE id = ? AND artist_id = ?').bind(id, c.artist.id).run(); return to('/me'); }));
form('/me/intro', mine((c, v, e) => { const a = c.artist, d = a.state === 'draft'; return page({ title: '작가 소개', back: d && !a.intro ? '/' : '/me', step: d ? '3 / 5' : '', body: `<h1>작가님을 소개해 주세요</h1>${err(e)}<form method="post" enctype="multipart/form-data">${photo('photo', a.photo, '얼굴 사진<br>고르기', true, 500)}<label class="f">한마디<textarea name="intro" rows="5" maxlength="300" required placeholder="예) 충주에서 호수와 동네 풍경을 그립니다.">${esc(v.intro ?? a.intro)}</textarea></label><label class="chk"><input type="checkbox" name="show" value="1" ${(e ? v.show : a.show_phone) ? 'checked' : ''}><span>손님이 바로 전화할 수 있게 번호를 보여주기</span></label>${go(d ? '다음' : '저장하기')}</form>` }); }), mine(async (c, f) => {
  const a = c.artist, intro = text(f, 'intro', '한마디를', 300), key = await saveImage(c, f.get('photo'));
  await c.db.prepare('UPDATE artists SET intro = ?, photo = ?, show_phone = ? WHERE id = ?').bind(intro, key || a.photo, f.get('show') ? 1 : 0, a.id).run();
  if (key) await dropImage(c, a.photo);
  return to('/me');
}));
const workForm = (v, img, label) => `<form method="post" enctype="multipart/form-data">${photo('img', img, '그림 사진 고르기<small>바로 찍으셔도 됩니다</small>', false, 1400)}${field('title', '제목', v, { attr: 'maxlength="40"' })}<div class="pair">${field('size', '크기', v, { attr: 'maxlength="30" placeholder="예) 10호"' })}${field('won', '가격 (만 원)', v, { attr: 'inputmode="numeric" maxlength="5" data-num placeholder="예) 30"' })}</div>${field('material', '재료 (안 적어도 됩니다)', v, { optional: true, attr: 'maxlength="30" placeholder="예) 캔버스에 유채"' })}${go(label)}</form>`;
const readWork = (f) => [text(f, 'title', '제목을', 40), text(f, 'size', '크기를', 30), price(f), text(f, 'material', '재료를', 30, 0)];
form('/me/work/new', mine((c, v, e) => page({ title: '그림 올리기', back: c.artist.state === 'draft' ? '/me/intro' : '/me', step: c.artist.state === 'draft' ? '4 / 5' : '', body: `<h1>그림을 올려주세요</h1>${err(e)}${workForm(v, '', '이 그림 올리기')}` })), mine(async (c, f) => {
  const a = c.artist, w = readWork(f);
  const n = (await c.db.prepare("SELECT COUNT(*) n FROM works WHERE artist_id = ? AND state = 'on'").bind(a.id).first()).n;
  if (a.plan === 6 && n >= LIMIT) throw new Bad(`생활예술인은 ${LIMIT}점까지 올릴 수 있습니다. 팔린 그림은 세지 않습니다.`);
  if (n >= 500) throw new Bad('그림이 너무 많습니다. 오래된 그림을 지워주세요.');
  const img = await saveImage(c, f.get('img')); if (!img) throw new Bad('그림 사진을 골라주세요.');
  await c.db.prepare('INSERT INTO works (title, size, won, material, id, artist_id, img, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(...w, rid(), a.id, img, kst()).run();
  return to('/me');
}));
const myWork = (c, id) => c.db.prepare('SELECT * FROM works WHERE id = ? AND artist_id = ?').bind(id, c.artist.id).first();
form('/me/work/:id', mine(async (c, v, e, id) => {
  const w = await myWork(c, id); if (!w) return missing(c);
  if (w.state === 'sold') return page({ title: w.title, back: '/me', body: `<div class="room"><img class="big" src="/img/${w.img}" alt=""></div><h1>${esc(w.title)}</h1><p class="note"><b>판매된 그림입니다.</b> 거래 기록이 남아 있어 고칠 수 없습니다.</p><form method="post" action="/me/work/${id}/delete"><button class="text">내 페이지에서 지우기</button></form>` });
  return page({ title: '그림 고치기', back: '/me', body: `<h1>그림 고치기</h1>${err(e)}${workForm(e ? v : w, w.img, '저장하기')}${row(`/me/work/${id}/sold`, '팔렸어요')}<form method="post" action="/me/work/${id}/delete"><button class="text">이 그림 지우기</button></form>` });
}), mine(async (c, f, id) => {
  const w = await myWork(c, id); if (!w || w.state === 'sold') return missing(c);
  const x = readWork(f), key = await saveImage(c, f.get('img'));
  await c.db.prepare('UPDATE works SET title = ?, size = ?, won = ?, material = ?, img = ? WHERE id = ?').bind(...x, key || w.img, id).run();
  if (key) await dropImage(c, w.img);
  return to('/me');
}));
form('/me/work/:id/sold', mine(async (c, v, e, id) => {
  const w = await myWork(c, id); if (!w || w.state === 'sold') return missing(c);
  return page({ title: '팔렸어요', back: `/me/work/${id}`, body: `<h1>축하드립니다!<br>얼마에 파셨어요?</h1><div class="mini"><img src="/img/${w.img}" alt=""><b>${esc(w.title)}</b></div>${err(e)}<form method="post">${field('won', '판 가격 (만 원)', e ? v : w, { attr: 'inputmode="numeric" maxlength="5" data-num' })}${field('day', '판 날짜', { day: v.day || today() }, { type: 'date', attr: `max="${today()}"` })}<p class="sub">미술진흥법에 따라 거래 기록을 남깁니다. 손님에게는 보이지 않습니다.</p>${go('판매됨으로 바꾸기')}</form>` });
}), mine(async (c, f, id) => {
  const w = await myWork(c, id), n = price(f), day = String(f.get('day') ?? ''); if (!w || w.state === 'sold') return missing(c);
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || day > today() || isNaN(Date.parse(day))) throw new Bad('판 날짜를 확인해 주세요.');
  await c.db.batch([c.db.prepare("UPDATE works SET state = 'sold' WHERE id = ?").bind(id), c.db.prepare('INSERT INTO deals VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(rid(), id, w.title, w.size, c.artist.name, `${c.artist.name} (${phoneText(c.artist.phone)})`, n, w.img, day, kst())]);
  return to('/me');
}));
on('POST', '/me/work/:id/delete', mine(async (c, id) => { const w = await myWork(c, id); if (w) { await c.db.prepare('DELETE FROM works WHERE id = ?').bind(id).run(); await dropImage(c, w.img); } return to('/me'); }));
form('/me/leave', mine((c, v, e) => page({ title: '탈퇴하기', back: '/me', body: `<h1>정말 탈퇴하시겠어요?</h1><p>소개와 그림, 받은 문의가 모두 지워지고 되돌릴 수 없습니다. 판매 기록만 법에 따라 남습니다.</p>${err(e)}<form method="post">${field('pass', '비밀번호', v, { type: 'password', attr: 'autocomplete="current-password"' })}${go('탈퇴하기', true)}</form>` })), mine(async (c, f) => {
  const a = c.artist; await limit(c, `in|${a.phone}`, 10, 1800);
  if (!(await passOk(c.env, String(f.get('pass') ?? '').slice(0, 60), a.pass))) throw new Bad('비밀번호가 맞지 않습니다.');
  const works = await worksOf(c, a.id);
  await c.db.batch(['DELETE FROM asks WHERE artist_id = ?', 'DELETE FROM works WHERE artist_id = ?', 'DELETE FROM sessions WHERE who = ?', 'DELETE FROM artists WHERE id = ?'].map((q) => c.db.prepare(q).bind(a.id)));
  for (const k of [a.photo, ...works.map((w) => w.img)]) await dropImage(c, k);
  return to('/', `dnhg=; Path=${cfg.prefix || '/'}; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
}));

// ───────── 관리자
const boss = (fn) => (c, ...p) => (c.who === 'admin' ? fn(c, ...p) : to('/admin/login'));
form('/admin/login', (c, v, e) => page({ title: '관리자', me: 'admin', body: `<h1>관리자</h1>${err(e)}<form method="post">${field('pass', '비밀번호', v, { type: 'password', attr: 'autocomplete="current-password"' })}${go('들어가기')}</form>` }), async (c, f) => {
  await limit(c, `admin|${c.ip}`, 8, 1800);
  if (!c.env.ADMIN_PASSWORD || !same(await sha(String(f.get('pass') ?? '')), await sha(c.env.ADMIN_PASSWORD))) throw new Bad('비밀번호가 맞지 않습니다.');
  return to('/admin', await login(c, 'admin'));
});
on('GET', '/admin', boss(async (c) => {
  const q = (s, ...b) => c.db.prepare(s).bind(...b).all().then((r) => r.results);
  const [wait, asks, artists, deals] = await Promise.all([q("SELECT * FROM artists WHERE state = 'wait' ORDER BY created"), q("SELECT q.*, a.name artist, a.phone aphone FROM asks q LEFT JOIN artists a ON a.id = q.artist_id WHERE q.done = 0 ORDER BY q.created DESC LIMIT 100"), q("SELECT a.*, (SELECT COUNT(*) FROM works WHERE artist_id = a.id) n FROM artists a WHERE state IN ('on', 'off') ORDER BY until"), q('SELECT COUNT(*) n, COALESCE(SUM(won), 0) s FROM deals')]);
  const free = artists.length < FREE, act = (id, k, t, main) => `<form method="post" action="/admin/artist/${id}/${k}">${main ? go(t) : `<button class="text">${t}</button>`}</form>`;
  return page({ title: '관리자', me: 'admin', wide: true, body: `<h1>오늘 할 일</h1><h2>새 작가 ${wait.length}명</h2>${wait.map((a) => `<div class="ask"><p><b>${esc(a.name)}</b> · ${PLAN[a.plan][0]} · <span class="tel">${phoneText(a.phone)}</span></p><a class="text" href="/admin/artist/${a.id}">페이지 살펴보기</a>${act(a.id, free ? 'free' : 'year', free ? '열어주기 (6개월 무료)' : `입금 확인, 열어주기 (${a.plan}만 원)`, 1)}</div>`).join('') || '<p class="sub">기다리는 작가가 없습니다.</p>'}
<h2>연락할 곳 ${asks.length}건</h2>${asks.map((k) => `<div class="ask"><p><b>${k.kind === 'shop' ? '가게 신청' : '구매 문의'}</b> · ${k.created.slice(5, 16).replace('T', ' ')}<br>${esc(k.what)}${k.name ? ` · ${esc(k.name)}` : ''}</p>${k.kind === 'shop' ? `<a class="go" href="tel:${k.phone}">${phoneText(k.phone)} 전화하기</a>` : `<p>${esc(k.artist)} 작가에게 전달됨</p><a class="go" href="sms:${k.aphone}?&body=${encodeURIComponent(`[${SITE}] ${k.what} 구매 문의가 왔습니다. 확인하기: ${c.base}/me`)}">작가에게 문자로 알리기</a>`}<form method="post" action="/admin/ask/${k.id}"><button class="text">끝냈어요</button></form></div>`).join('') || '<p class="sub">새 연락이 없습니다.</p>'}
<h2>작가 ${artists.length}명</h2>${artists.map((a) => `<div class="ask"><p><b>${esc(a.name)}</b> · ${PLAN[a.plan][0]} · 그림 ${a.n}점 · <span class="tel">${phoneText(a.phone)}</span><br>${a.state === 'off' ? '닫힘' : a.until < today() ? `기간 끝남 (${a.until})` : `${a.until}까지`}</p>${act(a.id, 'year', `입금 확인, 1년 늘리기 (${a.plan}만 원)`)}${a.state === 'off' ? act(a.id, 'on', '다시 열기') : act(a.id, 'off', '페이지 닫기')}${act(a.id, 'pass', '비밀번호 새로 만들기')}</div>`).join('') || '<p class="sub">아직 없습니다.</p>'}
<h2>거래 기록 ${deals[0].n}건</h2><p>모두 ${won(deals[0].s)}</p><a class="pick" href="/admin/deals.csv"><span>엑셀 파일로 받기</span><span>↓</span></a><form method="post" action="/logout"><button class="text">로그아웃</button></form>` });
}));
on('GET', '/admin/artist/:id', boss(async (c, id) => { const a = await c.db.prepare('SELECT * FROM artists WHERE id = ?').bind(id).first(); return a ? page({ title: a.name, wide: true, back: '/admin', body: profile(a, await worksOf(c, id), (w) => `/img/${w.img}`) }) : missing(c); }));
on('POST', '/admin/artist/:id/:k', boss(async (c, id, k) => {
  const a = await c.db.prepare('SELECT * FROM artists WHERE id = ?').bind(id).first(); if (!a) return missing(c);
  const set = (state, until) => c.db.prepare('UPDATE artists SET state = ?, until = ? WHERE id = ?').bind(state, until, id).run();
  if (k === 'free') { if (a.state === 'wait') await set('on', addMonths(today(), 6)); }
  else if (k === 'year') await set('on', addMonths(a.until && a.until > today() ? a.until : today(), 12));
  else if (k === 'off') await set('off', a.until);
  else if (k === 'on') await set('on', a.until);
  else if (k === 'pass') {
    const p = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e8).padStart(8, '0');
    await c.db.batch([c.db.prepare('UPDATE artists SET pass = ? WHERE id = ?').bind(await passHash(c.env, p), id), c.db.prepare('DELETE FROM sessions WHERE who = ?').bind(id)]);
    return page({ title: '새 비밀번호', back: '/admin', body: `<h1>${esc(a.name)} 작가의<br>새 비밀번호</h1><p class="won">${p}</p><p>이 화면을 벗어나면 다시 볼 수 없습니다. 본인인지 전화로 확인한 뒤 알려주세요.</p>` });
  } else return missing(c);
  return to('/admin');
}));
on('POST', '/admin/ask/:id', boss(async (c, id) => { await c.db.prepare('UPDATE asks SET done = 1 WHERE id = ?').bind(id).run(); return to('/admin'); }));
on('GET', '/admin/deals.csv', boss(async (c) => {
  const { results } = await c.db.prepare('SELECT * FROM deals ORDER BY sold_on DESC').all();
  const cell = (v) => { const s = String(v); return `"${(/^[=+\-@\t]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"`; };
  const csv = [['거래일', '작품명', '크기', '작가', '판매자', '판매금액(원)', '작품사진'], ...results.map((d) => [d.sold_on, d.title, d.size, d.artist, d.seller, d.won * 10000, `${c.base}/img/${d.img}`])].map((r) => r.map(cell).join(',')).join('\r\n');
  return new Response('\ufeff' + csv, { headers: { 'content-type': 'text/csv;charset=utf-8', 'content-disposition': 'attachment; filename="deals.csv"', 'cache-control': 'no-store' } });
}));

// ───────── 그 밖
on('GET', '/terms', () => page({ title: '이용약관', back: '/', body: `<div class="col doc">${TERMS}</div>` }));
on('GET', '/privacy', () => page({ title: '개인정보처리방침', back: '/', body: `<div class="col doc">${PRIVACY}</div>` }));
on('GET', '/robots.txt', (c) => new Response(`User-agent: *\nDisallow: /me\nDisallow: /admin\nSitemap: ${c.base}/sitemap.xml\n`));
on('GET', '/sitemap.xml', async (c) => {
  const d = today(), [a, w] = await c.db.batch([c.db.prepare(`SELECT a.id FROM artists a WHERE ${OPEN} LIMIT 5000`).bind(d), c.db.prepare(`SELECT w.id FROM works w JOIN artists a ON a.id = w.artist_id WHERE ${OPEN} ORDER BY w.created DESC LIMIT 20000`).bind(d)]);
  const urls = ['/', '/art', '/shop', '/join', ...a.results.map((x) => `/artist/${x.id}`), ...w.results.map((x) => `/art/${x.id}`)];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${c.base}${u}</loc></url>`).join('')}</urlset>`, { headers: { 'content-type': 'application/xml' } });
});
const missing = () => page({ title: '없는 페이지', status: 404, body: done('찾으시는 페이지가 없습니다', '그림이 내려갔거나 주소가 바뀌었을 수 있습니다.', row('/art', '그림 보러 가기')) });

async function image(req, env, ctx, key) {
  const cache = globalThis.caches?.default, hit = await cache?.match(req.url); if (hit) return hit;
  const o = await env.IMAGES.get(key); if (!o) return new Response('없음', { status: 404 });
  const r = new Response(o.body, { headers: { 'content-type': o.httpMetadata?.contentType || 'image/jpeg', 'cache-control': 'public, max-age=2592000, s-maxage=2592000, immutable', 'x-content-type-options': 'nosniff' } });
  if (cache) ctx.waitUntil(cache.put(req.url, r.clone()));
  return r;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), base = env.BASE || url.origin, method = req.method === 'HEAD' ? 'GET' : req.method;
    // Next.js는 basePath를 떼고 넘겨주기도 하므로 마지막 마디까지 지운다
    if (cfg.prefix) url.pathname = url.pathname.replace(new RegExp(`^.*?/${cfg.prefix.split('/').pop()}(?=/|$)`), '') || '/';
    try {
      const m = /^\/img\/([\w]+\.(?:jpeg|png|webp))$/.exec(url.pathname);
      if (m && method === 'GET') return await image(req, env, ctx, m[1]);
      if (!env.PEPPER) return new Response('설정이 끝나지 않았습니다.', { status: 503 });
      if (method === 'POST' && !(env.ORIGINS || [url.origin]).includes(req.headers.get('origin'))) return new Response('잘못된 요청입니다.', { status: 403 });
      if (+req.headers.get('content-length') > 8e6) return new Response('사진이 너무 큽니다.', { status: 413 });
      const c = { req, env, db: env.DB, url, base, ip: env.IP || req.headers.get('cf-connecting-ip') || '0' };
      const t = /(?:^|; )dnhg=([0-9a-f]{48})/.exec(req.headers.get('cookie') || '')?.[1];
      if (t) {
        c.token = await sha(t);
        c.who = (await c.db.prepare('SELECT who FROM sessions WHERE token = ? AND until > ?').bind(c.token, now()).first())?.who;
        if (c.who && c.who !== 'admin') c.artist = await c.db.prepare('SELECT * FROM artists WHERE id = ?').bind(c.who).first();
      }
      const path = url.pathname.length > 1 ? url.pathname.replace(/\/$/, '') : '/';
      for (const [me, re, fn] of R) { const p = me === method && re.exec(path); if (p) return await fn(c, ...p.slice(1)); }
      return await missing();
    } catch (e) {
      if (e instanceof Bad) return page({ title: '확인해 주세요', status: 400, body: done('확인해 주세요', esc(e.message)) });
      console.error(e.stack || e);
      return page({ title: '잠시 문제가 생겼습니다', status: 500, body: done('잠시 문제가 생겼습니다', '조금 뒤에 다시 해주세요.') });
    }
  },
  async scheduled(_, env) {
    await env.DB.batch([env.DB.prepare('DELETE FROM asks WHERE created < ?').bind(kst(-365)), env.DB.prepare('DELETE FROM sessions WHERE until < ?').bind(now()), env.DB.prepare('DELETE FROM tries WHERE until < ?').bind(now())]);
  },
};
