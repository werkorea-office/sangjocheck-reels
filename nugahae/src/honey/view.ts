import { randomBytes } from "node:crypto";

// 이름과 주소는 도메인이 정해지면 여기만 바꾼다
export const NAME = "한 회사, 한 양봉장";
export const PREFIX = "/nugahae/honey";
const FONT = "/nugahae/dongnehwaga";

export class Raw { constructor(readonly s: string) {} toString() { return this.s; } }
const esc = (v: unknown): string => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(esc).join("") : v === null || v === undefined || v === false ? "" : String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const h = (t: TemplateStringsArray, ...v: unknown[]) => new Raw(t.reduce((a, s, i) => a + s + (i < v.length ? esc(v[i]) : ""), ""));
export const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;
export const lines = (s: string) => s.split("\n").map((x, i) => h`${i ? new Raw("<br>") : ""}${x}`);

const CSS = `
@font-face{font-family:KBig;font-weight:800;font-display:swap;src:url(${FONT}/kakao-big-sans-korean-800-normal.woff2) format("woff2")}
@font-face{font-family:KSmall;font-weight:400;font-display:swap;src:url(${FONT}/kakao-small-sans-korean-400-normal.woff2) format("woff2")}
@font-face{font-family:KSmall;font-weight:700;font-display:swap;src:url(${FONT}/kakao-small-sans-korean-700-normal.woff2) format("woff2")}
:root{color-scheme:light;--ink:#14261f;--sub:#56665f;--line:#dbe3e0;--sky:#dfeaee;--go:#17402f;--honey:#d9932b;--warn:#a3330f;--big:KBig,'Malgun Gothic',sans-serif}
*{box-sizing:border-box;min-width:0;-webkit-tap-highlight-color:transparent}
body{margin:0;min-height:100svh;display:flex;flex-direction:column;background:#fff;color:var(--ink);font:17px/1.6 KSmall,'Malgun Gothic',sans-serif;letter-spacing:-.022em;word-break:keep-all;overflow-wrap:anywhere;-webkit-text-size-adjust:100%}
h1,h2,h3,p,ul,ol,dl,dd,figure{margin:0;padding:0}h1{font:800 28px/1.3 var(--big);letter-spacing:-.045em;text-wrap:balance}h2{font:800 21px/1.35 var(--big);letter-spacing:-.04em}h3{font-size:17px}
a{color:inherit}img,svg{display:block;max-width:100%}ul,ol{list-style:none}button,input,textarea,select{font:inherit;letter-spacing:inherit;color:inherit}
:focus-visible{outline:3px solid #1f5fbf;outline-offset:2px}
header{display:flex;align-items:center;justify-content:space-between;height:56px;padding:0 20px;max-width:1040px;width:100%;margin:0 auto}
header a{text-decoration:none;min-height:44px;display:flex;align-items:center}header .logo{font:800 18px/1 var(--big);letter-spacing:-.045em}header .r{font-size:15px;color:var(--sub)}
main.home{padding-top:12px}main{flex:1;width:100%;max-width:640px;margin:0 auto;padding:12px 20px 56px;display:flex;flex-direction:column;gap:22px}main.wide{max-width:1040px}
.stack{display:flex;flex-direction:column;gap:12px}.sub{color:var(--sub)}.small{font-size:15px;line-height:1.55}.num{font-variant-numeric:tabular-nums}
.btn{display:flex;align-items:center;justify-content:center;width:100%;min-height:56px;padding:10px 18px;border:0;border-radius:10px;background:var(--go);color:#fff;font-weight:700;text-decoration:none;text-align:center;cursor:pointer}.btn.line{background:#fff;color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--go)}.btn.mini{width:auto;min-height:46px;font-size:15px;padding:8px 16px}.btn.red{background:#fff;color:var(--warn);box-shadow:inset 0 0 0 1.5px var(--warn)}
.row{display:flex;gap:10px;flex-wrap:wrap}.row>*{flex:1}
label,.lab{display:block;font-weight:700;font-size:16px}label small,.lab small{display:block;font-weight:400;color:var(--sub);font-size:14.5px;line-height:1.45}
input,textarea,select{display:block;width:100%;margin-top:7px;min-height:54px;padding:12px 14px;border:1.5px solid #9fb0a9;border-radius:9px;background:#fff;font-weight:400;font-size:17px}textarea{min-height:104px;resize:vertical}input[type=file]{padding:12px}
.pick{display:grid;gap:9px;margin-top:8px}.pick label{display:flex;gap:12px;align-items:center;min-height:58px;padding:10px 14px;border:1.5px solid #9fb0a9;border-radius:9px;cursor:pointer}.pick input,.tick input{width:22px;height:22px;min-height:0;margin:0;flex:none;accent-color:var(--go)}.pick label:has(:checked){border-color:var(--go);background:#edf4f1}
.tick{display:flex;gap:11px;align-items:flex-start;font-weight:400}.tick input{margin-top:2px}
.sum{background:var(--sky);border-radius:12px;padding:18px}.sum b.big{display:block;font:800 30px/1.25 var(--big);letter-spacing:-.04em}
.err{border-left:4px solid var(--warn);padding:10px 14px;background:#fbeee9;color:#7d260a}.ok{border-left:4px solid var(--go);padding:10px 14px;background:#edf4f1}
dl.kv{display:grid;grid-template-columns:fit-content(52%) 1fr;gap:9px 18px}dl.kv dt{color:var(--sub)}dl.kv dd{text-align:right;font-weight:700}
.hero{background:var(--sky);padding:22px 20px 10px;overflow:hidden}.hero>div{max-width:1000px;margin:0 auto;display:grid;gap:16px}
.shot{position:relative}.shot img{width:100%;height:auto;object-fit:cover}.shot figcaption{position:absolute;right:8px;bottom:7px;padding:2px 7px;border-radius:4px;background:rgba(20,38,31,.62);color:#fff;font-size:12px;line-height:1.5}
.hero.main{padding:8px 0 0;background:linear-gradient(#dfeaee,#d9e6ef 150px)}.hero.main>div{gap:8px}.hero.main .txt{padding:0 20px;gap:5px}.hero.main .shot img{height:268px;object-position:50% 100%;-webkit-mask:linear-gradient(transparent,#000 34px);mask:linear-gradient(transparent,#000 34px)}
.ph .shot,.ph .shot img{height:100%}.full{margin:-12px -20px 0}.s-gift{border-radius:12px;overflow:hidden}
.two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.two a{display:flex;flex-direction:column;justify-content:center;min-height:100px;padding:10px 14px;border-radius:12px;text-decoration:none;background:var(--go);color:#fff}.two a b{font:800 20px/1.35 var(--big);letter-spacing:-.04em}.two a span{font-size:14.5px;line-height:1.4;opacity:.92}.two a+a{background:#fff;color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--go)}
.steps li{display:grid;grid-template-columns:88px 1fr;gap:14px;padding:14px 0;border-top:1px solid var(--line)}.steps li>b{color:#8a5408}
.track li{position:relative;padding:0 0 18px 32px}.track li::before{content:'';position:absolute;left:4px;top:7px;width:13px;height:13px;border-radius:50%;background:#fff;box-shadow:inset 0 0 0 2px #9fb0a9}.track li::after{content:'';position:absolute;left:10px;top:24px;bottom:-3px;width:1.5px;background:var(--line)}.track li:last-child::after{display:none}.track .y::before{background:var(--honey);box-shadow:none}.track .n{font-weight:700}.track .n::before{box-shadow:inset 0 0 0 4px var(--honey)}.track li:not(.y):not(.n){color:var(--sub)}
.cards{display:grid;gap:20px}.card{display:block;text-decoration:none}.card .ph{aspect-ratio:4/3;border-radius:10px;overflow:hidden;background:var(--sky)}.ph img,.ph svg{width:100%;height:100%;object-fit:cover}.card b{display:block;margin-top:10px;font:800 19px/1.35 var(--big);letter-spacing:-.04em}
.tag{display:inline-block;font-size:14px;font-weight:700;color:var(--go)}.tag.w{color:#8a5408}.tag.r{color:var(--warn)}
.box{border:1px solid var(--line);border-radius:12px;padding:18px;display:flex;flex-direction:column;gap:12px}
.logs li{padding:14px 0;border-top:1px solid var(--line)}.logs img{border-radius:9px;margin-top:9px}
.paper{border:1.5px solid var(--ink);padding:32px 22px;display:flex;flex-direction:column;gap:20px;text-align:center}.paper dl{text-align:left}
footer{border-top:1px solid var(--line);color:var(--sub);font-size:14px;line-height:1.65}footer>div{max-width:1040px;margin:0 auto;padding:20px}footer a{display:inline-block;padding:8px 14px 8px 0}
.doc h2{margin-top:24px;margin-bottom:6px}
.hero.say{padding-bottom:22px}.why{display:grid;gap:0}.why li{padding:15px 0;border-top:1px solid var(--line)}.why b{display:block;font:800 18px/1.4 var(--big);letter-spacing:-.04em}.why span{color:#8a5408;font-weight:700;font-size:15px}.memo{border:1.5px dashed #7d9088;border-radius:10px;padding:18px;display:flex;flex-direction:column;gap:12px}.hero.say>div{max-width:600px;display:block}.hero.say+.shot img{max-height:340px;object-position:50% 30%}
@media (min-width:760px){.hero{padding:44px 20px 20px}.hero.say{padding:32px 20px}.hero>div{grid-template-columns:1fr 1fr;align-items:end}.hero .txt{padding-bottom:44px}h1{font-size:40px}.sm h1{font-size:30px}.two a{min-height:88px;padding:12px 20px}.hero.main{padding:0 20px;background:linear-gradient(#dfeaee,#d3e2ee)}.hero.main>div{align-items:center;gap:36px}.hero.main .txt{padding:0}.hero.main .shot img{height:430px;-webkit-mask:none;mask:none}.hero.say>div.wide{max-width:1000px;display:grid}.why{grid-template-columns:1fr 1fr;gap:0 32px}.hero.say .stack{text-align:left}.full{margin:0}.full img{border-radius:12px}.cards{grid-template-columns:repeat(3,1fr)}.half{display:grid;grid-template-columns:1fr 1fr;gap:44px}}
@media print{header,footer,.np{display:none}}
/* ---- 2026-12-29 디자인 다듬기: 사진을 크게, 짙은 초록과 꿀색 대비, 넉넉한 간격 ---- */
:root{--deep:#10291f;--gold:#f0b64a}
h2{font-size:24px;line-height:1.32}.btn,.two a,.card img,.pick label{transition:background .15s,transform .15s,box-shadow .15s}.btn{border-radius:12px;min-height:58px}.btn:active,.two a:active{transform:scale(.985)}
.btn.gold{background:var(--gold);color:var(--deep)}
.pick label,input,textarea,select{border-color:#b4c1bb;border-radius:11px}input:focus,textarea:focus{border-color:var(--go)}
main.wide{gap:26px}.home>section{margin-top:44px!important}.home h2{font-size:26px;line-height:1.3;text-wrap:balance}
.front header{position:absolute;left:0;right:0;z-index:2}.front header .r{color:var(--ink);font-weight:700}
.hero.main{position:relative;padding:0;background:#d8e4ec}.hero.main>div{display:block;max-width:none}.hero.main .txt{position:absolute;z-index:1;left:0;right:0;top:0;padding:62px 20px 0;gap:6px}.hero.main h1{font-size:25px;line-height:1.34}.hero.main .txt p{font-size:16px}
.hero.main .shot img{height:133.4vw;object-position:50% 100%;-webkit-mask:none;mask:none}
.season{display:grid}.season li{position:relative;display:grid;grid-template-columns:1fr;gap:2px;padding:0 0 26px 34px}.season li::before{content:'';position:absolute;left:0;top:3px;bottom:-3px;width:12px;background:var(--c)}.season li:first-child::before{border-radius:6px 6px 0 0}.season li:last-child::before{border-radius:0 0 6px 6px;bottom:0}.season li:last-child{padding-bottom:4px}.season b{font:800 20px/1.3 var(--big);letter-spacing:-.04em}
.card .ph{border-radius:14px}.card b{font-size:21px}.box{border-radius:16px;padding:20px}
.end{background:var(--deep);color:#fff;margin-top:20px}.end>div{max-width:1040px;margin:0 auto;padding:52px 20px 56px;display:grid;gap:26px}.end h2{font-size:30px;line-height:1.32}.end p{color:#c5d3cc}.end .shot{border-radius:14px;overflow:hidden}.end+footer{border-top:0}
.hero.say{background:var(--deep);color:#fff;padding:30px 20px 28px}.hero.say h1{font-size:34px;line-height:1.26}.hero.say b{color:var(--gold);font-weight:700}.hero.say .stack{gap:12px}.hero.say p:last-child{color:#c5d3cc}
.sm main{gap:30px;padding-top:26px}.sm main .full{margin-top:-26px}
.why li{padding:18px 0 18px 22px;border:0;position:relative}.why li::before{content:'';position:absolute;left:0;top:22px;bottom:20px;width:5px;border-radius:3px;background:var(--c)}.why b{font-size:20px;margin:2px 0 3px}
.memo{border:0;border-radius:4px;background:#fff;box-shadow:0 1px 2px rgba(16,41,31,.18),0 10px 30px -12px rgba(16,41,31,.32);padding:24px 20px}.memo>p:not(.small){padding:14px 0;border-top:2px solid var(--ink);border-bottom:1px solid var(--line)}
.lab,form>label{font-size:17px}.deal{border-radius:16px;overflow:hidden;background:var(--deep);color:#fff}.deal .s-gift{border-radius:0}.deal .s-gift img{aspect-ratio:4/3}.deal .sum{background:none;border-radius:0;padding:22px 20px 24px}.deal .sub,.deal .small{color:#c5d3cc}.deal .sum b.big{color:var(--gold);font-size:38px}
/* 큰 휴대폰보다 넓고 PC보다 좁은 화면: 글을 하늘색 바탕에 따로 둔다 */
@media (min-width:481px) and (max-width:759px){.hero.main .txt{position:static;padding-bottom:18px}.hero.main .shot img{height:380px;object-position:50% 88%}}
.plan{display:flex;flex-direction:column;gap:12px;padding:12px 0}.plan ol{display:grid;gap:12px;margin-top:6px}.plan li{border-radius:14px;padding:18px 18px 18px 26px;background:#f3f7f5;position:relative;overflow:hidden;display:flex;flex-direction:column}.plan li::before{content:'';position:absolute;left:0;top:0;bottom:0;width:9px;background:var(--c)}.plan .top{display:flex;justify-content:space-between;align-items:baseline;gap:10px}.plan .top b{font-size:17px}.plan i{font-style:normal;color:#8a5408}.plan strong{font:800 21px/1.3 var(--big);letter-spacing:-.04em}.plan .when{font-size:15px;color:var(--sub)}.plan em{font:800 20px/1.4 var(--big);letter-spacing:-.04em;margin-top:8px}.plan .bad{font-size:15.5px;border-top:1px solid var(--line);padding-top:14px;margin-top:4px}
@media (hover:hover){.btn:hover{background:#0f3022}.btn.line:hover,.btn.red:hover{background:#edf4f1}.btn.gold:hover{background:#f7c766}.two a:first-child:hover{background:#0f3022}.two a+a:hover{background:#edf4f1}.card:hover img{transform:scale(1.025)}.card img{transition:transform .35s}}
@media (min-width:760px){h2{font-size:28px}.home h2{font-size:32px}.home>section{margin-top:72px!important}
.hero.main>div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0;align-items:center}.hero.main .txt{position:static;padding:40px 48px 40px max(20px,calc(50vw - 500px));gap:16px}.hero.main h1{font-size:clamp(36px,4.1vw,56px);line-height:1.22}.hero.main .txt p{font-size:20px}.hero.main .shot img{height:min(76vh,640px)}
.season{grid-template-columns:repeat(4,1fr);gap:0}.season li,.season li:last-child{padding:34px 20px 0 0}.season li::before,.season li:first-child::before,.season li:last-child::before{left:0;right:0;top:0;bottom:auto;width:auto;height:12px;border-radius:0}.season li:first-child::before{border-radius:6px 0 0 6px}.season li:last-child::before{border-radius:0 6px 6px 0}
.end>div{grid-template-columns:1fr 1fr;align-items:center;gap:56px;padding:76px 20px}.end h2{font-size:42px}.end .btn{max-width:360px}
.hero.say{padding:64px 20px}.hero.say h1{font-size:52px}.hero.say>div{max-width:600px}.sm main .full{margin-top:0}.btn{max-width:100%}}
@media (min-width:760px){.front header .r{background:rgba(255,255,255,.9);padding:0 16px;border-radius:10px}.cards:has(>:nth-child(2):last-child){grid-template-columns:1fr 1fr;gap:24px}}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`;

