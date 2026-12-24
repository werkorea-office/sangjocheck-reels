// 화면 틀과 공통 조각
export const SITE = '동네화가';
// prefix: 다른 사이트의 하위 주소에 붙일 때 (예: /nugahae/dongnehwaga). trial: 시험 운영(검색 제외, 승인 없이 바로 열림)
export const cfg = { prefix: '', trial: false };
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const won = (n) => `${Number(n).toLocaleString('ko-KR')}만 원`;
export const PLAN = { 10: ['전업작가', '그림은 몇 점이든 올립니다'], 6: ['생활예술인', '그림을 20점까지 올립니다'] };
export const SHOP = { 3: ['작은 그림', '가로 45cm쯤'], 4: ['중간 그림', '가로 60cm쯤'], 5: ['큰 그림', '가로 73cm쯤'] };
export const phoneText = (p) => p.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3');

const CSS = `
@font-face{font-family:KBig;font-weight:800;font-display:swap;src:url(/kakao-big-sans-korean-800-normal.woff2) format('woff2')}
@font-face{font-family:KSmall;font-weight:400;font-display:swap;src:url(/kakao-small-sans-korean-400-normal.woff2) format('woff2')}
@font-face{font-family:KSmall;font-weight:700;font-display:swap;src:url(/kakao-small-sans-korean-700-normal.woff2) format('woff2')}
:root{color-scheme:light;--y:#FEE500;--ink:#191919;--sub:#595959}
*{box-sizing:border-box;min-width:0}
body{margin:0;min-height:100vh;display:flex;flex-direction:column;background:#fff;color:var(--ink);font:18px/1.55 KSmall,'Malgun Gothic',sans-serif;letter-spacing:-.02em;word-break:keep-all;-webkit-text-size-adjust:100%}
h1,h2{margin:0;font:800 32px/1.25 KBig,'Malgun Gothic',sans-serif;letter-spacing:-.035em;overflow-wrap:anywhere}h2{font-size:24px}
p{margin:0}img{display:block;width:100%;object-fit:cover}a{color:inherit;text-decoration:none}
button,input,textarea{font:inherit;letter-spacing:inherit;color:inherit}
:focus-visible{outline:3px solid #1f5fbf;outline-offset:2px}
header,main,footer>div{width:100%;margin:0 auto;padding:0 20px}
header{max-width:1120px;display:flex;justify-content:space-between;align-items:center;min-height:60px;font-weight:700}
header a{line-height:48px}.logo{font:800 24px/48px KBig,sans-serif}
main{flex:1;max-width:520px;padding-block:8px 40px;display:flex;flex-direction:column;gap:18px}
main.wide{max-width:1120px}
.home{background:var(--y)}.home main{max-width:1120px;gap:16px;padding-bottom:16px}
.frame{padding:9px;background:#fff;box-shadow:0 10px 22px rgba(90,74,0,.28)}.frame img{aspect-ratio:16/9}
.list{display:flex;flex-direction:column;gap:12px}
.pick{width:100%;display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:70px;padding:10px 20px;border:2px solid var(--ink);border-radius:18px;background:#fff;font-weight:700;font-size:20px;text-align:left;cursor:pointer}
.home .pick{border-color:#fff}.pick:hover{background:#FFF9C7}.pick>span:last-child{flex:none}
.pick small,.sub{font-weight:400;font-size:16px;color:var(--sub);display:block}
.go{width:100%;min-height:62px;padding:8px 16px;border:0;border-radius:16px;background:var(--y);font-weight:700;font-size:21px;display:flex;align-items:center;justify-content:center;text-align:center;cursor:pointer}
.go:hover{background:#f2da00}.go.dark{background:var(--ink);color:#fff}.go[disabled]{opacity:.55;cursor:wait}
.text{border:0;background:none;padding:0;min-height:44px;line-height:44px;text-decoration:underline;font-size:16px;cursor:pointer;align-self:flex-start}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:22px 14px}
.wide .grid{grid-template-columns:repeat(auto-fill,minmax(155px,1fr))}
.grid img{aspect-ratio:4/5;border-radius:8px;margin-bottom:8px;background:#eee}.grid b{display:block;font-size:19px;line-height:1.35}
.card{display:block;position:relative;overflow-wrap:anywhere}.tag{position:absolute;left:8px;top:8px;background:var(--ink);color:#fff;font-weight:700;font-size:14px;border-radius:8px;padding:2px 10px}
.big{max-height:74vh;object-fit:contain;background:#F4F4F4;border-radius:10px}
.won{font:800 30px/1.2 KBig,sans-serif}
.two{display:grid;gap:22px}.col{display:flex;flex-direction:column;gap:18px}
form{display:flex;flex-direction:column;gap:18px;margin:0}
.f{display:flex;flex-direction:column;gap:6px;font-weight:700}
input[type=text],input[type=tel],input[type=password],input[type=date],textarea{width:100%;min-height:60px;padding:12px 18px;border:2px solid var(--ink);border-radius:16px;background:#fff;font-size:20px;font-weight:400}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.chk{display:flex;gap:12px;align-items:flex-start;min-height:44px;font-size:17px;cursor:pointer}.chk input{flex:none;width:26px;height:26px;margin:1px 0 0;accent-color:var(--ink)}.chk a{text-decoration:underline}
.err{background:#FDE7E5;color:#8c1d18;font-weight:700;border-radius:14px;padding:12px 16px}
.note{background:#FFF9C7;border-radius:14px;padding:14px 16px}
.mini{display:flex;gap:14px;align-items:center;padding:12px;border-radius:16px;background:#F4F4F4}.mini img{width:60px;height:75px;border-radius:6px;flex:none}
.up{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:180px;border:2px dashed var(--ink);border-radius:18px;background:#FFF9C7;font-weight:700;font-size:21px;cursor:pointer;overflow:hidden;text-align:center}
.up small{font-weight:400;font-size:16px}.up input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.up:focus-within{outline:3px solid #1f5fbf;outline-offset:2px}
.up img{max-height:320px;object-fit:contain}.up.has{border-style:solid;background:#F4F4F4}.up span{padding:8px}
.up.round{width:160px;height:160px;min-height:0;border-radius:56px;align-self:center}.up.round img{position:absolute;inset:0;height:100%;max-height:none;object-fit:cover}.up.round.has span{display:none}
.who{display:flex;gap:16px;align-items:center}.face{width:88px;height:88px;border-radius:32px;flex:none;background:var(--y);font:800 36px/88px KBig,sans-serif;text-align:center}
.say{background:#BACEE0;border-radius:18px;padding:18px}.say p{display:inline-block;background:#fff;border-radius:4px 18px 18px;padding:12px 16px;white-space:pre-line;overflow-wrap:anywhere}
.tel{white-space:nowrap}.ask{border:2px solid var(--ink);border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:10px}
.doc h2{margin-top:14px}.doc{gap:10px}
footer{font-size:14px;line-height:1.7;color:var(--sub);background:#F4F4F4}.home footer{background:none;color:var(--ink)}
footer>div{max-width:1120px;padding-block:10px 16px;display:flex;flex-wrap:wrap;gap:0 18px;align-items:flex-start}footer details[open]{flex-basis:100%}footer summary,footer a{min-height:44px;line-height:44px;cursor:pointer}footer nav{display:flex;flex-wrap:wrap;gap:0 18px;text-decoration:underline}
@media(min-width:860px){
h1{font-size:42px}.home main{display:grid;grid-template-columns:1.15fr 1fr;gap:20px 56px;align-content:center}.home .frame{grid-row:1/4}.home .frame img{aspect-ratio:5/4}.home h1{align-self:end}
.two{grid-template-columns:1.2fr 1fr;gap:48px;align-items:start}.wide .grid{grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:34px 24px}}
@media(max-width:380px){.home h1{font-size:28px}.home .pick{min-height:58px}.home main{gap:12px;padding-block:0 6px}.home .list{gap:9px}.home .frame img{aspect-ratio:9/4}.home footer>div{padding-block:0 4px;gap:0 14px}}
@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}`;

