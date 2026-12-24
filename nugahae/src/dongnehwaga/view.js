// 화면 틀과 공통 조각
export const SITE = '아트장', TAG = '우리지역 작가';
// prefix: 다른 사이트의 하위 주소에 붙일 때 (예: /nugahae/dongnehwaga). trial: 시험 운영(검색 제외, 승인 없이 바로 열림)
// 로고 글씨(Outfit Black, OFL). 글꼴 파일 없이 바로 그린다. 노란 점은 바탕이 밝아도 보이도록 크게
const MARK = 'M0.8 100 38.9 0H67.6L105.2 100H76L70.5 83.1H35.1L29.5 100ZM63.2 61.2 53.1 30.2 42.6 61.2ZM112.3 100V0H156.6Q167 0 174.8 3.8Q182.7 7.6 187.2 14.3Q191.7 21.1 191.7 30.1Q191.7 39 187.1 45.8Q182.6 52.5 174.4 56.3Q171.7 57.6 168.9 58.4L198.1 100H166.3L140.8 60.1H140.4V100ZM140.4 20.2V40.7H152.1Q157.8 40.7 160.9 37.9Q163.9 35.1 163.9 30.5Q163.9 25.8 160.9 23Q157.8 20.2 152.1 20.2ZM229 100V23.9H199.1V0H287.2V23.9H257.1V100ZM318.6 101.7Q308.3 101.7 301.1 98.2Q293.9 94.8 288.1 88.2L306.1 70.2Q308.7 73.6 312 75.3Q315.3 77 319.7 77Q323.2 77 326.1 75.5Q329 74 330.7 71Q332.5 68 332.5 63.2V0H360.7V62.1Q360.7 74.4 355.7 83.3Q350.6 92.1 341.2 96.9Q331.8 101.7 318.6 101.7ZM366.2 100 404.2 0H432.9L470.5 100H441.3L435.8 83.1H400.4L394.8 100ZM428.5 61.2 418.4 30.2 407.9 61.2ZM477.6 100V0H497.3L539.4 52.9V0H567.5V100H546.5L505.7 48.9V100ZM631.4 101.7Q619.7 101.7 609.8 97.8Q599.9 94 592.6 86.9Q585.2 79.9 581.1 70.5Q577 61.1 577 50Q577 38.8 581.3 29.4Q585.6 19.9 593.3 13Q600.9 6 611 2.2Q621.1 -1.7 632.7 -1.7Q646.6 -1.7 657.6 3.1Q668.6 7.9 675.5 16L656.5 35Q651.3 28.9 645.7 26Q640.1 23 632.2 23Q624.8 23 618.8 26.3Q612.7 29.6 609.1 35.7Q605.6 41.7 605.6 49.9Q605.6 58 608.9 64.1Q612.2 70.2 618.1 73.6Q624 77 631.8 77Q639.4 77 644.6 74Q649.8 71.1 652.6 65.6Q652.9 64.9 653.2 64.2L628 63.5V41H683.5V45.2Q683.5 63.2 677 75.8Q670.4 88.5 658.7 95.1Q647 101.7 631.4 101.7Z', MARK_W = 720;
const logo = (h) => `<svg class="mark" height="${h}" viewBox="0 0 ${MARK_W} 102" role="img" aria-label="아트장"><path d="${MARK}" fill="currentColor"/><circle cx="${MARK_W - 15}" cy="86" r="15" fill="#FEE500"/></svg>`;
export const cfg = { base: '', prefix: '', trial: false };
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const won = (n) => `${Number(n).toLocaleString('ko-KR')}만 원`;
// 연회비(만 원). 열쇠 10과 6은 가입 갈래의 이름일 뿐 금액이 아니다
export const FEE = { 10: 5, 6: 3 };
export const PLAN = { 10: ['전업작가', '작품은 몇 점이든 올립니다'], 6: ['생활예술인', '작품을 20점까지 올립니다'] };
// 작품 종류. 벽에 거는 작품은 호수로 고른다. 놓는 작품은 종류로 고르고 같은 것을 여러 점 팔 수 있다
export const KIND = { paint: '그림', photo: '사진', letter: '서예', pottery: '도자기', craft: '공예', statue: '조각' };
export const isWall = (k) => ['paint', 'photo', 'letter'].includes(k);
export const phoneText = (p) => p.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3');

// 호수별 긴 변과 짧은 변(cm, 인물형 F 기준)
export const HO = { 0: [18, 14], 1: [22.7, 15.8], 2: [25.8, 17.9], 3: [27.3, 22], 4: [33.4, 24.2], 5: [34.8, 27.3], 6: [40.9, 31.8], 8: [45.5, 37.9], 10: [53, 45.5], 12: [60.6, 50], 15: [65.1, 53], 20: [72.7, 60.6], 25: [80.3, 65.1], 30: [90.9, 72.7], 40: [100, 80.3], 50: [116.8, 91], 60: [130.3, 97], 80: [145.5, 112.1], 100: [162.2, 130.3], 120: [193.9, 130.3], 150: [227.3, 181.8], 200: [259.1, 193.9] };
// 긴 변이 가장 가까운 호수. 길이가 거의 같으면 짧은 변으로 가린다. (화면에서도 그대로 쓰므로 이 함수 하나로 끝나야 한다)
export const hoOf = (table, w, h) => {
  const a = Math.max(w, h), b = Math.min(w, h);
  let best = '0', gap = Infinity;
  for (const k of Object.keys(table)) { const d = Math.abs(Math.log(a / table[k][0])) + Math.abs(Math.log(b / table[k][1])) * 0.2; if (d < gap) { gap = d; best = k; } }
  return +best;
};
export const hoLabel = (ho) => (HO[ho] ? `${ho}호` : '그 밖의 크기');
export const hoSize = (ho) => (HO[ho] ? `${HO[ho][0]}×${HO[ho][1]}cm` : '');