// 꽃마다 다른 꿀 색
export const HUES: [string, string, string][] = [["아까시", "5월", "#f3dc94"], ["때죽", "5~6월", "#ecc25c"], ["야생화", "6월", "#d9932b"], ["밤", "6월", "#6b3512"]];
// 만든 사진. 실제 농가의 소개와 채밀 기록에는 절대 쓰지 않는다(농가가 찍은 사진만). farm-* 는 화면 견본에만 쓴다
const IMG = "/nugahae/images/honey";
export const shot = (file: string, alt: string, w: number, hh: number, note = "AI로 만든 연출 사진") => h`<figure class="shot s-${file}"><img src="${IMG}/${file}.webp" alt="${alt}" width="${w}" height="${hh}"><figcaption>${note}</figcaption></figure>`;
export const blank = new Raw(`<svg viewBox="0 0 400 300" aria-hidden="true" preserveAspectRatio="xMidYMid slice"><rect width="400" height="300" fill="#dfeaee"/><path d="M0 220q90-60 190-26t210-30v136H0z" fill="#9dbba6"/><path d="M0 250q120-44 220-10t180-14v74H0z" fill="#5f8a70"/>${[90, 150, 210, 270].map((x, i) => `<rect x="${x}" y="${222 - i * 3}" width="38" height="34" fill="${HUES[i][2]}"/><rect x="${x - 3}" y="${216 - i * 3}" width="44" height="7" fill="#fff"/>`).join("")}</svg>`);

