// 화면 틀과 공통 조각
export const SITE = '한점', TAG = '우리지역 작가';
// prefix: 다른 사이트의 하위 주소에 붙일 때 (예: /nugahae/dongnehwaga). trial: 시험 운영(검색 제외, 승인 없이 바로 열림)
// 로고 글씨(Outfit Black, OFL). 글꼴 파일 없이 바로 그린다. 노란 점은 바탕이 밝아도 보이도록 크게
const MARK = 'M0 100V0H28.1V37.4H60.4V0H88.5V100H60.4V60.7H28.1V100ZM99.5 100 137.5 0H166.2L203.8 100H174.6L169.1 83.1H133.8L128.1 100ZM161.8 61.2 151.7 30.2 141.2 61.2ZM214.8 100V0H234.5L276.6 52.9V0H304.7V100H283.7L242.9 48.9V100ZM346.2 101.7Q335.9 101.7 328.7 98.2Q321.5 94.8 315.7 88.2L333.7 70.2Q336.4 73.6 339.7 75.3Q343 77 347.3 77Q350.8 77 353.7 75.5Q356.6 74 358.4 71Q360.1 68 360.1 63.2V0H388.3V62.1Q388.3 74.4 383.3 83.3Q378.2 92.1 368.8 96.9Q359.4 101.7 346.2 101.7ZM443.2 101.7Q430 101.7 420.1 96.3Q410.3 90.9 404.8 81.3Q399.3 71.8 399.3 59.4V0H427.4V61.9Q427.4 66.7 429.5 70.1Q431.6 73.5 435.2 75.2Q438.8 77 443.2 77Q447.7 77 451.1 75.2Q454.5 73.5 456.5 70.2Q458.5 66.9 458.5 62.1V0H486.7V59.6Q486.7 71.9 481.3 81.4Q475.9 90.9 466.1 96.3Q456.4 101.7 443.2 101.7ZM497.7 100V0H518.1L550.8 48L583.5 0H603.9V100H576.1V53.1L559.8 76.4H541.8L525.5 52.8V100Z', MARK_W = 645.9;
const logo = (h) => `<svg class="mark" height="${h}" viewBox="0 0 ${MARK_W} 102" role="img" aria-label="한점"><path d="${MARK}" fill="currentColor"/><circle cx="${MARK_W - 15}" cy="86" r="15" fill="#FEE500"/></svg>`;
export const cfg = { base: '', prefix: '', trial: false };
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const won = (n) => `${Number(n).toLocaleString('ko-KR')}만 원`;
// 지역. stage: open = 열림, soon = 가입을 받고 승인된 작가가 CITY_MIN명이 되면 저절로 열림, 없음 = 아직 계획만.
// 새 지역을 시작할 때는 stage: 'soon' 하나만 적으면 된다. near는 가까운 순서로, 구매자에게 우리 지역 다음에 보여줄 차례다
export const CITY_MIN = 5;
export const CITIES = {
  chungju: { n: '충주', full: '충주시', stage: 'open', near: ['wonju', 'cheongju', 'seoul', 'jeonju', 'busan', 'jeju'] },
  wonju: { n: '원주', full: '원주시', near: ['chungju', 'seoul', 'cheongju', 'jeonju', 'busan', 'jeju'] },
  cheongju: { n: '청주', full: '청주시', near: ['chungju', 'wonju', 'jeonju', 'seoul', 'busan', 'jeju'] },
  jeonju: { n: '전주', full: '전주시', near: ['cheongju', 'chungju', 'seoul', 'wonju', 'busan', 'jeju'] },
  seoul: { n: '서울', full: '서울시', near: ['wonju', 'chungju', 'cheongju', 'jeonju', 'busan', 'jeju'] },
  busan: { n: '부산', full: '부산시', near: ['jeonju', 'cheongju', 'chungju', 'seoul', 'wonju', 'jeju'] },
  jeju: { n: '제주', full: '제주시', near: ['busan', 'jeonju', 'seoul', 'cheongju', 'chungju', 'wonju'] },
};
export const stageOf = (k) => cfg.stage?.[k] ?? CITIES[k].stage ?? '';
export const cityOf = (a) => (CITIES[a.city] || CITIES.chungju).n;
// 작가가 활동하는 곳은 동네까지만 보여준다. 자세한 주소는 대표만 본다
export const townOf = (a) => `${cityOf(a)}${a.town ? ` ${esc(a.town)}` : ''}`;
export const whereOf = (w) => w.place || (w.town && !w.home ? `${cityOf(w)} ${w.town} 작업실` : '작가와 만나서 정하기');
export const okOf = (a) => `<span class="ok"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.500l4.700 4.700L19 7.500"/></svg>${cityOf(a)} 작가 확인</span>`;
// 작품 종류. 벽에 거는 작품은 호수로 고른다. 놓는 작품은 종류로 고르고 같은 것을 여러 점 팔 수 있다
export const KIND = { paint: '그림', photo: '사진', letter: '서예', pottery: '도자기', craft: '공예', statue: '조각' };
// 정식 작가: 한 분야라도 이만큼 올리면(팔린 작품 포함) 된다. 만드는 데 걸리는 시간이 달라 분야마다 다르다
export const MIN = { paint: 5, photo: 10, letter: 5, pottery: 5, craft: 5, statue: 3 };
export const grade = (works) => {
  const l = Object.keys(MIN).map((k) => { const n = works.filter((w) => w.kind === k).length; return { k, n, left: Math.max(0, MIN[k] - n), rate: Math.min(1, n / MIN[k]) }; }).sort((a, b) => b.rate - a.rate);
  return { full: l[0].rate >= 1, ...l[0] };
};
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
:root{color-scheme:light;--y:#FEE500;--ink:#171716;--sub:#686862;--line:#e5e4df;--edge:#cbcac3;--soft:#f7f6f2;--big:KBig,'Malgun Gothic',sans-serif}
*{box-sizing:border-box;min-width:0;-webkit-tap-highlight-color:transparent}
body{margin:0;min-height:100vh;min-height:100svh;display:flex;flex-direction:column;background:#fff;color:var(--ink);font:17px/1.55 KSmall,'Malgun Gothic',sans-serif;letter-spacing:-.022em;word-break:keep-all;-webkit-text-size-adjust:100%}
h1,h2{margin:0;font:800 28px/1.27 var(--big);letter-spacing:-.045em;overflow-wrap:anywhere}
/* 작은 제목은 옆으로 가는 선을 그어 묶음을 나눈다 */
h1{text-wrap:balance}h2{display:flex;align-items:center;gap:14px;font-size:19px;margin-top:6px}h2::after{content:'';flex:1;min-width:20px;height:1px;background:var(--line)}
p{margin:0}img{display:block;width:100%;object-fit:cover}a{color:inherit;text-decoration:none}
button,input,textarea{font:inherit;letter-spacing:inherit;color:inherit}
:focus-visible{outline:3px solid #1f5fbf;outline-offset:2px}
header,main,footer>div{width:100%;margin:0 auto;padding:0 22px}
header{max-width:1120px;display:flex;justify-content:space-between;align-items:center;min-height:56px;font-weight:700;font-size:15px}
header a{line-height:48px}header .back{display:flex;align-items:center;gap:6px;min-width:102px;height:48px;padding:0 20px 0 13px;border:1px solid var(--edge);border-radius:24px;background:#fff;font-size:16px}.back svg{width:20px}.back:active,.end:active,.pick:active{background:var(--soft)}.end{display:flex;align-items:center;justify-content:center;gap:6px;min-height:54px;border:1px solid var(--line);border-radius:14px;color:var(--sub);font-weight:700;font-size:16px}
header:has(.back){min-height:76px}@media(min-height:690px) and (max-width:859px){header{padding-top:20px}}body{padding-top:env(safe-area-inset-top)}/* 지금 몇 번째인지 막대로 보여준다 */
.steps{display:flex;align-items:center;gap:5px;font-weight:700;font-size:13px;color:var(--sub);font-variant-numeric:tabular-nums}.steps i{width:22px;height:4px;border-radius:2px;background:var(--line)}.steps i.on{background:var(--ink)}.steps b{margin-left:6px}.steps:has(i:nth-of-type(5)) i{width:15px}.logo+.steps i{display:none}.mark{display:block;width:auto}.logo{display:flex;flex-direction:column;gap:8px;padding:6px 0}.logo small{font:400 13px/1 KSmall,sans-serif;letter-spacing:-.02em;color:#555}header a.login{display:flex;align-items:center;height:44px;padding:0 18px;border-radius:22px;background:var(--ink);color:#fff;font-size:15px;line-height:1}.home-link{padding:16px 0}
main{flex:1;max-width:520px;padding-block:14px 44px;display:flex;flex-direction:column;gap:22px}
main.wide{max-width:1120px}
/* 첫 화면: 작품은 남는 높이만큼 늘고 줄어, 어떤 휴대폰에서도 한 화면에 맞는다 */
.home{background:#fff}.home header{max-width:none;min-height:74px;padding-bottom:4px}@media(min-height:690px) and (max-width:859px){.home header{min-height:94px;padding-bottom:10px}}
.home main{max-width:none;padding:0;gap:0}
.wall{flex:1 1 0;min-height:110px;position:relative;background:#e9d9bd}.wall img{position:absolute;inset:0;width:100%;height:100%;object-position:50% 100%}
.sheet{position:relative;margin-top:-22px;padding:22px 22px 4px;background:#fff;border-radius:24px 24px 0 0}
.home h1{font-size:25px;line-height:1.3}
.menu{display:flex;flex-direction:column;margin-top:8px}
.menu a{display:flex;align-items:center;gap:14px;min-height:64px;border-top:1px solid var(--line)}.menu a:first-child{border:0}
.menu i{flex:none;width:44px;height:44px;border-radius:15px;background:var(--soft);display:grid;place-items:center}.menu a:nth-child(1) i{background:var(--y)}.menu a:nth-child(2) i{background:#c5e6bd}.menu a:nth-child(3) i{background:#b5d8f7}.menu a:nth-child(4) i{background:#ffc7b0}
.menu b{display:block;font-size:18px;line-height:1.3}.menu small{display:block;font-size:14px;line-height:1.35;color:var(--sub)}.menu .ar{margin-left:auto;flex:none;color:#8a8a8a}
.menu a:hover b{text-decoration:underline;text-underline-offset:4px}
.sub{font-size:15px;line-height:1.5;color:var(--sub);display:block}
/* 이동 줄: 하나면 테두리 상자, 여럿이면 한 상자 안에서 선으로 나눈다 */
.pick{width:100%;display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:68px;padding:12px 16px 12px 18px;border:1px solid var(--line);border-radius:14px;background:#fff;font-weight:700;font-size:17px;line-height:1.35;text-align:left;cursor:pointer}.pick:hover{border-color:var(--edge)}.pick>span:last-child{flex:none;color:var(--ink)}.pick .ar{display:block;color:#a3a29b}.pick small{display:block;margin-top:3px;font-weight:400;font-size:14px;color:var(--sub)}
.list{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:16px;overflow:hidden}.list .pick{border:0;border-radius:0}.list .pick+.pick{border-top:1px solid var(--line)}
.go{width:100%;min-height:58px;padding:8px 18px;border:1px solid #0000;border-radius:14px;background:var(--y);box-shadow:inset 0 -2px 0 #0000000d;font-weight:700;font-size:18px;line-height:1.3;letter-spacing:-.03em;display:flex;align-items:center;justify-content:center;text-align:center;cursor:pointer;transition:transform .12s}
.go:hover{background:#f9df00}.go:active{transform:scale(.985)}.go.dark{background:var(--ink);color:#fff}.go.line{background:#fff;border-color:var(--ink);box-shadow:none}.go[disabled]{background:#ecebe6;color:#85847d;box-shadow:none;cursor:default}.go small{display:block;margin-top:1px;font-weight:400;font-size:14px}
.text{border:0;background:none;padding:0;min-height:44px;line-height:44px;text-decoration:underline;text-decoration-color:var(--edge);text-underline-offset:5px;font-size:15px;color:var(--sub);cursor:pointer;align-self:flex-start}
/* 작품: 벽에 걸린 모습, 아래에는 도록의 설명 */
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:30px 15px}
.card{display:block;position:relative;overflow-wrap:anywhere;font-size:16px;line-height:1.4}.pic{display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr);place-items:center;aspect-ratio:1;margin-bottom:12px;padding:11%;border-radius:6px;background:linear-gradient(#f8f7f4,#f0efea 78%,#e8e6e0)}.pic img{width:auto;height:auto;max-width:100%;max-height:100%;object-fit:contain;box-shadow:0 0 0 1px #0000000f,0 1px 2px #0003,0 12px 16px -8px #00000059}.pic.full{padding:0;overflow:hidden}.pic.full img{width:100%;height:100%;object-fit:cover;box-shadow:none}
.card strong{display:block;font-size:16px;line-height:1.35}.card small{display:block;margin-top:2px;font-size:13.5px;line-height:1.4;color:var(--sub)}
.cost{display:block;margin-top:7px;font-weight:700;font-size:14px;line-height:1.2;white-space:nowrap}.cost em{margin-right:1px;font:800 19px/1.2 var(--big);letter-spacing:-.03em}
.tag{position:absolute;left:9px;top:9px;padding:4px 8px;border-radius:4px;background:var(--ink);color:#fff;font-weight:700;font-size:12px;line-height:1.2}.tag.s{background:#fff;color:var(--sub);box-shadow:0 0 0 1px #00000014}
.room{margin:-14px -22px 0;padding:36px 38px 50px;background:linear-gradient(#faf9f7,#f1efea 80%,#e6e3dc);display:grid;place-items:center}.big{width:auto;max-width:100%;max-height:60vh;max-height:60svh;object-fit:contain;border:9px solid #fffefa;outline:1px solid #cdc7ba;box-shadow:0 2px 3px #0002,0 26px 32px -14px #00000073}.room.full{padding:0}.room.full .big{width:100%;max-height:none;border:0;outline:0;box-shadow:none}
/* 작품 옆 이름표처럼: 이름, 값, 그 아래 표 */
.won{font:800 30px/1.15 var(--big);letter-spacing:-.04em;font-variant-numeric:tabular-nums}.won .cost{margin:0;font-family:KSmall,sans-serif;font-size:18px;letter-spacing:-.02em}.won em{margin:0 2px 0 0;font-size:33px}
.spec{display:grid;grid-template-columns:auto 1fr;margin:0;border-top:1px solid var(--ink);font-size:15px;line-height:1.45}.spec dt,.spec dd{margin:0;padding:12px 0;border-bottom:1px solid var(--line)}.spec dt{padding-right:26px;color:var(--sub)}.spec dd{text-align:right;font-weight:700}
.two{display:grid;gap:24px}.col{display:flex;flex-direction:column;gap:18px}.col>div>p{margin-top:6px;color:var(--sub);font-size:15px}
/* 적는 칸 */
form{display:flex;flex-direction:column;gap:22px;margin:0}
.f,legend{font-weight:700;font-size:15px;line-height:1.4}.f{display:flex;flex-direction:column;gap:9px}fieldset{border:0;margin:0;padding:0}legend{padding:0 0 10px}
input[type=text],input[type=search],input[type=tel],input[type=password],input[type=date],textarea{width:100%;min-height:56px;padding:12px 16px;border:1px solid #96958e;border-radius:12px;background:#fff;font-size:18px;font-weight:400;font-variant-numeric:tabular-nums;-webkit-appearance:none;appearance:none;transition:border-color .12s,box-shadow .12s}textarea{line-height:1.55;resize:vertical}
::placeholder{color:#85847d;opacity:1}input:focus,textarea:focus{outline:0;border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink),0 0 0 4px #fee50073}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.chk{display:flex;gap:12px;align-items:flex-start;min-height:44px;font-size:16px;line-height:1.5;cursor:pointer}.chk input{position:relative;flex:none;width:24px;height:24px;margin:0;border:1px solid #85847d;border-radius:7px;background:#fff;-webkit-appearance:none;appearance:none;cursor:pointer}.chk input:checked{background:var(--ink);border-color:var(--ink)}.chk input:checked::before{content:'';position:absolute;left:7px;top:2px;width:7px;height:13px;border:solid var(--y);border-width:0 2.500px 2.500px 0;transform:rotate(42deg)}.chk a{text-decoration:underline;text-underline-offset:3px}form>.chk+.chk{margin-top:-14px}
.err,.note{border-radius:12px;padding:13px 16px;font-size:15px;line-height:1.55}.err{border:1px solid #f0c4bf;background:#fdf1ef;color:#8c1d18;font-weight:700}.note{border:1px solid #f1e6a2;background:#fffcea}
.up{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-height:196px;border:1px dashed #96958e;border-radius:14px;background:var(--soft);font-weight:700;font-size:17px;line-height:1.4;cursor:pointer;overflow:hidden;text-align:center}.up small{display:block;margin-top:2px;font-weight:400;font-size:14px;color:var(--sub)}.up input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.up:focus-within{outline:3px solid #1f5fbf;outline-offset:2px}.up:hover{border-color:var(--ink)}
.up img{max-height:320px;object-fit:contain;padding:22px 22px 0}.up.has{gap:0;border-style:solid;border-color:var(--line)}.up.has svg{display:none}.up.has span{padding:14px}
.up.round{width:132px;height:132px;min-height:0;border-radius:50%;align-self:center;gap:4px;font-size:14px}.up.round img{position:absolute;inset:0;height:100%;max-height:none;padding:0;object-fit:cover}.up.round.has span{display:none}
/* 작가 */
.who{display:flex;gap:18px;align-items:center}.who h1{font-size:27px}.who p{margin-top:3px;color:var(--sub);font-size:15px}.face{width:78px;height:78px;border-radius:50%;flex:none;background:var(--soft);box-shadow:inset 0 0 0 1px var(--line);font:800 27px/78px var(--big);text-align:center;object-fit:cover}img.face{box-shadow:0 0 0 1px var(--line)}
.say{padding:20px 0;border-top:1px solid var(--ink);border-bottom:1px solid var(--line);font-size:17px;line-height:1.7;white-space:pre-line;overflow-wrap:anywhere}
.man{display:flex;align-items:center;gap:15px;padding:15px 0;border-top:1px solid var(--line)}.man:last-child{border-bottom:1px solid var(--line)}.man .face{width:56px;height:56px;font-size:20px;line-height:56px}.man b{display:block;font-size:17px;line-height:1.35}.man .sub{font-size:14px}.man>span:last-child{margin-left:auto;flex:none;font-size:14px;color:var(--sub)}
/* 이용 순서: 때가 흐르는 대로 이어지는 한 줄 */
.goods{display:flex;flex-wrap:wrap;gap:7px;margin:13px 0 0;padding:0;list-style:none}.goods li{padding:5px 11px;border-radius:14px;background:#e8f0fe;color:#1558d6;font-weight:700;font-size:14px;line-height:1.35}
.flow{margin:0;padding:0;list-style:none}.flow li{position:relative;display:flex;gap:16px;padding-bottom:24px}.flow li:last-child{padding-bottom:0}.flow li:not(:last-child)::before{content:'';position:absolute;left:25px;top:52px;bottom:0;width:2px;background:var(--ink)}
.flow i{flex:none;display:grid;place-items:center;width:52px;height:52px;border-radius:50%;background:var(--ink);color:var(--y)}.flow li:first-child i{background:var(--y);color:var(--ink)}.flow li>div{padding-top:1px}.flow small{display:block;font-weight:700;font-size:14px;line-height:1.4;color:#1558d6}.flow b{display:block;font:800 19px/1.35 var(--big);letter-spacing:-.04em}.flow p{margin-top:3px;font-size:15.5px;line-height:1.5;color:#55554f}
.flow .key i{background:var(--y);color:var(--ink)}.flow .key>div{flex:1;margin-top:-6px;padding:14px 15px 15px;border:1px solid var(--ink);border-radius:16px;background:#fffcea}.flow .key .go{min-height:50px;margin-top:12px;font-size:16.500px}
.kinds.three{display:grid;grid-template-columns:1fr 1.2fr 1.6fr}.kinds.three .chip{padding:0 4px;text-align:center;letter-spacing:-.04em}
.bidder{display:flex;align-items:center;gap:13px}.bidder .face{width:52px;height:52px;font-size:19px;line-height:52px}.bidder b,.bidder small{display:block}.bidder small{font-size:14px;color:var(--sub)}.pics{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}.pics img{aspect-ratio:1;border-radius:8px}.offer{display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding-top:12px;border-top:1px solid var(--line)}.offer b{font:800 23px/1.2 var(--big);letter-spacing:-.04em}.offer span{font-weight:700;font-size:15px}.talk{overflow-wrap:anywhere;white-space:pre-line}
.why{padding:22px 20px 20px;border-radius:18px;background:var(--ink);color:#fff;font-size:15px;line-height:1.55}.why>b{display:block;margin-bottom:17px;font:800 22px/1.38 var(--big);letter-spacing:-.045em}.why em{font-style:normal;color:var(--y)}.why>div{display:grid;grid-template-columns:1fr 22px 1fr;align-items:center;gap:8px;margin-top:8px;font-weight:700;font-size:14.500px;line-height:1.35;text-align:center}.why span{display:grid;place-items:center;min-height:54px;padding:8px;border-radius:12px;background:#ffffff1f}.why .in span:last-child{background:var(--y);color:var(--ink)}.why i{width:10px;height:10px;margin:auto;border:solid var(--y);border-width:2.500px 2.500px 0 0;transform:rotate(45deg)}.why p{margin-top:15px;color:#d8d6cf}.why p+p{padding-top:14px;border-top:1px solid #ffffff2e}.why p em{font-weight:700}
.reach em{font-style:normal;color:#1558d6}.safe.reach .big-line{padding:7px 0 14px;border:0;font-size:16px!important;color:var(--ink)}.safe.reach .go{margin:0 0 15px}.reach p a{text-decoration:underline;text-underline-offset:3px}
/* 고르기 */
.tabs{display:grid;grid-template-columns:1fr 1fr;border-bottom:1px solid var(--line);font-weight:700;font-size:16px;text-align:center}.tabs a{line-height:48px;color:#77766f}.tabs [aria-current]{color:var(--ink);box-shadow:0 1px 0 var(--ink),inset 0 -2px 0 var(--ink)}
.chips{display:flex;gap:8px;overflow-x:auto;margin:-6px -22px 0;padding:2px 22px 4px;scrollbar-width:none}.chips::-webkit-scrollbar{display:none}
.kinds{display:flex;flex-wrap:wrap;gap:8px}.chip,.kinds label{flex:none;display:block;padding:0 17px;border:1px solid var(--edge);border-radius:22px;background:#fff;font-weight:700;font-size:15px;line-height:42px;white-space:nowrap;cursor:pointer}.chips .chip{padding:8px 15px;border-radius:12px;line-height:1.3}.chip small{display:block;font-weight:400;font-size:12.5px;color:var(--sub);font-variant-numeric:tabular-nums}.chip[aria-current],.kinds label:has(:checked){background:var(--ink);border-color:var(--ink);color:#fff}.chip[aria-current] small{color:#cfcec8}
.kinds label{position:relative}.kinds input,.way input{position:absolute;opacity:0}.kinds label:has(:focus-visible),.way:has(:focus-visible){outline:3px solid #2b6cff;outline-offset:2px}
.sizes{border-top:1px solid var(--ink)}.size{display:flex;align-items:center;gap:10px;min-height:74px;padding:10px 0;border-bottom:1px solid var(--line);color:var(--sub);font-size:13.5px;line-height:1.45}.size b{display:block;color:var(--ink);font-size:15.5px;letter-spacing:-.035em;font-variant-numeric:tabular-nums}.size .shape{flex:none;width:34px;height:34px;color:#a3a29b}.shape>*{fill:var(--fill,none)}.size .step{margin-left:auto}.size:has(input:not([value="0"])) .shape{color:var(--ink);--fill:var(--y)}.size:has(input:not([value="0"])) .step{border-color:var(--ink);background:var(--y)}
.many{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);font-weight:700;font-size:16px;line-height:1.4}.many small{display:block;font-weight:400;font-size:14px;color:var(--sub)}form:has(.wall:checked) .put,form:has(.set:checked) .hang{display:none}.buy{gap:16px}
.step{flex:none;display:flex;align-items:center;border:1px solid var(--edge);border-radius:23px;background:#fff;color:var(--ink)}.step button{width:39px;height:44px;padding:0;border:0;background:none;color:inherit;font-size:21px;line-height:1;cursor:pointer;touch-action:manipulation}.step input[type=text],.step input{width:28px;height:44px;min-height:0;padding:0;border:0;background:none;text-align:center;font-weight:700;font-size:17px;box-shadow:none!important}
.choose{gap:24px}.look{position:relative;display:block;width:100%;padding:0;border:0;background:none;color:inherit;font:inherit;letter-spacing:inherit;text-align:left;cursor:pointer}
.way{position:relative;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0 6px;min-height:46px;margin-top:8px;padding:5px 11px;border:1px solid var(--edge);border-radius:10px;font-size:14px;line-height:1.3;cursor:pointer}.look+.way{margin-top:12px}.way b{margin-left:auto;font-size:14.5px;letter-spacing:-.035em}.way:has(:checked){background:var(--y);border-color:var(--ink);font-weight:700}.way.w:has(:checked){background:var(--ink);color:#fff}
.card:has(:checked) .pic{box-shadow:0 0 0 2px var(--ink)}.card:has(:checked) .look::after{content:'';position:absolute;top:9px;right:9px;width:28px;height:28px;border-radius:50%;background:var(--ink)}.card:has(:checked) .look::before{content:'';position:absolute;z-index:1;top:14px;right:19px;width:8px;height:14px;border:solid var(--y);border-width:0 2.500px 2.500px 0;transform:rotate(42deg)}
.two-way{justify-content:space-between;padding:8px 20px}.two-way+.two-way{margin-top:-8px}.stick{position:sticky;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2;box-shadow:0 0 0 1px #0000000f,0 12px 26px -6px #00000059}
/* 고른 작품: 영수증처럼 */
.mini{display:flex;gap:15px;align-items:center;padding:14px;border:1px solid var(--line);border-radius:14px;font-size:15px;line-height:1.5;color:var(--sub)}.mini b{color:var(--ink);font-size:16.5px}.mini img{width:58px;height:58px;border-radius:4px;flex:none;background:var(--soft);box-shadow:0 0 0 1px #0000000f}.mini .step{margin-left:auto}
.minis{display:flex;flex-direction:column}.minis h2{margin:0 0 8px}.minis .mini{padding:13px 0;border-width:0 0 1px;border-radius:0}.minis .mini:has(.step){flex-wrap:nowrap}.sum{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:15px 0 0;font-size:15px}.sum b{font:800 21px/1.2 var(--big);letter-spacing:-.03em}
.find{display:grid;grid-template-columns:1fr auto;gap:8px}.find .go{width:auto;min-height:56px;padding:0 22px;background:var(--ink);color:#fff;font-size:16px}
.tel{white-space:nowrap}.ask{border:1px solid var(--ink);border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:12px}.ask .text{min-height:32px;line-height:32px}
.tick{display:grid;place-items:center;width:64px;height:64px;margin:18px 0 2px;border-radius:50%;background:var(--y)}
.safe{padding:18px;border:1px solid var(--ink);border-radius:16px;font-size:15px;line-height:1.55}.safe>b{font:800 18px/1.3 var(--big);letter-spacing:-.04em}.safe ol{display:grid;gap:9px;margin:13px 0 14px;padding:0;list-style:none;counter-reset:n}.safe li{display:flex;align-items:center;gap:11px;counter-increment:n;font-weight:700}.safe li::before{content:counter(n);flex:none;width:24px;height:24px;border-radius:50%;background:var(--y);font-size:13px;line-height:24px;text-align:center}.safe p{margin:0!important;padding-top:13px;border-top:1px solid var(--line);font-size:14.5px!important;color:var(--sub)}
/* 강조는 두 색만: 조심할 것은 빨강, 좋은 점은 파랑 */
.hot,.good{font-weight:700;color:#d0271d}.good{color:#1558d6}.err .hot{color:inherit}
.ok{display:inline-flex;align-items:center;gap:4px;margin-top:8px;padding:4px 10px 4px 7px;border-radius:12px;background:#e8f0fe;color:#1558d6;font-weight:700;font-size:13px;line-height:1.3}
.marks{display:flex;flex-wrap:wrap;gap:6px}.ok.full{padding:4px 10px;background:var(--ink);color:var(--y)}.bar{height:10px;margin:14px 0 12px;border-radius:5px;background:var(--line);overflow:hidden}.bar::-webkit-progress-bar{background:var(--line)}.bar::-webkit-progress-value{background:var(--y)}.bar::-moz-progress-bar{background:var(--y)}progress.bar{display:block;width:100%;border:0;-webkit-appearance:none;appearance:none}.safe .mins{border:0;padding:0;display:flex;flex-wrap:wrap;gap:4px 14px;margin:0 0 14px;font-size:14.5px;color:var(--sub)}.mins b{color:var(--ink)}
.safe li.did{color:var(--sub);font-weight:400}.safe li.did::before{content:'✓';background:var(--ink);color:var(--y)}.safe .go{margin-top:4px}
.ask-card{position:absolute;right:14px;top:10px;display:flex;align-items:center;gap:11px;padding:7px 14px 7px 7px;border-radius:14px;background:#191919;color:#fff;box-shadow:0 8px 22px #1a120659}.ask-card img{position:static;width:36px;height:45px;object-fit:cover;border-radius:7px;border:1px solid #fff3}.ask-card small{display:block;font-size:13px;line-height:1.3;color:#d9d0c1}.ask-card b{display:block;font-size:16px;line-height:1.35;color:var(--y)}
@media(max-height:689px) and (max-width:859px){.wall>picture img{object-position:50% 80%}.ask-card{top:8px;right:8px;padding:6px 12px}.ask-card img{display:none}.ask-card b{font-size:15px}}@media(max-height:610px) and (max-width:859px){.wall>picture img{object-position:50% 45%}}
form:not(:has([name=lend]:checked)) .lease{display:none}.lease{display:grid;gap:12px;margin-top:10px}.lend .sub{margin-top:8px}
.lease-paper{padding:22px 18px;border:1px solid var(--line);border-radius:14px;background:#fff;font-size:15px;line-height:1.6}.lease-paper h2{justify-content:center;margin:0 0 16px;font-size:22px;text-align:center}.lease-paper h2::after{display:none}.lease-paper table{width:100%;border-collapse:collapse}.lease-paper th,.lease-paper td{padding:10px 8px;border:1px solid var(--edge);text-align:left;vertical-align:middle}.lease-paper th{width:34%;background:var(--soft);font-weight:700}.lease-paper ol{margin:16px 0;padding-left:20px}.lease-paper>p{margin:14px 0;text-align:center}.fill{display:inline-block;min-width:66px;margin-right:6px;border-bottom:1px solid #999;text-align:right}.sign{display:block;text-align:right;color:var(--sub)}
.two-cards{display:grid;grid-template-columns:1fr 1fr;gap:12px}.mini-card{display:grid;gap:9px;padding:0;border:0;background:none;color:inherit;font:inherit;font-size:16px;text-align:center;cursor:pointer}.mini-card img{display:block;width:100%;height:auto;border-radius:12px;box-shadow:0 6px 18px #2a1f1030}
.cheer{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:52px;padding:0 18px;border:1.500px solid var(--ink);border-radius:14px;background:#fff;color:var(--ink);font:700 17px/1.3 KSmall,sans-serif;cursor:pointer}.cheer svg{color:#e5484d}.cheer.on{border-color:var(--line);background:var(--soft);cursor:default}.cheer.did{border-color:#e5484d;background:#fff0f0}.react{display:grid;grid-template-columns:1fr 1.25fr;gap:10px}.react .cheer{padding:0 10px;font-size:16px}.likes{display:inline-flex;align-items:center;gap:4px;margin-top:5px;font-size:13.500px;font-weight:700;color:var(--sub)}.likes svg{width:15px;height:15px;color:#e5484d}.mission{display:grid;gap:14px;margin:12px 0 14px}.mission .bar{margin:7px 0 0}.mission span{display:flex;justify-content:space-between;font-weight:700}
.card-box{display:grid;gap:14px;align-content:start}.card-box img{display:block;width:100%;height:auto;border-radius:14px;box-shadow:0 14px 34px #2a1f1026,0 2px 6px #2a1f101a}.hello{display:block;width:100%;height:auto;border-radius:14px}
.doc{gap:12px;font-size:16px;line-height:1.7;color:#3c3c39}.doc h1{color:var(--ink)}.doc h2{margin-top:18px;font-size:17px;color:var(--ink)}.doc h2::after{display:none}.doc>div{padding:15px 0;border-bottom:1px solid var(--line)}.doc>div:first-child{padding-top:0}.doc>div b{color:var(--ink)}.doc>div p{margin-top:3px;font-size:15.5px;color:var(--sub)}
.docked{--gap:max(12px,calc(env(safe-area-inset-bottom) - 6px));--dock:calc(66px + var(--gap));padding-bottom:calc(var(--dock) + 10px)}.docked .stick{bottom:calc(var(--dock) + 22px)}
.dock{position:fixed;z-index:5;left:50%;bottom:var(--gap);transform:translateX(-50%);display:flex;width:min(440px,calc(100% - 28px));height:66px;padding:0 8px;border-radius:33px;background:#191919;box-shadow:0 1px 0 #ffffff26 inset,0 14px 30px -8px #0000007a}
.dock>*{flex:1 1 0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:0;border:0;background:none;color:#c9c9c9;font-size:12px;line-height:1.1;font-weight:700;white-space:nowrap;cursor:pointer}.dock svg{width:24px;height:24px}.dock a:hover{color:#fff}.dock [aria-current]{color:var(--y)}
.dock .share{flex:none;width:78px;justify-content:flex-end;padding-bottom:10px;gap:5px;color:var(--y)}.dock i{display:grid;place-items:center;width:56px;height:56px;margin-top:-38px;border-radius:50%;background:linear-gradient(#fff04d,#fedc00);color:#191919;box-shadow:0 0 0 5px #fff,0 10px 18px -2px #00000059;transition:transform .15s}.dock i svg{width:27px;height:27px;stroke-width:2.3}.dock .share:active i{transform:scale(.93)}.dock :focus-visible{outline-color:#7fb2ff}
dialog h2::after{display:none}dialog{width:min(420px,calc(100% - 32px));padding:26px 22px 16px;border:0;border-radius:22px;color:var(--ink)}dialog[open]{display:flex;flex-direction:column;gap:14px}dialog::backdrop{background:#0008}
.label{width:100%;height:auto;border-radius:10px;box-shadow:0 1px 3px #0003,0 12px 24px -12px #0005}
@media print{@page{margin:10mm}header,footer,.dock,.noprint,.end{display:none!important}.docked{padding:0}main{padding:0}.label{width:90mm;box-shadow:none;border:1px solid #ddd;border-radius:0}}
footer{font-size:13px;line-height:1.7;color:var(--sub)}footer>div{position:relative}body:not(.home) footer>div::before{content:'';position:absolute;inset:0 22px auto;height:1px;background:var(--line)}footer summary{list-style:none}footer summary::-webkit-details-marker{display:none}footer summary::after{content:'';display:inline-block;width:6px;height:6px;margin:0 2px 3px 7px;border:solid;border-width:0 1.500px 1.500px 0;transform:rotate(45deg)}
footer>div{max-width:1120px;padding-block:8px 14px;display:flex;flex-wrap:wrap;gap:0 16px;align-items:flex-start}footer details[open]{flex-basis:100%}
.home footer>div{padding-block:0 2px}.home.docked footer>div{padding-bottom:7px}
footer summary,footer a{min-height:44px;line-height:44px;cursor:pointer}footer nav{display:flex;flex-wrap:wrap;gap:0 16px}
@media(max-height:689px) and (max-width:859px){.home h1{font-size:23px}.sheet{padding-top:17px}.menu{margin-top:3px}.menu a{min-height:54px}.menu i{width:40px;height:40px;border-radius:13px}.menu b{font-size:17px}.menu small{font-size:13.500px}}@media(max-height:610px){.wall{min-height:98px}.home h1{font-size:21px;line-height:1.25}.sheet{padding-top:14px}.menu{margin-top:0}.menu a{min-height:48px}.menu i{width:36px;height:36px}.menu b{line-height:1.2}.menu small{line-height:1.25}}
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
const total=()=>{const b=document.querySelector('.choose .stick');if(!b)return;const s={b:0,w:0};for(const i of b.form.querySelectorAll('[name=w],[name=b]'))if(i.type==='hidden'||i.checked)s[i.name]++;const n=s.b+s.w;b.disabled=!n;b.innerHTML=n?'<span>'+n+'점 신청하기<small>'+[s.b&&'구매 '+s.b+'점',s.w&&'임대 '+s.w+'점'].filter(Boolean).join(' · ')+'</small></span>':'마음에 드는 작품을 골라주세요'};
const count=(i,n)=>{i.value=n=Math.max(+i.dataset.min||0,Math.min(+i.dataset.max||9,Math.floor(+n)||0));i.setAttribute('value',n)};
document.addEventListener('click',e=>{const b=e.target.closest('[data-by]');if(b){const i=b.parentNode.querySelector('input');count(i,+i.value+ +b.dataset.by);total()}});
document.addEventListener('change',e=>{const t=e.target;if(t.closest('.way')){if(t.checked)t.closest('.card').querySelectorAll('.way input').forEach(i=>{if(i!==t)i.checked=false});total()}if(t.closest('.step')){count(t,t.value);total()}});
const fresh=()=>{document.querySelectorAll('.step input').forEach(i=>count(i,i.value));document.querySelectorAll('form').forEach(f=>delete f.dataset.sent);total()};document.addEventListener('DOMContentLoaded',fresh);addEventListener('pageshow',fresh);
// 좋아요와 응원은 화면을 옮기지 않고 그 자리만 바꾼다
document.addEventListener('submit',async e=>{const b=e.target.querySelector('button.cheer');if(!b)return;e.preventDefault();b.disabled=true;try{const r=await fetch(e.target.action,{method:'POST'});if(!r.ok)throw 0;const d=new DOMParser().parseFromString(await r.text(),'text/html'),n=d.querySelector(e.target.closest('.react')?'.react':'.cheer');(e.target.closest('.react')||e.target).replaceWith(n)}catch{b.disabled=false}},true);
document.addEventListener('submit',e=>{if(e.defaultPrevented)return;if(e.target.method!=='post')return;const b=e.target.querySelector('.go');if(e.target.dataset.sent)return e.preventDefault();e.target.dataset.sent=1;if(b)b.setAttribute('aria-busy','true')});
// 공유: 휴대폰의 공유 창을 열고, 그 기능이 없는 곳(일부 앱 안 화면)에서는 주소 복사 창을 연다
{const f=new URLSearchParams(location.search).get('f'),u=document.body.dataset.seen;if(f&&u)fetch(u,{method:'POST',body:new URLSearchParams({f})}).catch(()=>{})}
document.addEventListener('click',async e=>{const hub=document.getElementById('hub');if(e.target.closest('[data-hub]'))return hub.showModal();if(hub&&hub.open&&(e.target===hub||e.target.closest('#hub [data-close]')))return hub.close();const s=e.target.closest('[data-share]'),d=document.getElementById('send');
if(s){const u=s.dataset.share,v={title:s.dataset.title,text:s.dataset.text,url:u};if(navigator.share){try{await navigator.share(v);return}catch(x){if(x.name==='AbortError')return}}d.dataset.url=u;d.querySelector('[data-copy]').textContent='주소 복사하기';d.querySelector('[data-sms]').href='sms:?&body='+encodeURIComponent(v.title+'\\n'+u);if(hub&&hub.open)hub.close();d.showModal();return}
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

export async function page({ title, body, back, step, wide, home, me, desc, img, url, index = false, status = 200, ld, share, nav = true, cookie }) {
  csp ||= `default-src 'none'; style-src 'sha256-${await hash(css())}'; script-src 'sha256-${await hash(JS)}'; img-src 'self' blob:; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`;
  const d = desc || '우리지역 작가가 직접 만든 작품을 수수료 없이 작가에게 바로 사는 곳입니다.';
  // 연락처나 비밀번호를 적는 화면에서는 아래 메뉴를 감춘다(자판과 겹치지 않게)
  const dock = nav && me !== 'admin' && !String(back).startsWith('/admin') && !/type="(tel|password|file|date)"|<textarea/.test(body);
  img ||= `${cfg.base}/share.jpg?5`;
  const left = back ? `<a class="back" href="${back}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>이전</a>` : `<a class="logo" href="/">${logo(27)}<small>${SITE} · ${TAG}</small></a>`;
  const right = step ? steps(step) : back ? `<a class="home-link" href="/">${logo(17)}</a>` : me === 'admin' ? '' : `<a class="login" href="${me ? '/me' : '/guide'}">${me ? '내 페이지' : '처음이세요?'}</a>`;
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${esc(title ? `${title} | ${SITE}` : `${SITE} - ${TAG}에게 직접 사는 작품`)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#ffffff"><meta name="description" content="${esc(d)}">${index && !cfg.trial ? '' : '<meta name="robots" content="noindex">'}
<meta property="og:site_name" content="${SITE}"><meta property="og:title" content="${esc(title || SITE)}"><meta property="og:description" content="${esc(d)}">${url ? `<meta property="og:url" content="${esc(url)}"><link rel="canonical" href="${esc(url)}">` : ''}${img ? `<meta property="og:image" content="${esc(img)}">` : ''}
<link rel="icon" href="/icon.svg?3"><style>${css()}</style>${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}</head>
<body class="${home ? 'home' : ''} ${dock ? 'docked' : ''}" data-seen="${cfg.prefix}/seen"><header>${left}${right}</header><main class="${wide ? 'wide' : ''}">${body}${wide && back ? `<a class="end" href="${back}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>이전</a>` : ''}</main>
<footer><div><details><summary>사업자 정보</summary>디시전에스 · 대표 이덕희 · 사업자등록번호 666-45-01149<br>통신판매업신고 제2026-충북충주-0005호 · 충북 충주시 갱고개로 235-1, 3층<br>이 사이트는 통신판매중개자이며 작품 거래의 당사자가 아닙니다. 작품과 거래에 대한 책임은 판매한 작가에게 있습니다.</details><nav><a href="/terms">이용약관</a><a href="/privacy">개인정보처리방침</a></nav></div></footer>${dock ? `<nav class="dock" aria-label="아래 메뉴"><a href="/art">${ico('art')}작품</a><a href="/shop">${ico('shop')}가게</a><button type="button" class="share" data-hub><i>${ico('share')}</i>초대·공유</button><a href="/artists">${ico('people')}작가</a><a href="/me">${ico('me')}내 페이지</a></nav>` : ''}${dock ? `<dialog id="hub" aria-label="초대와 공유"><h2>누구에게 보낼까요?</h2><div class="two-cards">${['artist', 'friend'].map((k) => shareBtn({ url: cfg.base + CARD[k].path, title: CARD[k].title, text: CARD[k].text }, `<img src="/card/${k}-s.jpg?5" width="240" height="300" alt=""><b>${k === 'artist' ? '작가에게' : '지인에게'}</b>`, 'mini-card')).join('')}</div>${shareBtn({ url: url || `${cfg.base}/`, title: title || `${SITE} - ${TAG}`, text: desc || '우리지역 작가의 그림, 도자기, 조각을 작가에게 바로 만나보세요.', ...share }, '지금 보는 화면 보내기', 'go')}<a class="text" href="/card">카드 크게 보기</a><button class="text" data-close>닫기</button></dialog>` : ''}<dialog id="send" aria-label="공유하기"><h2>공유하기</h2><p>주소를 복사해 카카오톡 대화방에 붙여 넣으세요.</p><button class="go" data-copy>주소 복사하기</button><a class="pick" data-sms href="sms:"><span>문자로 보내기</span><span>${CHEV}</span></a><button class="text" data-close>닫기</button></dialog><script>${JS}</script></body></html>`;
  return new Response(html.replace(/ (href|src|srcset|action|formaction)="\/(?!\/)/g, ` $1="${cfg.prefix}/`), { status, headers: { 'content-type': 'text/html;charset=utf-8', 'content-security-policy': csp, 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'cache-control': 'no-store', ...(cookie ? { 'set-cookie': cookie } : {}) } });
}

const steps = (t) => { const [a, b] = t.split(' / ').map(Number); return `<span class="steps" role="img" aria-label="${b}단계 중 ${a}단계">${Array.from({ length: b }, (_, i) => `<i class="${i < a ? 'on' : ''}"></i>`).join('')}<b>${a}/${b}</b></span>`; };
const V = (v, k) => esc(v?.[k]);
export const err = (m) => (m ? `<p class="err" role="alert">${esc(m)}</p>` : '');
export const field = (name, label, v, o = {}) => `<label class="f">${label}<input name="${name}" type="${o.type || 'text'}" value="${o.type === 'password' ? '' : V(v, name)}" ${o.attr || ''} ${o.optional ? '' : 'required'}></label>`;
export const tel = (v, label = '전화번호') => field('phone', label, v, { type: 'tel', attr: 'inputmode="numeric" autocomplete="tel" placeholder="010-0000-0000" maxlength="13"' });
export const photo = (name, src, text, round, max) => `<label class="up ${round ? 'round' : ''} ${src ? 'has' : ''}">${src ? `<img src="/img/${src}" alt="지금 사진">` : ''}<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3.500L9 5.500h6L16.500 8H20a1 1 0 0 1 1 1v9.500a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.500" r="3.700"/></svg><span>${src ? '다른 사진 고르기' : text}</span><input type="file" name="${name}" accept="image/*" data-max="${max}"></label>`;
export const go = (t, dark) => `<button class="go ${dark ? 'dark' : ''}">${t}</button>`;
export const row = (href, a, b, c = CHEV) => `<a class="pick" href="${href}"><span>${a}${b ? `<small>${b}</small>` : ''}</span><span>${c}</span></a>`;
const ICON = {
  share: '<path d="M12 15V3.500M7.500 7.500L12 3l4.500 4.500"/><path d="M5 12v7.500h14V12"/>',
  people: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.3-4 3-6 6.500-6s6.200 2 6.500 6"/><path d="M15.500 4.800a3.500 3.500 0 0 1 0 6.400M18 14.600c2.200.8 3.400 2.700 3.500 5.400"/>',
  me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.4-4.500 3.500-7 8-7s7.600 2.500 8 7"/>',
  art: '<rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><path d="M3.5 16.5l5-5 4 4 2.500-2.500 5.500 5"/><circle cx="15.500" cy="8.500" r="1.500"/>',
  shop: '<path d="M4 10v10h16V10"/><path d="M3 10l1.700-6h14.600L21 10a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M10 20v-5h4v5"/>',
  gift: '<path d="M4 11h16v9.500H4zM3 7h18v4H3zM12 7v13.500"/><path d="M12 7C9 7 7 6 7 4.500S8.500 2.500 9.500 3 12 5 12 7c0-2 1.500-3.500 2.500-4S17 3 17 4.500 15 7 12 7z"/>',
  phone: '<path d="M5 3.500h3.500l1.700 4.300-2.200 1.700a12 12 0 0 0 6 6l1.700-2.200 4.300 1.700V18.500a2 2 0 0 1-2 2C10.500 20.500 3.500 13.500 3.500 5.500a2 2 0 0 1 1.500-2z"/>',
  talk: '<path d="M4 4.500h16v11.500h-8.500L7 20v-4H4z"/><path d="M8.500 10.300h7"/>',
  eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
  won: '<circle cx="12" cy="12" r="9"/><path d="M7.500 8.500l2.200 7 2.300-7 2.300 7 2.200-7M7 11.500h10"/>',
  pen: '<path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19z"/><path d="M13.500 7l3.500 3.500"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M4 7l8 6 8-6"/>',
  brush: '<path d="M20.500 3.500c-4 1.500-8 5-10.500 9l2 2c4-2.500 7.500-6.500 8.500-11z"/><path d="M9.500 13.500c-2.500-.5-4 1.200-4 3.200 0 1.500-1 2.300-2.500 2.600 1.500 1.400 7.800 2 8.700-3"/>',
};
export const ico = (k) => `<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
export const CARD = {
  artist: { t: '작가에게 보내는 카드', alt: '벽만 보고 있는 그 작품, 이제 앞을 보게 해주세요. 우리지역 작가를 모십니다.', title: '벽만 보고 있는 그 작품, 이제 앞을 보게 해주세요', text: '다 만들고도 보여줄 곳이 없어 세워둔 작품이 있으시다면, 한점에 올려보세요. 입점은 무료, 직거래 수수료는 0원입니다.', path: '/join' },
  friend: { t: '지인에게 보내는 카드', alt: '늘 인사하던 그분이 작가일지도 모릅니다. 작품은 직접 보고, 작가에게 바로.', title: '늘 인사하던 그분이 작가일지도 모릅니다', text: '우리 동네에도 그리고, 빚고, 새기는 사람이 살고 있습니다. 아는 작가가 있다면 전해주세요.', path: '/hello' },
};
export const shareBtn = (s, label, cls = 'go') => `<button type="button" class="${cls}" data-share="${esc(s.url)}" data-title="${esc(s.title)}" data-text="${esc(s.text)}">${label}</button>`;
export const menu = (href, icon, a, b) => `<a href="${href}"><i aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[icon]}</svg></i><span><b>${a}</b><small>${b}</small></span><svg class="ar" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></a>`;
export const isSample = (id) => String(id).startsWith('sample');
export const cost = (n, m = '') => `<b class="cost">${m}<em>${Number(n).toLocaleString('ko-KR')}</em>만 원</b>`;
// 작품 이름과 표
export const caption = (w) => `<div><h1>${esc(w.title)}</h1><p>${esc(w.artist)}</p></div>`;
export const spec = (w) => `<dl class="spec">${[['종류', KIND[w.kind]], ['크기', w.size], ['재료', w.material], ...(w.stock > 1 ? [['남은 수', `${w.stock}점`]] : []), ...(w.state === 'on' ? [['실물 보는 곳', whereOf(w)]] : [])].filter(([, x]) => x).map(([k, x]) => `<dt>${k}</dt><dd>${esc(x)}</dd>`).join('')}</dl>`;
const CHEV = '<svg class="ar" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
export const TICK = '<span class="tick" aria-hidden="true"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.500l4.700 4.700L19 7.500"/></svg></span>';
// 크기 고르기에 놓는 작은 모양: 벽에 거는 작품은 실제 크기 차이가 보이게, 놓는 작품은 그 종류의 모양으로
const PUTS = { pottery: '<path d="M12 6h10M13 6c0 4-6 6-6 12 0 6 4 10 7 10h6c3 0 7-4 7-10 0-6-6-8-6-12"/>', craft: '<path d="M5 14h24c0 8-5 13-12 13S5 22 5 14zM12 30h10"/>', statue: '<circle cx="17" cy="8" r="4"/><path d="M11 27c0-8 1-13 6-13s6 5 6 13M7 27h20v4H7z"/>' };
export const shape = (x) => { const [a, b] = HO[x] || [60, 45], k = 32 / Math.sqrt(162), w = Math.min(32, Math.sqrt(a) * k), h = w * b / a; return `<svg class="shape" viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PUTS[x] || `<rect x="${(17 - w / 2).toFixed(1)}" y="${(17 - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="1"/>`}</svg>`; };
const about = (w) => `${w.artist ? `${esc(w.artist)} · ` : ''}${!isWall(w.kind) ? `${KIND[w.kind]}${w.stock > 1 && w.state !== 'sold' ? ` ${w.stock}점` : ''}` : `${w.kind === 'paint' ? '' : `${KIND[w.kind]} `}${w.ho >= 0 ? `${w.ho}호` : esc(w.size)}`}`;
export const stepper = (name, value, label, min = 0, max = 9) => `<span class="step"><button type="button" data-by="-1" aria-label="${label} 한 점 빼기">−</button><input name="${name}" value="${value}" data-min="${min}" data-max="${max}" inputmode="numeric" maxlength="3" aria-label="${label} 몇 점"><button type="button" data-by="1" aria-label="${label} 한 점 더하기">+</button></span>`;
export const HEART = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 20.500S3.500 15.600 3.500 9.300C3.500 6.400 5.700 4.500 8 4.500c1.700 0 3.200 1 4 2.500.8-1.500 2.300-2.500 4-2.500 2.300 0 4.500 1.900 4.500 4.800 0 6.300-8.500 11.200-8.500 11.200z"/></svg>';
export const card = (w, href = `/art/${w.id}`, rent = false) => `<a class="card" href="${href}"><span class="pic ${isWall(w.kind) ? '' : 'full'}"><img src="/img/${w.img}" alt="${esc(w.title)}" loading="lazy"></span>${w.state === 'sold' ? '<span class="tag">판매됨</span>' : isSample(w.id) ? '<span class="tag s">견본</span>' : ''}<strong>${esc(w.title)}</strong><small>${about(w)}</small>${rent ? cost(w.rent, '월 ') : cost(w.won)}${+w.likes ? `<span class="likes">${HEART}${w.likes}</span>` : ''}</a>`;
const way = (name, w, t, n, on) => `<label class="way ${name}"><input type="checkbox" name="${name}" value="${w.id}" ${on ? 'checked' : ''}><span>${t}</span><b>${n}</b></label>`;
export const pickCard = (w, on) => `<div class="card"><button class="look" formaction="/shop/${w.id}" aria-label="${esc(w.title)} 크게 보기"><span class="pic ${isWall(w.kind) ? '' : 'full'}"><img src="/img/${w.img}" alt="" loading="lazy"></span>${isSample(w.id) ? '<span class="tag s">견본</span>' : ''}<strong>${esc(w.title)}</strong><small>${about(w)}</small></button>${way('b', w, '살래요', won(w.won), on === 'b')}${w.rent ? way('w', w, '빌릴래요', `월 ${won(w.rent)}`, on === 'w') : ''}</div>`;
export const face = (a) => (a.photo ? `<img class="face" src="/img/${a.photo}" alt="">` : `<span class="face" aria-hidden="true">${esc([...a.name][0])}</span>`);
export const profile = (a, works, link, cheer = '') => `<div class="who">${face(a)}<div><h1>${esc(a.name)}</h1><p>${townOf(a)}</p>${a.state === 'on' && !isSample(a.id) ? `<p class="marks">${okOf(a)}${grade(works).full ? '<span class="ok full">정식 작가</span>' : ''}</p>` : ''}</div></div>${a.intro ? `<p class="say">${esc(a.intro)}</p>` : ''}${cheer}${works.length ? `<h2>작품 ${works.length}점</h2>` : ''}<div class="grid">${works.map((w) => card(w, link?.(w))).join('')}</div>`;
export const agree = `<label class="chk"><input type="checkbox" name="agree" value="1" required><span><a href="/privacy" target="_blank">개인정보 수집</a>에 동의합니다 (필수)</span></label>`;
// 직거래 안내: 구매자가 사진만 보고 돈을 보내는 일이 없도록, 사는 길목마다 같은 말로 보여준다
export const SAFE = '<section class="safe"><b><strong class="hot">꼭 실물을 보고</strong> 결정하세요</b><ol><li>작가와 통화합니다</li><li>만나서 작품을 직접 봅니다</li><li><span>마음에 들면 <strong class="hot">그때</strong> 값을 치릅니다</span></li></ol><p><strong class="hot">작품을 보기 전에는 돈을 보내지 마세요.</strong> 사고파는 일은 <strong class="good">작가와 구매자의 직거래</strong>이며, 한점은 두 분을 이어드릴 뿐 거래에 관여하지 않습니다.</p></section>';
export const see = '<label class="chk"><input type="checkbox" name="see" value="1" required><span><strong class="hot">실물을 보고</strong> 직접 결정하겠습니다 (필수)</span></label>';
export const done = (t, p, more = '') => `<h1>${t}</h1><p>${p}</p>${more}<a class="go dark" href="/">처음으로</a>`;