// 사진은 휴대폰에서 줄여서 올린다. 자바스크립트가 꺼져 있어도 양식은 그대로 보내진다.
const JS = `
document.addEventListener('change',async e=>{const i=e.target;if(i.type!=='file'||!i.files[0])return;const box=i.closest('.up'),form=i.form,btn=form.querySelector('.go');btn.disabled=true;
let f=i.files[0];try{const b=await createImageBitmap(f),max=+i.dataset.max||1600,k=Math.min(1,max/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);
const o=await new Promise(r=>c.toBlob(r,'image/jpeg',.84));f=new File([o],'photo.jpg',{type:'image/jpeg'});const d=new DataTransfer();d.items.add(f);i.files=d.files;
let m=box.querySelector('img');if(!m){m=new Image();box.prepend(m)}m.alt='고른 사진';m.src=URL.createObjectURL(f);box.classList.add('has');box.querySelector('span').textContent='다른 사진 고르기'}
catch{i.value='';box.querySelector('span').textContent='열 수 없는 사진입니다. 다른 사진을 골라주세요'}btn.disabled=false});
document.addEventListener('input',e=>{const i=e.target;if(i.type==='tel'){const d=i.value.replace(/\\D/g,'').slice(0,11);i.value=d.length>7?d.slice(0,3)+'-'+d.slice(3,-4)+'-'+d.slice(-4):d}if(i.dataset.num!==undefined)i.value=i.value.replace(/\\D/g,'')});
document.addEventListener('submit',e=>{const b=e.target.querySelector('.go');if(e.target.dataset.sent)return e.preventDefault();e.target.dataset.sent=1;if(b)b.setAttribute('aria-busy','true')});
addEventListener('pageshow',()=>document.querySelectorAll('form').forEach(f=>delete f.dataset.sent));`;
const css = () => CSS.replace(/url\(\//g, `url(${cfg.prefix}/`);
const hash = async (t) => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))));
let csp;