const JS = `
for(const i of document.querySelectorAll('input[type=file]'))i.addEventListener('change',async()=>{const f=i.files[0];if(!f)return;const b=i.form.querySelector('button');b.disabled=true;try{const m=await createImageBitmap(f),k=Math.min(1,1600/Math.max(m.width,m.height)),c=document.createElement('canvas');c.width=Math.round(m.width*k);c.height=Math.round(m.height*k);c.getContext('2d').drawImage(m,0,0,c.width,c.height);const o=await new Promise(r=>c.toBlob(r,'image/jpeg',.84));const d=new DataTransfer();d.items.add(new File([o],'photo.jpg',{type:'image/jpeg'}));i.files=d.files}catch(e){i.value='';alert('이 사진은 열 수 없습니다. 다른 사진을 골라 주세요.')}b.disabled=false});
const q=document.querySelector('[data-calc]');if(q){const g=()=>{const s=q.querySelector('[name=set]:checked'),n=+q.count.value||0,t=document.getElementById('total');if(!s)return;t.textContent=n?(n*+s.dataset.won).toLocaleString('ko-KR')+'원':'세트 수를 적어 주세요';const sum=n*+s.dataset.won,ps=[...document.querySelectorAll('[data-pct]')];let left=sum;ps.forEach((e,i)=>{const v=i<ps.length-1?Math.round(sum*+e.dataset.pct/100):left;left-=v;e.textContent=n?v.toLocaleString('ko-KR')+'원':''});document.getElementById('kg').textContent=n?'국산 꿀 '+(Math.round(n*+s.dataset.g/100)/10).toLocaleString('ko-KR')+'kg':'';const a=q.querySelector('[name=due]:checked');document.getElementById('day').hidden=!a||a.value!=='day'};q.addEventListener('input',g);g()}
for(const f of document.querySelectorAll('form[data-ask]'))f.addEventListener('submit',e=>{if(!confirm(f.dataset.ask))e.preventDefault()});
document.querySelector('[data-print]')?.addEventListener('click',()=>print());
document.querySelector('[data-copy]')?.addEventListener('click',async e=>{try{await navigator.clipboard.writeText(e.target.dataset.text||location.href);e.target.textContent='복사했습니다'}catch{prompt('길게 눌러 복사해 주세요',e.target.dataset.text||location.href)}});
`;

