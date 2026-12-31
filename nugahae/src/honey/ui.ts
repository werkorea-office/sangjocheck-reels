import { h, Raw } from "./view";
// 육각 그림표와 꿀병. 선 굵기와 크기를 여기서만 정한다
const ICO: Record<string, string> = {
  gift: "M4.5 11.500h15v8.500h-15zM3.5 7.500h17v4h-17zM12 7.500V20M12 7.500C6.5 7.5 6.5 2.5 9.5 3.500c1.7.6 2.5 4 2.5 4s.8-3.4 2.5-4c3-1 3 4-2.5 4z",
  hive: "M3.5 5.500h17v3h-17zM5 8.500h14v6H5zM5 14.500h14V20H5zM10 17.300h4",
  bee: "M12 9c2.7 0 4.2 2.3 4.2 5.300S14.3 21 12 21s-4.2-3.7-4.2-6.700S9.3 9 12 9zM8 13.200h8M8.4 17h7.200M9.8 9.500C6 3 1.5 7.5 7.8 12M14.2 9.500C18 3 22.5 7.5 16.2 12",
  apple: "M12 8.300C9.3 6.5 5 8 5 13s3 7.7 4.8 7.700c1 0 1.4-.5 2.2-.5s1.2.5 2.2.5C16 20.7 19 18 19 13s-4.3-6.5-7-4.700zM12 8.300c0-2.3 1-4 2.8-5",
  won: "M3.5 6.5 7.7 18 12 7.5 16.3 18l4.2-11.500M2.5 11.800h19",
  up: "M4 17.5 9.5 12l3.5 3.500L20 8M14.5 7.500H20V13",
  free: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 8c-1.7 0-2.6 1.7-2.6 4s.9 4 2.6 4 2.6-1.7 2.6-4-.9-4-2.6-4z",
  deal: "M6 3.500h8.500L18.5 7.500V20.500h-12.500zM9 11h6.500M9 14.500h6.500M9 18h3.5",
  name: "M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM8.5 14 7 21l5-2.5 5 2.5-1.5-7",
};
export const ico = (k: string, cls = "") => h`<span class="hx ${cls}" aria-hidden="true">${new Raw(`<svg viewBox="0 0 24 24"><path d="${ICO[k]}"/></svg>`)}</span>`;
export const jar = (fill: number, c: string, size = 1) => { const t = 84 - 52 * fill; return new Raw(`<svg class="jar" viewBox="0 0 80 96" aria-hidden="true" style="--s:${size}"><rect x="17" y="4" width="46" height="13" rx="4" fill="#191919"/><path d="M16 21h48q6 4 6 12v45q0 14-14 14H24q-14 0-14-14V33q0-8 6-12z" fill="#fff" stroke="#191919" stroke-width="3"/><path d="M15 ${t}h50V77q0 10-10 10H25q-10 0-10-10z" fill="${c}"/><path d="M22 40v26" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".55"/></svg>`); };