const CSS = `
@font-face{font-family:KBig;font-weight:800;font-display:swap;src:url(/kakao-big-sans-korean-800-normal.woff2) format('woff2')}
@font-face{font-family:KSmall;font-weight:400;font-display:swap;src:url(/kakao-small-sans-korean-400-normal.woff2) format('woff2')}
@font-face{font-family:KSmall;font-weight:700;font-display:swap;src:url(/kakao-small-sans-korean-700-normal.woff2) format('woff2')}
:root{color-scheme:light;--y:#FEE500;--ink:#191919;--sub:#666;--line:#e8e8e8;--soft:#f6f6f6;--big:KBig,'Malgun Gothic',sans-serif}
*{box-sizing:border-box;min-width:0;-webkit-tap-highlight-color:transparent}
body{margin:0;min-height:100vh;min-height:100svh;display:flex;flex-direction:column;background:#fff;color:var(--ink);font:17px/1.55 KSmall,'Malgun Gothic',sans-serif;letter-spacing:-.022em;word-break:keep-all;-webkit-text-size-adjust:100%}
h1,h2{margin:0;font:800 27px/1.3 var(--big);letter-spacing:-.04em;overflow-wrap:anywhere}h2{font-size:21px}
p{margin:0}img{display:block;width:100%;object-fit:cover}a{color:inherit;text-decoration:none}
button,input,textarea{font:inherit;letter-spacing:inherit;color:inherit}
:focus-visible{outline:3px solid #1f5fbf;outline-offset:2px}
header,main,footer>div{width:100%;margin:0 auto;padding:0 22px}
header{max-width:1120px;display:flex;justify-content:space-between;align-items:center;min-height:56px;font-weight:700;font-size:15px}
header a{line-height:48px}header .back{display:flex;align-items:center;gap:6px;min-width:104px;height:50px;padding:0 20px 0 14px;border-radius:25px;background:var(--soft);font-size:17px}.back:active{background:var(--line)}.end{display:flex;align-items:center;justify-content:center;gap:6px;min-height:58px;border-radius:14px;background:var(--soft);font-weight:700;font-size:17px}
header:has(.back){min-height:76px}@media(min-height:690px) and (max-width:859px){header{padding-top:20px}}body{padding-top:env(safe-area-inset-top)}header span{color:var(--sub);font-weight:400}.mark{display:block;width:auto}.logo{display:flex;flex-direction:column;gap:8px;padding:6px 0}.logo small{font:400 13px/1 KSmall,sans-serif;letter-spacing:-.02em;color:#555}header a.login{display:flex;align-items:center;height:44px;padding:0 18px;border-radius:22px;background:var(--ink);color:#fff;font-size:15px;line-height:1}.home-link{padding:16px 0}
main{flex:1;max-width:520px;padding-block:10px 44px;display:flex;flex-direction:column;gap:20px}
main.wide{max-width:1120px}
/* 첫 화면: 작품은 남는 높이만큼 늘고 줄어, 어떤 휴대폰에서도 한 화면에 맞는다 */
.home{background:#fff}.home header{max-width:none;min-height:74px;padding-bottom:4px}@media(min-height:690px) and (max-width:859px){.home header{min-height:94px;padding-bottom:10px}}
.home main{max-width:none;padding:0;gap:0}
.wall{flex:1 1 0;min-height:110px;position:relative;background:#e9d9bd}.wall img{position:absolute;inset:0;width:100%;height:100%;object-position:50% 100%}
.sheet{position:relative;margin-top:-22px;padding:22px 22px 4px;background:#fff;border-radius:24px 24px 0 0}
.home h1{font-size:25px;line-height:1.3}
.menu{display:flex;flex-direction:column;margin-top:8px}
.menu a{display:flex;align-items:center;gap:14px;min-height:64px;border-top:1px solid var(--line)}.menu a:first-child{border:0}
.menu i{flex:none;width:44px;height:44px;border-radius:15px;background:var(--soft);display:grid;place-items:center}.menu a:nth-child(1) i{background:var(--y)}.menu a:nth-child(2) i{background:#b5d8f7}.menu a:nth-child(3) i{background:#ffc7b0}
.menu b{display:block;font-size:18px;line-height:1.3}.menu small{display:block;font-size:14px;line-height:1.35;color:var(--sub)}.menu .ar{margin-left:auto;flex:none;color:#8a8a8a}
.menu a:hover b{text-decoration:underline;text-underline-offset:4px}
.list{display:flex;flex-direction:column;gap:10px}
.pick{width:100%;display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:72px;padding:12px 20px;border:0;border-radius:18px;background:var(--soft);font-weight:700;font-size:18px;text-align:left;cursor:pointer}
.pick:hover{background:#FFF9C7}.pick>span:last-child{flex:none}
.pick small,.sub{font-weight:400;font-size:15px;color:var(--sub);display:block}
.go{width:100%;min-height:58px;padding:8px 16px;border:0;border-radius:16px;background:var(--y);font-weight:700;font-size:18px;display:flex;align-items:center;justify-content:center;text-align:center;cursor:pointer}
.go:hover{background:#f5dc00}.go.dark{background:var(--ink);color:#fff}.go[disabled]{opacity:.55;cursor:wait}
.text{border:0;background:none;padding:0;min-height:44px;line-height:44px;text-decoration:underline;text-underline-offset:4px;font-size:15px;color:var(--sub);cursor:pointer;align-self:flex-start}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:28px 16px}
.card{display:block;position:relative;overflow-wrap:anywhere;font-size:16px;line-height:1.4}.pic{display:grid;place-items:center;aspect-ratio:1;margin-bottom:11px;padding:9%;border-radius:14px;background:radial-gradient(80% 80% at 50% 30%,#fafaf8,#ececE8)}.pic img{width:auto;height:auto;max-width:100%;max-height:100%;object-fit:contain;box-shadow:0 1px 2px #0003,0 14px 18px -9px #0006}.pic{grid-template:minmax(0,1fr)/minmax(0,1fr)}.pic.full{padding:0;overflow:hidden}.pic.full img{width:100%;height:100%;object-fit:cover;box-shadow:none}.room.full{padding:0}.room.full .big{width:100%;max-height:none;border:0;outline:0;box-shadow:none}
.card strong,.card small{display:block}.card small{font-size:14px;color:var(--sub)}.tag.s{background:#fffffff0;color:var(--sub)}
.tag{position:absolute;left:8px;top:8px;background:var(--ink);color:#fff;font-weight:700;font-size:13px;border-radius:7px;padding:3px 9px}
.room{margin:-10px -22px 0;padding:30px 36px 44px;background:radial-gradient(80% 90% at 50% 20%,#fff 0,#f0efec 75%,#e9e7e3 100%);display:grid;place-items:center}
.big{width:auto;max-width:100%;max-height:60vh;max-height:60svh;object-fit:contain;border:7px solid #fffdf6;outline:1px solid #cfc8ba;box-shadow:0 2px 3px #0002,0 24px 30px -12px #0006}
.won{font:800 27px/1.2 var(--big);letter-spacing:-.035em}
.two{display:grid;gap:22px}.col{display:flex;flex-direction:column;gap:18px}
form{display:flex;flex-direction:column;gap:18px;margin:0}
.f{display:flex;flex-direction:column;gap:7px;font-weight:700;font-size:15px}
input[type=text],input[type=search],input[type=tel],input[type=password],input[type=date],textarea{width:100%;min-height:56px;padding:12px 16px;border:1px solid #8a8a8a;border-radius:14px;background:#fff;font-size:18px;font-weight:400;-webkit-appearance:none;appearance:none}
input:focus,textarea:focus{border-color:var(--ink);outline:2px solid var(--y);outline-offset:0}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.chk{display:flex;gap:12px;align-items:flex-start;min-height:44px;font-size:16px;cursor:pointer}.chk input{flex:none;width:24px;height:24px;margin:1px 0 0;accent-color:var(--ink)}.chk a{text-decoration:underline;text-underline-offset:3px}
.err{background:#FDECEA;color:#8c1d18;font-weight:700;border-radius:14px;padding:13px 16px}
.note{background:#FFFAD1;border-radius:14px;padding:14px 16px}
.mini{display:flex;gap:14px;align-items:center;padding:14px;border-radius:18px;background:var(--soft)}.mini img{width:56px;height:70px;border-radius:3px;flex:none;box-shadow:0 5px 9px -3px #0005}
.up{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:190px;border:1.5px dashed #8a8a8a;border-radius:18px;background:var(--soft);font-weight:700;font-size:18px;cursor:pointer;overflow:hidden;text-align:center}
.up small{display:block;font-weight:400;font-size:15px;color:var(--sub)}.up input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.up:focus-within{outline:3px solid #1f5fbf;outline-offset:2px}
.up img{max-height:320px;object-fit:contain}.up.has{border-style:solid;border-color:var(--line)}.up span{padding:10px}
.up.round{width:136px;height:136px;min-height:0;border-radius:48px;align-self:center;font-size:16px}.up.round img{position:absolute;inset:0;height:100%;max-height:none;object-fit:cover}.up.round.has span{display:none}
.who{display:flex;gap:16px;align-items:center}.who p{color:var(--sub);font-size:15px}.face{width:80px;height:80px;border-radius:30px;flex:none;background:var(--y);font:800 32px/80px var(--big);text-align:center}
.say{background:#BACEE0;border-radius:20px;padding:18px}.say p{display:inline-block;background:#fff;border-radius:4px 18px 18px;padding:12px 16px;white-space:pre-line;overflow-wrap:anywhere}
.tabs{display:grid;grid-template-columns:1fr 1fr;padding:4px;border-radius:16px;background:var(--soft);font-weight:700;text-align:center}.tabs a{line-height:46px;border-radius:13px;color:var(--sub)}.tabs [aria-current]{background:#fff;color:var(--ink);box-shadow:0 1px 5px #0002}
.chips{display:flex;gap:8px;overflow-x:auto;margin:0 -22px;padding:2px 22px 6px;scrollbar-width:none}.chips::-webkit-scrollbar{display:none}
.chip{flex:none;display:block;padding:9px 15px;border-radius:14px;background:var(--soft);font-weight:700;font-size:16px;line-height:1.3;white-space:nowrap}.chip small{display:block;font-weight:400;font-size:13px;color:var(--sub)}.chip[aria-current]{background:var(--ink);color:#fff}.chip[aria-current] small{color:#d6d6d6}
.sizes{display:flex;flex-direction:column;gap:10px}.size{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:76px;padding:10px 10px 10px 18px;border-radius:18px;background:var(--soft);color:var(--sub);font-size:14px}.size b{display:block;color:var(--ink);font-size:17px;line-height:1.35}.kinds{display:flex;flex-wrap:wrap;gap:8px}.kinds .chip,.kinds label{padding:11px 16px}.kinds label{position:relative;border-radius:14px;background:var(--soft);font-weight:700;font-size:16px;line-height:1.3;cursor:pointer}.kinds input{position:absolute;opacity:0}.kinds label:has(:checked){background:var(--ink);color:#fff}.kinds label:has(:focus-visible){outline:3px solid #2b6cff;outline-offset:2px}fieldset{border:0;margin:0;padding:0}legend{padding:0 0 9px;font-weight:700;font-size:15px}.many{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 10px 8px 18px;border-radius:18px;background:var(--soft);font-weight:700}.many small{display:block;font-weight:400;font-size:14px;color:var(--sub)}form:has(.wall:checked) .put,form:has(.set:checked) .hang{display:none}.buy{display:flex;flex-direction:column;gap:12px}
.step{flex:none;display:flex;align-items:center;border-radius:14px;background:#fff;color:var(--ink)}.step button{width:42px;height:50px;border:0;background:none;color:inherit;font-size:25px;line-height:1;cursor:pointer;touch-action:manipulation}.step input{width:34px;height:50px;min-height:0;padding:0;border:0;background:none;text-align:center;font-weight:700;font-size:19px}.size:has(input:not([value="0"])){background:var(--y);color:var(--ink)}
.choose{display:flex;flex-direction:column;gap:22px}.look{display:block;width:100%;padding:0;border:0;background:none;color:inherit;font:inherit;letter-spacing:inherit;text-align:left;cursor:pointer}.way{position:relative;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0 6px;min-height:46px;margin-top:8px;padding:6px 10px;border-radius:12px;background:var(--soft);font-size:15px;line-height:1.3;cursor:pointer}.way input{position:absolute;opacity:0}.way b{font-size:15px;margin-left:auto}.way:has(:checked){background:var(--y);font-weight:700}.way.w:has(:checked){background:#b5d8f7}.look{position:relative}.card:has(:checked) .look::after{content:'✓';position:absolute;top:8px;right:8px;width:30px;height:30px;border-radius:15px;background:var(--ink);color:#fff;font-weight:700;font-size:17px;line-height:30px;text-align:center}.way:has(:focus-visible){outline:3px solid #2b6cff;outline-offset:2px}.card:has(.b :checked) .pic{outline:4px solid var(--y)}.card:has(.w :checked) .pic{outline:4px solid #8ec3f2}.go small{display:block;font-weight:400;font-size:14px;line-height:1.3}.two-way{justify-content:space-between;padding:8px 22px}.go.sky{background:#b5d8f7}.sum{display:flex;justify-content:space-between;gap:12px;margin:0;padding:2px 4px}.mini .step{margin-left:auto}.mini:has(.step){flex-wrap:wrap}.minis h2{margin:0}.stick{position:sticky;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2;box-shadow:0 6px 20px #0003}.minis{display:flex;flex-direction:column;gap:10px}
.find{display:grid;grid-template-columns:1fr auto;gap:8px}.find .go{width:auto;min-height:56px;padding:0 22px}
.man{display:flex;align-items:center;gap:14px;padding:12px 0;border-top:1px solid var(--line)}.man:first-child{border:0}.man .face{width:60px;height:60px;border-radius:22px;font-size:24px;line-height:60px}.man b{display:block;font-size:18px}.man>span:last-child{margin-left:auto;color:var(--sub)}
.tel{white-space:nowrap}.ask{background:var(--soft);border-radius:18px;padding:18px;display:flex;flex-direction:column;gap:10px}
.doc h2{margin-top:14px;font-size:18px}.doc{gap:10px;font-size:16px}
.docked{--gap:max(12px,calc(env(safe-area-inset-bottom) - 6px));--dock:calc(66px + var(--gap));padding-bottom:calc(var(--dock) + 10px)}.docked .stick{bottom:calc(var(--dock) + 22px)}
.dock{position:fixed;z-index:5;left:50%;bottom:var(--gap);transform:translateX(-50%);display:flex;width:min(440px,calc(100% - 28px));height:66px;padding:0 8px;border-radius:33px;background:#191919;box-shadow:0 1px 0 #ffffff26 inset,0 14px 30px -8px #0000007a}
.dock>*{flex:1 1 0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:0;border:0;background:none;color:#c9c9c9;font-size:12px;line-height:1.1;font-weight:700;white-space:nowrap;cursor:pointer}.dock svg{width:24px;height:24px}.dock a:hover{color:#fff}.dock [aria-current]{color:var(--y)}
.dock .share{flex:none;width:78px;justify-content:flex-end;padding-bottom:10px;gap:5px;color:var(--y)}.dock i{display:grid;place-items:center;width:56px;height:56px;margin-top:-38px;border-radius:50%;background:linear-gradient(#fff04d,#fedc00);color:#191919;box-shadow:0 0 0 5px #fff,0 10px 18px -2px #00000059;transition:transform .15s}.dock i svg{width:27px;height:27px;stroke-width:2.3}.dock .share:active i{transform:scale(.93)}.dock :focus-visible{outline-color:#7fb2ff}
dialog{width:min(420px,calc(100% - 32px));padding:26px 22px;border:0;border-radius:24px;color:var(--ink)}dialog[open]{display:flex;flex-direction:column;gap:14px}dialog::backdrop{background:#0008}
.label{width:100%;height:auto;border-radius:10px;box-shadow:0 1px 3px #0003,0 12px 24px -12px #0005}
@media print{@page{margin:10mm}header,footer,.dock,.noprint,.end{display:none!important}.docked{padding:0}main{padding:0}.label{width:90mm;box-shadow:none;border:1px solid #ddd;border-radius:0}}
footer{font-size:13px;line-height:1.7;color:var(--sub);background:var(--soft)}.home footer{background:none}
footer>div{max-width:1120px;padding-block:8px 14px;display:flex;flex-wrap:wrap;gap:0 16px;align-items:flex-start}footer details[open]{flex-basis:100%}
.home footer>div{padding-block:0 2px}.home.docked footer>div{padding-bottom:7px}
footer summary,footer a{min-height:44px;line-height:44px;cursor:pointer}footer nav{display:flex;flex-wrap:wrap;gap:0 16px}
@media(max-height:610px){.home h1{font-size:22px}.sheet{padding-top:18px}.menu{margin-top:2px}.menu a{min-height:57px}.menu i{width:40px;height:40px}}
@media(max-width:350px){.home h1{font-size:22px}footer>div{gap:0 10px}}
@media(min-width:860px){
h1{font-size:38px}main{gap:24px}
.home main{flex-direction:row}.wall{flex:1.35 1 0}.wall img{object-position:50% 70%}
.home header{max-width:none;padding:0 40px;min-height:84px}
.sheet{flex:1 1 0;max-width:600px;margin:0;border-radius:0;padding:40px 64px;display:flex;flex-direction:column;justify-content:center}.home h1{font-size:38px}.menu{margin-top:26px}.menu a{min-height:92px;gap:20px}.menu i{width:56px;height:56px}.menu b{font-size:22px}.menu small{font-size:16px}
.room{margin:0;border-radius:20px;padding:56px;min-height:62vh}
.two{grid-template-columns:1.35fr 1fr;gap:56px;align-items:start}.wide .grid{grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:44px 28px}}
@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}`;

