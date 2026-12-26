// 화면 두 장(놀이, 시험 결과). 백틱과 ${ 는 앞에 역슬래시를 붙여 적는다
export const HTML = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<title>파이브세컨즈 - 너 5초 셀 수 있어?</title>
<meta name="description" content="친한 사람끼리 하루 1분, 5초 승부 3판. 꼴찌가 커피! 가입 없이 바로 시작하세요.">
<meta property="og:type" content="website"><meta property="og:title" content="너 5초 셀 수 있어?"><meta property="og:description" content="하루 1분, 5초 승부 3판. 꼴찌가 커피!"><meta property="og:image" content="https://sangjocheck.co.kr/nugahae/images/five-og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<link rel="icon" href="/nugahae/images/five-icon.png"><link rel="apple-touch-icon" href="/nugahae/images/five-icon.png"><meta name="apple-mobile-web-app-title" content="파이브세컨즈"><meta name="robots" content="noindex"><meta name="theme-color" content="#ffd21f">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Noto+Sans+KR:wght@500;700;900&display=swap">
<style>
:root{color-scheme:light;--y:#ffd21f;--o:#ff9326;--ink:#14235a;--paper:#fff8e1;--red:#d92b1c}
*{box-sizing:border-box;min-width:0}
html{height:100%;background:var(--o)}
body{margin:0;min-height:100%;display:flex;font-synthesis:none;background:linear-gradient(170deg,var(--y),var(--o));color:var(--ink);font:500 16px/1.45 "Noto Sans KR","Malgun Gothic",sans-serif;overflow-x:clip}
#app{width:100%;max-width:460px;margin:0 auto;padding:12px 18px 16px;display:flex;flex-direction:column}
h1,h2,.big{font-family:"Black Han Sans","Malgun Gothic",sans-serif;font-weight:900;line-height:1.08;margin:0;word-break:keep-all}
p{margin:0;word-break:keep-all}
button,input,select{font:inherit;color:inherit;min-height:46px;border-radius:12px;border:2px solid var(--ink)}
input,select{width:100%;background:var(--paper);padding:0 12px;font-size:16px}
button{cursor:pointer;background:var(--paper);font-weight:700;padding:0 14px;touch-action:manipulation}
button.go{background:var(--ink);color:var(--y);font-size:19px;font-weight:900;min-height:56px;width:100%}
button.link{border:0;background:none;text-decoration:underline;font-size:14px;min-height:44px}
:focus-visible{outline:3px solid var(--red);outline-offset:2px}
[hidden]{display:none!important}
.small{font-size:13.5px}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
</style>
</head>
<body><div id="app">

<style>
#home{flex:1;display:flex;flex-direction:column;gap:10px}
header{display:flex;justify-content:space-between;align-items:center}
header b{font:900 23px "Black Han Sans",sans-serif;border-bottom:4px solid var(--ink);line-height:1.15}
#home svg{display:block;width:min(56vw,30vh,230px);margin:0 auto;flex:none}
#home.co svg{width:min(44vw,24vh,190px)}
#hand{transform-origin:110px 128px;animation:sw 5s linear infinite}
@keyframes sw{to{transform:rotate(360deg)}}
#home h1{font-size:33px;text-align:center}
.tabs{display:grid;grid-template-columns:1fr 1fr;gap:0;border:2px solid var(--ink);border-radius:14px;overflow:hidden}
.tabs button{border:0;border-radius:0;background:none}
.tabs button[aria-pressed=true]{background:var(--ink);color:var(--y)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
label{font-size:13.5px;font-weight:700;display:block}
</style>
<section id="home">
<header><b>파이브세컨즈</b><span class="small" id="streak"></span></header>
<svg viewBox="0 0 220 236" role="img" aria-label="5초를 가리키는 초시계">
<ellipse cx="114" cy="226" rx="74" ry="8" fill="#14235a" opacity=".18"/>
<rect x="96" y="4" width="28" height="22" rx="5" fill="#14235a"/><rect x="102" y="22" width="16" height="16" fill="#0c1740"/>
<rect x="172" y="36" width="24" height="16" rx="5" transform="rotate(42 184 44)" fill="#14235a"/>
<circle cx="110" cy="128" r="94" fill="#14235a"/><path d="M110 34a94 94 0 0 1 0 188 104 104 0 0 0 0-188z" fill="#0c1740"/>
<circle cx="110" cy="128" r="78" fill="#fff8e1"/>
<path d="M110 128V50a78 78 0 0 1 67.5 39z" fill="#ffd21f"/>
<g id="ticks" stroke="#14235a" stroke-width="4" stroke-linecap="round"></g>
<text x="110" y="166" text-anchor="middle" font-family="'Black Han Sans',sans-serif" font-size="104" fill="#14235a">5</text>
<g id="hand"><path d="M107 138 109 58h2l2 80z" fill="#d92b1c"/></g><circle cx="110" cy="128" r="7" fill="#d92b1c"/>
</svg>
<h1 id="ht">너 5초 셀 수 있어?</h1>
<p id="hs" style="text-align:center"></p>
<div class="tabs"><button id="mf">친구방</button><button id="mc">회사 대항</button></div>
<div id="ff"><label for="nm">내 별명</label><input id="nm" maxlength="8" autocomplete="off" placeholder="예: 번개손"></div>
<div id="fc" class="two"><div><label for="co">회사 이름</label><input id="co" maxlength="12" autocomplete="off" placeholder="예: 우리상사"></div>
<div><label for="sz">회사 규모</label><select id="sz"><option value="0">30명 미만</option><option value="1">30~299명</option><option value="2">300명 이상</option></select></div></div>
<button class="go" id="start">오늘의 3판 시작</button>
<p class="small" id="hint" role="status" style="text-align:center"></p>
<details class="small" style="margin-top:auto"><summary style="text-align:center;min-height:32px">운영 정보 · 개인정보 안내</summary><p>운영 디시전에스 · 사업자등록번호 666-45-01149<br>점수를 모으려고 별명, 회사 이름, 점수, 참여 날짜와 이 휴대폰에 만든 임의 번호를 저장하고, 장난 접속을 막는 데 접속 주소를 알아볼 수 없게 바꿔 잠시 씁니다. 마지막 참여 뒤 90일이 지나면 지웁니다. 전화번호와 이메일은 받지 않습니다. 실명 대신 별명을 써 주세요.</p><button class="link" id="forget">내 기록 모두 지우기</button></details>
</section>

<style>
#game{flex:1;display:flex;flex-direction:column;gap:14px;text-align:center}
#game h2{font-size:34px}
#stage{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px}
.big{font-size:88px;font-variant-numeric:tabular-nums}
.bar{height:12px;border:2px solid var(--ink);border-radius:9px;overflow:hidden;width:100%}.bar i{display:block;height:100%;background:var(--red);width:100%}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;width:100%}
.grid button{aspect-ratio:1;font-size:30px;font-weight:900;padding:0}
.grid button.no{background:var(--red);color:#fff}
.pad{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;width:100%}.pad button{font-size:24px;min-height:56px}
.slots{font:900 34px "Noto Sans KR",sans-serif;letter-spacing:.18em;min-height:52px}
#stop{width:190px;height:190px;border-radius:50%;background:var(--red);color:#fff;font:900 40px "Black Han Sans",sans-serif;border:7px solid var(--ink)}
</style>
<section id="game" hidden><p id="gn" style="font-weight:900"></p><h2 id="gt"></h2><p id="gd"></p><div id="stage"></div></section>

<style>
#board{display:flex;flex-direction:column;gap:12px}
#board h2{font-size:31px}
.me{background:var(--ink);color:var(--paper);border-radius:18px;padding:14px 16px}
.me .big{font-size:52px;color:var(--y)}
.me div{display:grid;grid-template-columns:repeat(3,1fr);font-size:14px;margin-top:4px}
ol{list-style:none;margin:0;padding:0;background:var(--paper);border:2px solid var(--ink);border-radius:18px;overflow:hidden}
li{display:grid;grid-template-columns:30px minmax(0,1fr) auto;gap:6px;align-items:center;padding:10px 14px;font-weight:700}
li+li{border-top:1px solid #14235a33}li.mine{background:var(--y)}li small{display:block;font-weight:500;font-size:13.5px}li span{overflow-wrap:anywhere}
.row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px}
</style>
<section id="board" hidden>
<header><b>파이브세컨즈</b><button class="link" id="back">처음으로</button></header>
<div class="me"><span id="mt"></span><p class="big" id="ms"></p><div id="mp"></div></div>
<h2 id="bt"></h2><p id="bd"></p>
<ol id="list"></ol>
<p class="small" id="note"></p>
<button class="go" id="copy">카톡으로 보내기</button>
<textarea id="manual" hidden readonly rows="5" aria-label="보낼 글" style="width:100%;font:inherit;border-radius:12px;padding:10px"></textarea>
<p role="status" id="msg" style="font-weight:700"></p>
<div class="two"><button id="refresh">새로고침</button><button id="other"></button></div>
</section>
</div>

<script>
{
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),n=x=>Math.round(x).toLocaleString('ko-KR');
const day=(o=0)=>new Date(Date.now()+9*36e5-o*864e5).toISOString().slice(0,10);
const KEY='five-v1';
let S={mode:'f',name:'',co:'',size:'0',id:'',room:'',days:{},sent:{}};
try{Object.assign(S,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
if(!/^[a-f0-9]{32}$/.test(S.id))S.id=[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
save();
const post=async(p,b={})=>{const r=await fetch('/nugahae/five/api/'+p,{method:'POST',body:JSON.stringify({uid:S.id,mode:S.mode,...b})}),j=await r.json();if(!r.ok)throw Object.assign(new Error(j.error),j);return j};
const note=k=>post('event',{kind:k}).catch(()=>{});
const inv=location.pathname.match(/\\/five\\/r\\/([a-z2-9]{8})$/),q=new URLSearchParams(location.search);
if(inv){S.mode='f';S.room=inv[1]}else if(location.pathname==='/nugahae/five/c'){S.mode='c';const c=(q.get('n')||'').slice(0,12);if(c)S.co=c;if(/^[012]$/.test(q.get('s')||''))S.size=q.get('s')}
if(inv||location.pathname==='/nugahae/five/c')history.replaceState(null,'','/nugahae/five');
let run=0,timers=[];
const later=(f,ms)=>{const r=run;timers.push(setTimeout(()=>r===run&&f(),ms))};
const clear=()=>{run++;timers.forEach(clearTimeout);timers=[]};
function rng(seed){let h=2166136261;for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h=h+0x6D2B79F5|0;let t=Math.imul(h^h>>>15,1|h);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function streak(){let c=0,rest=0;for(let i=S.days[day()]?0:1;i<400;i++){if(S.days[day(i)]){c++;if(c%7===0)rest=0}else if(c&&!rest&&S.days[day(i+1)])rest=1;else break}return c}
const show=v=>{for(const s of['home','game','board'])$(s).hidden=s!==v;scrollTo(0,0)};

$('ticks').innerHTML=Array.from({length:12},(_,i)=>\`<path d="M110 56v8" transform="rotate(\${i*30} 110 128)"/>\`).join('');

function home(){
  clear();show('home');const f=S.mode==='f',done=S.days[day()],k=streak();
  $('mf').setAttribute('aria-pressed',f);$('mc').setAttribute('aria-pressed',!f);$('fc').hidden=f;$('home').className=f?'':'co';
  $('ht').textContent=f?'너 5초 셀 수 있어?':'우리 회사, 몇 등일까?';
  $('hs').textContent=f?'친한 사람끼리 하루 3판, 꼴찌가 커피':'하루 3판, 동료 점수를 모아 회사 평균으로 승부';
  $('streak').textContent=k?k+'일째 출석':'하루 1분';
  $('start').textContent=done?'오늘 결과 보기':'오늘의 3판 시작';$('hint').textContent=f&&S.room?(inv?'초대받은 방으로 들어갑니다':'우리 방으로 들어갑니다'):'가입 없음 · 모두 같은 문제 · 하루 한 번';
}
$('nm').value=S.name;$('co').value=S.co;$('sz').value=S.size;
$('nm').oninput=e=>{S.name=e.target.value;save()};$('co').oninput=e=>{S.co=e.target.value;save()};$('sz').onchange=e=>{S.size=e.target.value;save()};
$('mf').onclick=()=>{S.mode='f';save();home()};$('mc').onclick=()=>{S.mode='c';save();home()};
$('start').onclick=()=>{
  if(!S.name.trim()){$('hint').textContent='별명을 먼저 적어 주세요.';$('nm').focus();return}
  if(S.mode==='c'&&!S.co.trim()){$('hint').textContent='회사 이름을 적어 주세요.';$('co').focus();return}
  S.days[day()]?board():play()};

let R,pts;
const G=[['멈춰!','속으로 세다가 정확히 5초에 누르세요. 숫자는 2초 뒤에 사라집니다.',g1],['찾아!','5초 동안 혼자 다른 글자를 찾으세요. 하나에 200점, 틀리면 50점 깎입니다.',g2],['외워!','숫자 7개를 5초 동안 보고 그대로 누르세요.',g3]];
function play(){pts=[];playDay=day();R=rng('five'+playDay);intro(0)}
function head(i,t,d){show('game');$('gn').textContent=\`\${i+1} / 3판\`;$('gt').textContent=t;$('gd').textContent=d}
function intro(i){clear();head(i,G[i][0],G[i][1]);$('stage').innerHTML='<p class="big">5초</p><button class="go" id="r">준비됐어요</button>';$('r').onclick=()=>{clear();$('gd').textContent='';G[i][2](i)}}
let playDay;function end(i,p,line){clear();p=Math.max(0,Math.min(1000,Math.round(p)));pts.push(p);head(i,p>=850?'미쳤다!':p>=600?'꽤 하는데?':p>=300?'음, 나쁘지 않아':'손이 덜 풀렸네',line);
  $('stage').innerHTML=\`<p class="big">\${n(p)}점</p><button class="go" id="r">\${i<2?'다음 판':'결과 보기'}</button>\`;
  $('r').disabled=true;later(()=>{$('r').disabled=false},350);
  $('r').onclick=()=>{if(i<2)return intro(i+1);S.days[playDay]=pts;save();board()}}
function loop(f){const r=run,t0=performance.now();const tick=()=>{if(r!==run)return;f(performance.now()-t0);requestAnimationFrame(tick)};requestAnimationFrame(tick);return t0}
function g1(i){$('stage').innerHTML='<p class="big" id="ck">0.00</p><button id="stop">멈춤</button>';let t0;
  const fin=()=>{const s=performance.now()-t0,d=Math.abs(s-5000);end(i,1000-d*.6,\`\${(s/1000).toFixed(2)}초! \${d<5?'소름 돋게 정확해요.':(d/1000).toFixed(2)+'초 '+(s>5000?'늦었어요.':'빨랐어요.')}\`)};
  $('stop').onpointerdown=fin;$('stop').onclick=e=>{if(e.detail===0)fin()};
  t0=loop(t=>{$('ck').textContent=t<2000?(t/1000).toFixed(2):'?.??';if(t>10000)fin()})}
const PAIR=[['꿈','꿍'],['대','데'],['응','옹'],['눈','논'],['값','갑'],['회','희'],['웬','왠'],['밤','밥'],['뭐','머'],['괜','괸']];
function g2(i){let hit=0,miss=0,used=[];$('stage').innerHTML='<div class="bar"><i id="b"></i></div><div class="grid" id="gr"></div>';
  const next=()=>{if(used.length===PAIR.length)used=[];let k;do k=Math.floor(R()*PAIR.length);while(used.includes(k));used.push(k);const odd=Math.floor(R()*16),[a,b]=PAIR[k];
    $('gr').innerHTML=Array.from({length:16},(_,j)=>\`<button data-j="\${j}">\${j===odd?b:a}</button>\`).join('');
    $('gr').querySelectorAll('button').forEach((e,j)=>{const act=()=>{if(j===odd){hit++;next()}else if(!e.classList.contains('no')){miss++;e.classList.add('no')}};e.onpointerdown=act;e.onclick=v=>{if(v.detail===0)act()}})};
  next();loop(t=>{$('b').style.width=Math.max(0,100-t/50)+'%';if(t>=5000)end(i,hit*200-miss*50,\`\${hit}개 찾고 \${miss}번 틀렸어요.\`)})}
function g3(i){R=rng('mem'+playDay);const a=Array.from({length:7},()=>Math.floor(R()*10)).join('');let v='';
  $('stage').innerHTML=\`<div class="bar"><i id="b"></i></div><p class="big" style="font-size:62px;letter-spacing:.06em">\${a}</p>\`;
  let asked=false;loop(t=>{if(asked)return;$('b').style.width=Math.max(0,100-t/50)+'%';if(t>=5000){asked=true;ask()}});
  const ask=()=>{$('gd').textContent='순서대로 누르세요.';$('stage').innerHTML='<p class="slots" id="sl"></p><div class="pad" id="pd"></div>';
    const draw=()=>{$('sl').textContent=v.padEnd(7,'·')};draw();
    $('pd').innerHTML=[1,2,3,4,5,6,7,8,9,'지움',0,'모름'].map(x=>\`<button>\${x}</button>\`).join('');
    $('pd').onclick=e=>{const x=e.target.closest('button')?.textContent;if(x==null)return;if(x==='지움')v=v.slice(0,-1);else v+=x==='모름'?'-':x;draw();if(v.length===7){const ok=[...v].filter((c,j)=>c===a[j]).length;end(i,ok/7*1000,\`7개 중 \${ok}개 맞혔어요. 정답은 \${a}\`)}}}}


const total=()=>(S.days[day()]||[]).reduce((a,b)=>a+b,0);
let seq=0;
async function board(){
  clear();show('board');const f=S.mode==='f',p=S.days[day()],k=++seq;if(!p)return home();
  const mine=()=>{const p=S.days[day()];$('ms').textContent=n(total())+'점';$('mp').innerHTML=['멈춰','찾아','외워'].map((x,i)=>\`<span>\${x} \${n(p[i])}</span>\`).join('')};mine();
  $('mt').textContent=S.name.trim()+'님의 오늘 점수';$('other').textContent=f?'새 방 만들기':'친구방도 하기';
  $('bt').textContent='점수를 모으는 중';$('bd').textContent='';$('list').innerHTML='';$('note').textContent='';$('copy').disabled=true;
  try{
    if(S.sent[day()]!==1){const r=await post('score',{day:day(),parts:p});S.days[day()]=r.parts;S.sent={[day()]:1};save();mine()}
    if(f){let v;try{v=await post('room',{room:S.room,name:S.name})}catch(e){if(!e.gone)throw e;S.room='';v=await post('room',{name:S.name})}
      if(k!==seq)return;S.room=v.room;save();drawRoom(v)}
    else{const v=await post('corp',{co:S.co,size:+S.size});if(k!==seq)return;drawCorp(v)}
    $('copy').disabled=false}
  catch(e){if(k!==seq)return;$('bt').textContent='점수를 못 보냈어요';$('bd').textContent=(e.error||'인터넷 연결을 확인해 주세요.')+' 내 점수는 휴대폰에 남아 있습니다. 새로고침을 눌러 주세요.'}
}
function drawRoom(v){const a=v.list.filter(x=>x.done).sort((x,y)=>(y.s??0)-(x.s??0)),wait=v.list.filter(x=>!x.done),left=3-v.done,T=['오늘의 번개','간발의 차','무난한 어른','아슬아슬 생존'];
  const low=v.open?a[a.length-1].s:null,last=v.open?a.filter(x=>x.s===low):[],late=wait.length===1?\`이제 \${wait[0].n}님만 남았어요\`:'';
  $('bt').textContent=v.open?(wait.length?\`지금 꼴찌는 \${last.map(x=>x.n).join(', ')}님\`:\`오늘 커피는 \${last.map(x=>x.n).join(', ')}님\`):\`\${left}명 더 하면 점수 공개\`;
  $('bd').textContent=late||(v.open?(wait.length?\`아직 \${wait.length}명이 안 했어요\`:'내일은 같은 멤버로 설욕전'):'점수는 3명이 해야 열립니다.');
  $('list').innerHTML=a.map((x,i)=>{const rk=v.open?a.findIndex(y=>y.s===x.s)+1:'·';return\`<li class="\${x.me?'mine':''}"><b>\${rk}</b><span>\${esc(x.n)}<small>\${v.open?(x.s===low?(wait.length?'커피 위기':'커피 담당'):T[Math.min(rk-1,3)]):'3판 완료'}</small></span><b>\${x.s==null?'?':n(x.s)}</b></li>\`}).join('')
   +wait.map(x=>\`<li><b>·</b><span>\${esc(x.n)}<small>아직 안 했어요</small></span><b></b></li>\`).join('')
   +Array.from({length:Math.max(0,3-v.list.length)},()=>'<li><b>·</b><span>빈자리<small>친구를 불러 주세요</small></span><b></b></li>').join('');
  $('note').textContent='보낸 주소로 들어오면 이 방에 자동으로 모입니다.'}
function drawCorp(v){const m=v.mine;
  $('bt').textContent=!v.rank?'한 명만 더 오면 순위 진입':v.above?\`\${v.above.n}까지 \${n(v.above.gap)}점\`:\`\${m.n}, 지금 1등\`;
  $('bd').textContent=m?\`\${m.n} \${m.c}명 평균 \${n(m.s)}점\${v.rank?\` · \${v.total}곳 중 \${v.rank}등\`:''}\`:'';
  $('list').innerHTML=v.list.map(x=>\`<li class="\${x.me?'mine':''}"><b>\${x.r}</b><span>\${esc(x.n)}<small>\${x.c}명 참여</small></span><b>\${n(x.s)}</b></li>\`).join('')||'<li><b>·</b><span>아직 순위에 오른 회사가 없어요<small>첫 번째 회사가 되어 보세요</small></span><b></b></li>';
  $('note').textContent=(m&&m.n!==S.co.trim()?\`오늘은 이미 \${m.n} 소속으로 참여했습니다. \`:'')+'같은 규모 회사끼리, 2명 이상 참여한 곳만 순위에 오릅니다. 회사 이름은 참여자가 직접 적은 것이고 회사의 공식 참여가 아닙니다.'}
$('copy').onclick=async()=>{const f=S.mode==='f',me=S.name.trim(),url=location.origin+'/nugahae/five'+(f?'/r/'+S.room:'/c?n='+encodeURIComponent(S.co.trim())+'&s='+S.size);
  const t=f?\`\${me}님 오늘 5초 승부 끝! 점수는 3명이 해야 공개. 꼴찌가 커피예요.\`:\`\${S.co.trim()} 대표로 \${me}님 출전! 우리 회사 평균 올려줄 사람?\`;note('share');
  if(navigator.share)try{await navigator.share({title:'파이브세컨즈',text:t,url});return}catch(e){if(e.name==='AbortError')return}
  try{await navigator.clipboard.writeText(t+'\\n'+url);$('msg').textContent='복사했어요. 카톡방에 붙여넣으세요.'}
  catch(e){$('manual').hidden=false;$('manual').value=t+'\\n'+url;$('manual').select();$('msg').textContent='아래 글을 길게 눌러 복사하세요.'}};
$('refresh').onclick=()=>{$('msg').textContent='';board()};
$('other').onclick=()=>{$('msg').textContent='';if(S.mode==='f'){S.room='';save();$('msg').textContent='새 방을 만들었어요.'}else{S.mode='f';save()}board()};
let sure=0;$('forget').onclick=async()=>{if(!sure){sure=1;$('forget').textContent='정말 지우려면 한 번 더 누르세요';return}try{await post('forget');localStorage.removeItem(KEY);location.replace('/nugahae/five')}catch(e){$('forget').textContent='지우지 못했어요. 다시 눌러 주세요';}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!$('board').hidden)board()});
$('back').onclick=()=>{$('msg').textContent='';home()};
home();note('visit');
}
</script>
</body>
</html>
`;
export const ADMIN = `<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>파이브세컨즈 시험 결과</title>
<style>body{margin:0;padding:18px;background:#ffd21f;color:#14235a;font:500 16px/1.5 "Malgun Gothic",sans-serif}main{max-width:560px;margin:auto}input,button{font:inherit;min-height:46px;border:2px solid #14235a;border-radius:12px;padding:0 12px}button{background:#14235a;color:#ffd21f;font-weight:700}section{background:#fff8e1;border-radius:16px;padding:14px;margin-top:12px}h2{margin:0 0 6px;font-size:19px}table{width:100%;border-collapse:collapse}td,th{text-align:right;padding:5px}td:first-child,th:first-child{text-align:left}</style>
<main><h1 id="h">시험 결과</h1><form id="f"><input id="k" type="password" autocomplete="current-password" aria-label="관리 비밀번호" placeholder="관리 비밀번호"> <button id="b">보기</button><p style="margin:6px 0 0;font-weight:700">8자리</p></form><div id="o" role="status"></div></main>
<script>{const o=document.getElementById('o'),pc=(a,b)=>b?Math.round(a/b*100)+'% ('+a+'/'+b+'명)':'아직 날짜가 안 됨';
const $=i=>document.getElementById(i);let link=(location.hash.match(/^#set-([a-f0-9]{48})$/)||[])[1];if(link){$('h').textContent='새 비밀번호 정하기';$('b').textContent='정하기';$('k').placeholder='새 비밀번호';$('k').maxLength=8;$('k').autocomplete='new-password'}
$('f').onsubmit=async e=>{e.preventDefault();try{const r=await(await fetch('/nugahae/five/api/'+(link?'setpass':'stats'),{method:'POST',body:JSON.stringify({key:$('k').value,link})})).json();if(r.error){o.textContent=r.error;return}if(link){link='';history.replaceState(null,'',location.pathname);$('h').textContent='비밀번호를 정했어요';$('b').textContent='보기';$('k').value='';$('k').placeholder='관리 비밀번호'}
o.innerHTML=['f','c'].map(m=>{const x=r.modes.find(y=>y.mode===m)||{people:0};return\`<section><h2>\${m==='f'?'친구방':'회사 대항'} · \${x.people}명</h2>다음 날 다시 옴: <b>\${pc(x.back1,x.base1)}</b><br>7일째 다시 옴: <b>\${pc(x.back7,x.base7)}</b><br>공유 버튼 누름: <b>\${pc(x.shared,x.people)}</b></section>\`}).join('')+'<section><h2>날짜별 사람 수</h2><table><tr><th>날짜<th>방문<th>참여<th>공유</tr>'+r.days.map(d=>\`<tr><td>\${d.day.slice(5)}<td>\${d.visit}<td>\${d.play}<td>\${d.share}</tr>\`).join('')+'</table></section>'}catch(x){o.textContent='연결이 안 됩니다.'}}}</script></html>
`;