const u = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, go = (c: string) => u(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 34"><path d="M12.5 11l6 6-6 6" fill="none" stroke="${c}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
const HEX = "polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)";
// 단추와 카드. 흐린 그림자 대신 아래쪽 두께(꿀이 고인 듯한 단)로 깊이를 준다. 누르면 그만큼 내려간다
export const UI_CSS = `
:root{--edge:#e3b30a;--rim:#eee5cc;--pan:0 0 0 1px var(--rim),0 4px 0 var(--rim)}
header .logo::before{content:'';width:34px;height:22px;margin-right:8px;background:${u(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 22"><path d="M9 1l8.2 4.900v9.900L9 21 .8 15.800V5.900z" fill="#191919"/><path d="M25 1l8.2 4.900v9.900L25 21l-8.2-5.200V5.900z" fill="#ffd83d"/></svg>`)} center/contain no-repeat}
.btn,.btn.gold{position:relative;min-height:60px;padding:8px 20px 12px;border-radius:16px;background:var(--y);box-shadow:inset 0 -4px 0 var(--edge);font-size:17.5px;transition:transform .08s,box-shadow .08s,background .15s}
.btn.dark,.end .btn.gold{background:var(--ink);color:#fff;box-shadow:inset 0 -4px 0 #000}
.btn.line,.btn.red,.box .btn.line,.box .btn.red,.sum .btn.line,.farm .btn.line{background:#fff;box-shadow:inset 0 0 0 1.500px #ddd4bb,inset 0 -4px 0 #e9e1ca}
.btn.mini{min-height:48px;padding:6px 16px 10px;border-radius:13px;font-size:15.500px}
.btn:active{transform:translateY(3px);box-shadow:inset 0 -1px 0 var(--edge)}.btn.dark:active,.end .btn.gold:active{box-shadow:inset 0 -1px 0 #000}.btn.line:active,.btn.red:active{box-shadow:inset 0 0 0 1.500px #ddd4bb}
a.btn:not(.line,.mini,.red){justify-content:space-between;text-align:left;padding:8px 14px 12px 22px}a.btn:not(.line,.mini,.red)::after{content:'';flex:none;width:30px;height:34px;margin-left:12px;background:var(--ink) ${go("#ffd83d")} center/contain no-repeat;clip-path:${HEX}}
a.btn.dark::after,.end a.btn.gold::after{background:var(--y) ${go("#191919")} center/contain no-repeat!important}
.cnt button{box-shadow:inset 0 0 0 1.500px #ddd4bb,inset 0 -4px 0 #e9e1ca;background:#fff;padding-bottom:4px}.cnt button:active{transform:translateY(3px)}
.areas a,.areas button{background:#fff;box-shadow:inset 0 0 0 1.500px #ddd4bb}.areas a[aria-current],.areas button[aria-pressed=true]{background:var(--ink);box-shadow:none}
.hx{display:grid;place-items:center;flex:none;width:46px;height:52px;background:var(--y);clip-path:${HEX}}.hx svg{width:25px;height:25px;fill:none;stroke:var(--ink);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.hx.k{background:var(--ink)}.hx.k svg{stroke:var(--y)}
.box,.farm>section,.facts li,.hooks li,.plan li,.safe,.sum,.deal,.hive,.why li,.lead{background:#fff;box-shadow:var(--pan)}.box .ok,.sum .ok{background:#faf7ec}.ok{background:#faf7ec}
.farm>.heart{background:var(--deep);box-shadow:0 4px 0 #f0d468}.gain,.mapsec{box-shadow:0 5px 0 #f0d468}.todo{box-shadow:0 5px 0 #f0d468}
.hero.main .shot img{height:115vw;object-position:50% 100%}.hero.main .shot::before{content:'';position:absolute;inset:0 0 40%;background:linear-gradient(rgba(255,255,255,.84) 66%,rgba(255,255,255,0))}
.two{gap:12px}.two a,.two a+a{padding:0;min-height:0;overflow:hidden;justify-content:flex-start;border-radius:22px;background:var(--y);box-shadow:0 5px 0 var(--edge)}.two a+a{background:#fff;box-shadow:0 0 0 1px var(--rim),0 5px 0 var(--rim)}.two a:active{transform:translateY(4px);box-shadow:0 1px 0 var(--edge)}
.two .pic{position:relative;opacity:1;display:block}.two .pic img{width:100%;aspect-ratio:16/10;object-fit:cover}.two .t{position:relative;display:block;opacity:1;padding:13px 46px 15px 16px}.two .t::after{content:'';position:absolute;right:12px;top:50%;width:28px;height:32px;margin-top:-16px;background:var(--ink) ${go("#ffd83d")} center/contain no-repeat;clip-path:${HEX}}.two .t span{display:block;opacity:1}
.jars{display:grid;grid-template-columns:1fr 1fr;gap:12px 12px}.jars li{overflow:hidden;border-radius:20px;background:#fff;box-shadow:var(--pan)}.jars img{width:100%;height:auto;aspect-ratio:3/4;object-fit:cover}.jars li>div{padding:14px 15px 17px}.jars b{font:800 21px/1.3 var(--big);letter-spacing:-.04em}.jars span{display:block;font-size:15.500px;line-height:1.45}
.card{background:#fff;border-radius:24px;overflow:hidden;box-shadow:0 0 0 1px var(--rim),0 5px 0 var(--rim);display:flex;flex-direction:column}.card .ph{border-radius:0}.card>b,.card>.sub{padding:0 18px}.card>b{margin-top:16px}.card>.chips{margin:0;padding:10px 18px 18px}
.why{gap:12px}.why li{display:grid;grid-template-columns:46px 1fr;gap:0 16px;padding:18px 18px 20px;border-radius:20px}.why li::before{display:none}.why li>div>span:first-child{display:block}.why b{margin:0 0 3px}
.why .nw{color:var(--sub);font-weight:400}.facts li{padding:20px}.facts .cmp{display:grid;grid-template-columns:auto 1fr;gap:7px 12px;align-items:center;margin:12px 0 10px;font-size:15px;line-height:1.3}.facts .cmp i{height:16px;border-radius:0 5px 5px 0;background:#d8d3c4}.facts .cmp i.on{background:var(--y)}
.gain ol{gap:20px}.gain li{display:grid;grid-template-columns:46px 1fr;gap:0 14px;padding:0;align-items:start}.gain li::before{display:none}.gain li b{line-height:1.35;margin-bottom:2px}
.marks{gap:18px}.marks li{padding-left:38px}.marks li.y::before{left:0;top:0;width:25px;height:28px;border:0;transform:none;background:var(--y) ${u(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 28"><path d="M7.5 14.300l3.6 3.6 6.6-7.3" fill="none" stroke="#191919" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`)} center/contain no-repeat;clip-path:${HEX}}.marks li:not(.y)::before{left:6px;top:8px}
.pick label{border-color:#ddd4bb;border-radius:16px;box-shadow:inset 0 -3px 0 #f3eddb}.pick label:has(:checked){border-width:2px;padding:9.500px 13.500px;background:#fff6c9;box-shadow:inset 0 -4px 0 #f3dc74}
.pick.sets{grid-template-columns:1fr 1fr;gap:12px}.pick.sets label{position:relative;flex-direction:column;align-items:center;justify-content:flex-end;gap:10px;padding:20px 10px 20px;text-align:center}.pick.sets input{position:absolute;left:13px;top:13px}.pick.sets .jw{height:92px;display:flex;align-items:flex-end}.pick.sets .jar{width:calc(76px*var(--s));height:calc(92px*var(--s))}.pick.sets b,.pick.sets small{display:block}.pick.sets small{font-size:15px}
input,textarea,select{border-color:#cfc7b2}
.call{background:#fff;border-radius:22px;box-shadow:var(--pan);padding:20px;display:grid;gap:16px}.seats{display:flex;flex-wrap:wrap;gap:5px}.seats i{width:25px;height:28px;clip-path:${HEX};background:#e9e2cd}.seats i.on{background:var(--ink)}
.lead{border-radius:20px}.lead .th{background:#e9e2cd;color:#6d6242}.hooks .n{color:#e9e2cd}.end .shot,.deal .s-gift{border-radius:22px}.deal{border-radius:24px}.deal .s-gift{border-radius:0}
@media (hover:hover){.btn:hover,.btn.gold:hover{background:#ffde5c}.btn.dark:hover,.end .btn.gold:hover{background:#333}.btn.line:hover,.btn.red:hover,.box .btn.line:hover{background:#fdfaf0}.two a:first-child:hover{background:#ffde5c}.two a+a:hover{background:#fdfaf0}.lead:hover{background:#fdfaf0}}
@media (min-width:481px){.hero.main .shot::before{display:none}.two .pic img{aspect-ratio:21/9}}
@media (min-width:481px) and (max-width:759px){.hero.main .shot img{height:340px}}
@media (min-width:760px){.hero.main .shot img{height:min(76vh,640px);object-position:50% 100%}.two{gap:20px}.two .t{padding:22px 70px 24px 26px}.two a b{font-size:26px}.two .t::after{right:24px;width:36px;height:41px;margin-top:-20px}.jars{grid-template-columns:repeat(4,1fr);gap:16px}.jars li>div{padding:18px 20px 22px}.why{grid-template-columns:1fr}.end a.btn{max-width:360px}}
.box .card{display:block;background:none;box-shadow:none;border-radius:0;overflow:visible}.box .card .ph{border-radius:16px}.box .card>b,.box .card>.sub{padding:0}.box .card>.chips{padding:10px 0 0}
.dots{display:grid;gap:8px;padding-left:18px;list-style:disc}.dots li::marker{color:#d9a400}details.box{display:block}details.box>summary{min-height:0;padding:2px 0}.hero.main .txt p{font-weight:700}
@media print{.box,.paper{box-shadow:none}}
`;