export async function page({ title, body, back, step, wide, home, me, desc, img, url, index = false, status = 200, ld }) {
  csp ||= `default-src 'none'; style-src 'sha256-${await hash(css())}'; script-src 'sha256-${await hash(JS)}'; img-src 'self' blob:; font-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`;
  const d = desc || '우리 동네 작가가 직접 그린 그림을 수수료 없이 작가에게 바로 사는 곳입니다.';
  const left = back ? `<a href="${back}">← 이전</a>` : `<a class="logo" href="/">${SITE}</a>`;
  const right = step ? `<span>${step}</span>` : back ? `<a href="/">${SITE}</a>` : me === 'admin' ? '' : `<a href="/me">${me ? '내 페이지' : '작가 로그인'}</a>`;
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${esc(title ? `${title} | ${SITE}` : `${SITE} - 우리 동네 작가의 그림`)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#FEE500"><meta name="description" content="${esc(d)}">${index && !cfg.trial ? '' : '<meta name="robots" content="noindex">'}
<meta property="og:site_name" content="${SITE}"><meta property="og:title" content="${esc(title || SITE)}"><meta property="og:description" content="${esc(d)}">${url ? `<meta property="og:url" content="${esc(url)}"><link rel="canonical" href="${esc(url)}">` : ''}${img ? `<meta property="og:image" content="${esc(img)}">` : ''}
<link rel="icon" href="/icon.svg"><style>${css()}</style>${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}</head>
<body class="${home ? 'home' : ''}"><header>${left}${right}</header><main class="${wide ? 'wide' : ''}">${body}</main>
<footer><div><details><summary>${cfg.trial ? '시험 운영 중 · ' : ''}사업자 정보</summary>디시전에스 · 대표 이덕희 · 사업자등록번호 666-45-01149<br>통신판매업신고 제2026-충북충주-0005호 · 충북 충주시 갱고개로 235-1, 3층<br>${SITE}는 통신판매중개자이며 그림 거래의 당사자가 아닙니다. 그림과 거래에 대한 책임은 판매한 작가에게 있습니다.</details><nav><a href="/terms">이용약관</a><a href="/privacy">개인정보처리방침</a></nav></div></footer><script>${JS}</script></body></html>`;
  return new Response(html.replace(/ (href|src|action)="\/(?!\/)/g, ` $1="${cfg.prefix}/`), { status, headers: { 'content-type': 'text/html;charset=utf-8', 'content-security-policy': csp, 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'cache-control': 'no-store' } });
}

const V = (v, k) => esc(v?.[k]);
export const err = (m) => (m ? `<p class="err" role="alert">${esc(m)}</p>` : '');
export const field = (name, label, v, o = {}) => `<label class="f">${label}<input name="${name}" type="${o.type || 'text'}" value="${o.type === 'password' ? '' : V(v, name)}" ${o.attr || ''} ${o.optional ? '' : 'required'}></label>`;
export const tel = (v, label = '전화번호') => field('phone', label, v, { type: 'tel', attr: 'inputmode="numeric" autocomplete="tel" placeholder="010-0000-0000" maxlength="13"' });
export const photo = (name, src, text, round, max) => `<label class="up ${round ? 'round' : ''} ${src ? 'has' : ''}">${src ? `<img src="/img/${src}" alt="지금 사진">` : ''}<span>${src ? '다른 사진 고르기' : text}</span><input type="file" name="${name}" accept="image/*" data-max="${max}"></label>`;
export const go = (t, dark) => `<button class="go ${dark ? 'dark' : ''}">${t}</button>`;
export const row = (href, a, b, c = '→') => `<a class="pick" href="${href}"><span>${a}${b ? `<small>${b}</small>` : ''}</span><span>${c}</span></a>`;
export const card = (w, href = `/art/${w.id}`) => `<a class="card" href="${href}"><img src="/img/${w.img}" alt="${esc(w.title)}" loading="lazy">${w.state === 'sold' ? '<span class="tag">판매됨</span>' : ''}${esc(w.title)}<b>${won(w.won)}</b></a>`;
export const face = (a) => (a.photo ? `<img class="face" src="/img/${a.photo}" alt="">` : `<span class="face" aria-hidden="true">${esc([...a.name][0])}</span>`);
export const profile = (a, works, link) => `<div class="who">${face(a)}<div><h1>${esc(a.name)}</h1><p>${PLAN[a.plan][0]}</p></div></div>${a.intro ? `<div class="say"><p>${esc(a.intro)}</p></div>` : ''}<div class="grid">${works.map((w) => card(w, link?.(w))).join('')}</div>`;
export const agree = `<label class="chk"><input type="checkbox" name="agree" value="1" required><span><a href="/privacy" target="_blank">개인정보 수집</a>에 동의합니다 (필수)</span></label>`;
export const done = (t, p, more = '') => `<h1>${t}</h1><p>${p}</p>${more}<a class="go dark" href="/">처음으로</a>`;