// 사진은 휴대폰에서 줄여서 올린다. 자바스크립트가 꺼져 있어도 양식은 그대로 보내진다.
const JS = `const MARK='${MARK}',MARK_W=${MARK_W},HO=${JSON.stringify(HO)},hoOf=${hoOf.toString()};
document.addEventListener('input',e=>{const f=e.target.form,o=f&&f.querySelector('[data-ho]');if(!o||!/^[wh]$/.test(e.target.name))return;const w=parseFloat(f.w.value),h=parseFloat(f.h.value);o.textContent=w>=3&&h>=3?w+' × '+h+'cm = '+hoOf(HO,w,h)+'호':'가로와 세로를 적으면 몇 호인지 알려드립니다'});
document.addEventListener('change',async e=>{const i=e.target;if(i.type!=='file'||!i.files[0])return;const box=i.closest('.up'),form=i.form,btn=form.querySelector('.go');btn.disabled=true;
let f=i.files[0];try{const b=await createImageBitmap(f),max=+i.dataset.max||1600,k=Math.min(1,max/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);
const o=await new Promise(r=>c.toBlob(r,'image/jpeg',.84));f=new File([o],'photo.jpg',{type:'image/jpeg'});const d=new DataTransfer();d.items.add(f);i.files=d.files;
let m=box.querySelector('img');if(!m){m=new Image();box.prepend(m)}m.alt='고른 사진';m.src=URL.createObjectURL(f);box.classList.add('has');box.querySelector('span').textContent='다른 사진 고르기'}
catch{i.value='';box.querySelector('span').textContent='열 수 없는 사진입니다. 다른 사진을 골라주세요'}btn.disabled=false});
document.addEventListener('input',e=>{const i=e.target;if(i.type==='tel'){const d=i.value.replace(/\\D/g,'').slice(0,11);i.value=d.length>7?d.slice(0,3)+'-'+d.slice(3,-4)+'-'+d.slice(-4):d}if(i.dataset.num!==undefined)i.value=i.value.replace(/\\D/g,'')});
const total=()=>{const w=n=>n.toLocaleString()+'만 원',b=document.querySelector('.choose .stick');if(b){let n=0,s={b:0,w:0};for(const i of b.form.querySelectorAll('[name=w],[name=b]'))if(i.type==='hidden'||i.checked){n++;s[i.name]+=+i.dataset.won}b.disabled=!n;b.innerHTML=n?'<span>'+n+'점 신청하기<small>'+[s.b&&'구매 '+w(s.b),s.w&&'대여 월 '+w(s.w)].filter(Boolean).join(' · ')+'</small></span>':'살래요나 빌릴래요를 눌러주세요'}
document.querySelectorAll('.minis').forEach(m=>{const o=m.querySelector('[data-sum]');if(o){let n=0;m.querySelectorAll('.mini').forEach(x=>{const i=x.querySelector('.step input');n+=x.dataset.won*(i?i.value:1)});o.textContent=w(n)}})};
const count=(i,n)=>{i.value=n=Math.max(+i.dataset.min||0,Math.min(+i.dataset.max||9,Math.floor(+n)||0));i.setAttribute('value',n)};
document.addEventListener('click',e=>{const b=e.target.closest('[data-by]');if(b){const i=b.parentNode.querySelector('input');count(i,+i.value+ +b.dataset.by);total()}});
document.addEventListener('change',e=>{const t=e.target;if(t.closest('.way')){if(t.checked)t.closest('.card').querySelectorAll('.way input').forEach(i=>{if(i!==t)i.checked=false});total()}if(t.closest('.step')){count(t,t.value);total()}});
const fresh=()=>{document.querySelectorAll('.step input').forEach(i=>count(i,i.value));document.querySelectorAll('form').forEach(f=>delete f.dataset.sent);total()};document.addEventListener('DOMContentLoaded',fresh);addEventListener('pageshow',fresh);
document.addEventListener('submit',e=>{if(e.target.method!=='post')return;const b=e.target.querySelector('.go');if(e.target.dataset.sent)return e.preventDefault();e.target.dataset.sent=1;if(b)b.setAttribute('aria-busy','true')});
// 공유: 휴대폰의 공유 창을 열고, 그 기능이 없는 곳(일부 앱 안 화면)에서는 주소 복사 창을 연다
document.addEventListener('click',async e=>{const s=e.target.closest('[data-share]'),d=document.getElementById('send');
if(s){const u=s.dataset.share,v={title:s.dataset.title,text:s.dataset.text,url:u};if(navigator.share){try{await navigator.share(v);return}catch(x){if(x.name==='AbortError')return}}d.dataset.url=u;d.querySelector('[data-copy]').textContent='주소 복사하기';d.querySelector('[data-sms]').href='sms:?&body='+encodeURIComponent(v.title+'\\n'+u);d.showModal();return}
const c=e.target.closest('[data-copy]');if(c){let ok=true;try{await navigator.clipboard.writeText(d.dataset.url)}catch{const t=document.createElement('textarea');t.value=d.dataset.url;d.append(t);t.select();ok=document.execCommand('copy');t.remove()}c.textContent=ok?'복사했습니다':d.dataset.url;return}
if(e.target===d||e.target.closest('[data-close]'))return d.close();
if(e.target.closest('[data-print]'))return print();
if(e.target.closest('[data-save]')){const b=await new Promise(r=>document.querySelector('.label').toBlob(r,'image/png')),f=new File([b],'label.png',{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]});return}catch(x){if(x.name==='AbortError')return}}const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='label.png';a.click()}});
document.addEventListener('DOMContentLoaded',async()=>{const p=location.pathname;document.querySelectorAll('.dock a').forEach(a=>{const h=a.getAttribute('href');if(p===h||p.startsWith(h+(h.endsWith('/art')?'/':''))&&!(h.endsWith('/art')&&p.includes('/artist')))a.setAttribute('aria-current','page')});
// 작품 이름표(명함 크기 90 x 55mm)
const c=document.querySelector('.label');if(!c)return;const L=JSON.parse(c.dataset.label),x=c.getContext('2d'),W=1080,H=660;c.width=W;c.height=H;await Promise.all(['800 60px KBig','700 40px KSmall','400 30px KSmall'].map(f=>document.fonts.load(f,L.t+L.a)));
x.fillStyle='#fff';x.fillRect(0,0,W,H);x.fillStyle='#FEE500';x.fillRect(0,0,W,22);x.fillStyle='#191919';x.textBaseline='alphabetic';
const lines=(t,w)=>{const o=[''];for(const h of t){if(x.measureText(o[o.length-1]+h).width>w&&o[o.length-1])o.push('');o[o.length-1]+=h}return o};
x.font='800 66px KBig';let y=130,T=lines(L.t,560);if(T.length>2){T=T.slice(0,2);T[1]=T[1].slice(0,-1)+'…'}for(const t of T){x.fillText(t.trim(),56,y);y+=80}
x.font='700 42px KSmall';y+=2;x.fillText(L.a,56,y);x.font='400 30px KSmall';x.fillStyle='#555';for(const s of L.s){y+=48;x.fillText(s,56,y,560)}
const q=L.q,n=q.length,m=Math.floor(372/n),ox=W-56-m*n,oy=72;x.fillStyle='#000';q.forEach((r,i)=>[...r].forEach((v,j)=>{if(v==='1')x.fillRect(ox+j*m,oy+i*m,m,m)}));
x.fillStyle='#191919';x.font='700 28px KSmall';x.textAlign='center';x.fillText('카메라로 비춰 보세요',ox+m*n/2,oy+m*n+50);x.textAlign='left';const k=.34,g=MARK_W*k;x.save();x.translate(56,H-86);x.scale(k,k);x.fill(new Path2D(MARK));x.fillStyle='#FEE500';x.beginPath();x.arc(MARK_W-15,86,15,0,7);x.fill();x.restore();x.font='400 28px KSmall';x.fillStyle='#555';x.fillText('작품을 보고 작가에게 바로 살 수 있습니다',56+g+18,H-52)});`;
const css = () => CSS.replace(/url\(\//g, `url(${cfg.prefix}/`);
const hash = async (t) => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))));
let csp;