export function page(o: { title: string; body: Raw; top?: Raw; end?: Raw; wide?: boolean; who?: "farm" | "admin" | ""; status?: number; home?: boolean }) {
  const nonce = randomBytes(16).toString("base64"), at = (p: string) => PREFIX + p;
  const right = o.who === "admin" ? h`<a class="r" href="${at("/admin")}">관리자</a>` : o.who === "farm" ? h`<a class="r" href="${at("/me")}">내 양봉장</a>` : h`<a class="r" href="${at("/login")}">농가 로그인</a>`;
  const html = h`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="${o.home ? "#dfeaee" : "#ffffff"}"><title>${o.home ? NAME : `${o.title} | ${NAME}`}</title><style>${new Raw(CSS)}</style></head><body class="${o.home ? "front" : "sm"}"><header><a class="logo" href="${at("") || "/"}">${NAME}</a>${right}</header>${o.top}<main class="${o.wide ? "wide" : ""}${o.home ? " home" : ""}">${o.body}</main>${o.end}<footer><div><a href="${at("/farms")}">양봉장 보기</a><a href="${at("/join")}">농가 입점</a><a href="${at("/terms")}">이용약관</a><a href="${at("/privacy")}"><b>개인정보처리방침</b></a><br>디시전에스 · 대표 이덕희 · 사업자등록번호 666-45-01149<br>통신판매업 제2026-충북충주-0005호 · 충북 충주시 갱고개로 235-1, 3층<br>시험 운영 중입니다.</div></footer><script nonce="${nonce}">${new Raw(JS)}</script></body></html>`;
  return new Response(html.s, { status: o.status ?? 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "same-origin", "content-security-policy": `default-src 'none'; img-src 'self' data: blob:; font-src 'self'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'` } });
}