export async function page({ title, body, back, step, wide, home, me, desc, img, url, index = false, status = 200, ld, share, nav = true }) {
  csp ||= `default-src 'none'; style-src 'sha256-${await hash(css())}'; script-src 'sha256-${await hash(JS)}'; img-src 'self' blob:; font-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`;
  const d = desc || '우리지역 작가가 직접 만든 작품을 수수료 없이 작가에게 바로 사는 곳입니다.';
  // 연락처나 비밀번호를 적는 화면에서는 아래 메뉴를 감춘다(자판과 겹치지 않게)
  const dock = nav && me !== 'admin' && !String(back).startsWith('/admin') && !/type="(tel|password|file|date)"|<textarea/.test(body);
  img ||= `${cfg.base}/share.jpg?3`;
  const left = back ? `<a class="back" href="${back}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>이전</a>` : `<a class="logo" href="/">${logo(27)}<small>${SITE} · ${TAG}</small></a>`;
  const right = step ? `<span>${step}</span>` : back ? `<a class="home-link" href="/">${logo(17)}</a>` : me === 'admin' ? '' : `<a class="login" href="/me">${me ? '내 페이지' : '작가 로그인'}</a>`;
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${esc(title ? `${title} | ${SITE}` : `${SITE} - ${TAG}에게 직접 사는 작품`)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#ffffff"><meta name="description" content="${esc(d)}">${index && !cfg.trial ? '' : '<meta name="robots" content="noindex">'}
<meta property="og:site_name" content="${SITE}"><meta property="og:title" content="${esc(title || SITE)}"><meta property="og:description" content="${esc(d)}">${url ? `<meta property="og:url" content="${esc(url)}"><link rel="canonical" href="${esc(url)}">` : ''}${img ? `<meta property="og:image" content="${esc(img)}">` : ''}
<link rel="icon" href="/icon.svg?2"><style>${css()}</style>${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}</head>
<body class="${home ? 'home' : ''} ${dock ? 'docked' : ''}"><header>${left}${right}</header><main class="${wide ? 'wide' : ''}">${body}${wide && back ? `<a class="end" href="${back}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>이전</a>` : ''}</main>
<footer><div><details><summary>${cfg.trial ? '시험 운영 중 · ' : ''}사업자 정보</summary>디시전에스 · 대표 이덕희 · 사업자등록번호 666-45-01149<br>통신판매업신고 제2026-충북충주-0005호 · 충북 충주시 갱고개로 235-1, 3층<br>이 사이트는 통신판매중개자이며 작품 거래의 당사자가 아닙니다. 작품과 거래에 대한 책임은 판매한 작가에게 있습니다.</details><nav><a href="/terms">이용약관</a><a href="/privacy">개인정보처리방침</a></nav></div></footer>${dock ? `<nav class="dock" aria-label="아래 메뉴"><a href="/art">${ico('art')}작품</a><a href="/shop">${ico('shop')}가게</a>${shareBtn({ url: url || `${cfg.base}/`, title: title || `${SITE} - ${TAG}`, text: desc || '우리지역 작가의 그림, 도자기, 조각을 작가에게 바로 만나보세요.', ...share }, `<i>${ico('share')}</i>공유`, 'share')}<a href="/artists">${ico('people')}작가</a><a href="/me">${ico('me')}내 페이지</a></nav>` : ''}<dialog id="send" aria-label="공유하기"><h2>공유하기</h2><p>주소를 복사해 카카오톡 대화방에 붙여 넣으세요.</p><button class="go" data-copy>주소 복사하기</button><a class="pick" data-sms href="sms:"><span>문자로 보내기</span><span>→</span></a><button class="text" data-close>닫기</button></dialog><script>${JS}</script></body></html>`;
  return new Response(html.replace(/ (href|src|srcset|action|formaction)="\/(?!\/)/g, ` $1="${cfg.prefix}/`), { status, headers: { 'content-type': 'text/html;charset=utf-8', 'content-security-policy': csp, 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'cache-control': 'no-store' } });
}

const V = (v, k) => esc(v?.[k]);
export const err = (m) => (m ? `<p class="err" role="alert">${esc(m)}</p>` : '');
export const field = (name, label, v, o = {}) => `<label class="f">${label}<input name="${name}" type="${o.type || 'text'}" value="${o.type === 'password' ? '' : V(v, name)}" ${o.attr || ''} ${o.optional ? '' : 'required'}></label>`;
export const tel = (v, label = '전화번호') => field('phone', label, v, { type: 'tel', attr: 'inputmode="numeric" autocomplete="tel" placeholder="010-0000-0000" maxlength="13"' });
export const photo = (name, src, text, round, max) => `<label class="up ${round ? 'round' : ''} ${src ? 'has' : ''}">${src ? `<img src="/img/${src}" alt="지금 사진">` : ''}<span>${src ? '다른 사진 고르기' : text}</span><input type="file" name="${name}" accept="image/*" data-max="${max}"></label>`;
export const go = (t, dark) => `<button class="go ${dark ? 'dark' : ''}">${t}</button>`;
export const row = (href, a, b, c = '→') => `<a class="pick" href="${href}"><span>${a}${b ? `<small>${b}</small>` : ''}</span><span>${c}</span></a>`;
const ICON = {
  share: '<path d="M12 15V3.500M7.500 7.500L12 3l4.500 4.500"/><path d="M5 12v7.500h14V12"/>',
  people: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.3-4 3-6 6.500-6s6.200 2 6.500 6"/><path d="M15.500 4.800a3.500 3.500 0 0 1 0 6.400M18 14.600c2.200.8 3.400 2.700 3.500 5.400"/>',
  me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.4-4.500 3.500-7 8-7s7.600 2.500 8 7"/>',
  art: '<rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><path d="M3.5 16.5l5-5 4 4 2.500-2.500 5.500 5"/><circle cx="15.500" cy="8.500" r="1.500"/>',
  shop: '<path d="M4 10v10h16V10"/><path d="M3 10l1.700-6h14.600L21 10a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M10 20v-5h4v5"/>',
  brush: '<path d="M20.500 3.500c-4 1.500-8 5-10.500 9l2 2c4-2.500 7.500-6.500 8.500-11z"/><path d="M9.500 13.500c-2.500-.5-4 1.200-4 3.200 0 1.500-1 2.300-2.500 2.600 1.500 1.400 7.800 2 8.700-3"/>',
};
const ico = (k) => `<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
export const shareBtn = (s, label, cls = 'go') => `<button type="button" class="${cls}" data-share="${esc(s.url)}" data-title="${esc(s.title)}" data-text="${esc(s.text)}">${label}</button>`;
export const menu = (href, icon, a, b) => `<a href="${href}"><i aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[icon]}</svg></i><span><b>${a}</b><small>${b}</small></span><svg class="ar" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></a>`;
export const isSample = (id) => String(id).startsWith('sample');
const about = (w) => `${w.artist ? `${esc(w.artist)} · ` : ''}${!isWall(w.kind) ? `${KIND[w.kind]}${w.stock > 1 && w.state !== 'sold' ? ` ${w.stock}점` : ''}` : `${w.kind === 'paint' ? '' : `${KIND[w.kind]} `}${w.ho >= 0 ? `${w.ho}호` : esc(w.size)}`}`;
export const stepper = (name, value, label, min = 0, max = 9) => `<span class="step"><button type="button" data-by="-1" aria-label="${label} 한 점 빼기">−</button><input name="${name}" value="${value}" data-min="${min}" data-max="${max}" inputmode="numeric" maxlength="3" aria-label="${label} 몇 점"><button type="button" data-by="1" aria-label="${label} 한 점 더하기">+</button></span>`;
export const card = (w, href = `/art/${w.id}`, rent = false) => `<a class="card" href="${href}"><span class="pic ${isWall(w.kind) ? '' : 'full'}"><img src="/img/${w.img}" alt="${esc(w.title)}" loading="lazy"></span>${w.state === 'sold' ? '<span class="tag">판매됨</span>' : isSample(w.id) ? '<span class="tag s">견본</span>' : ''}<strong>${esc(w.title)}</strong><small>${about(w)}</small><b>${rent ? `월 ${won(w.rent)}` : won(w.won)}</b></a>`;
const way = (name, w, n, t, m, on) => `<label class="way ${name}"><input type="checkbox" name="${name}" value="${w.id}" data-won="${n}" ${on ? 'checked' : ''}><span>${t}</span><b>${m}${won(n)}</b></label>`;
export const pickCard = (w, on) => `<div class="card"><button class="look" formaction="/shop/${w.id}" aria-label="${esc(w.title)} 크게 보기"><span class="pic ${isWall(w.kind) ? '' : 'full'}"><img src="/img/${w.img}" alt="" loading="lazy"></span>${isSample(w.id) ? '<span class="tag s">견본</span>' : ''}<strong>${esc(w.title)}</strong><small>${about(w)}</small></button>${way('b', w, w.won, '살래요', '', on === 'b')}${w.rent ? way('w', w, w.rent, '빌릴래요', '월 ', on === 'w') : ''}</div>`;
export const face = (a) => (a.photo ? `<img class="face" src="/img/${a.photo}" alt="">` : `<span class="face" aria-hidden="true">${esc([...a.name][0])}</span>`);
export const profile = (a, works, link) => `<div class="who">${face(a)}<div><h1>${esc(a.name)}</h1><p>${PLAN[a.plan][0]}</p></div></div>${a.intro ? `<div class="say"><p>${esc(a.intro)}</p></div>` : ''}<div class="grid">${works.map((w) => card(w, link?.(w))).join('')}</div>`;
export const agree = `<label class="chk"><input type="checkbox" name="agree" value="1" required><span><a href="/privacy" target="_blank">개인정보 수집</a>에 동의합니다 (필수)</span></label>`;
export const done = (t, p, more = '') => `<h1>${t}</h1><p>${p}</p>${more}<a class="go dark" href="/">처음으로</a>`;
