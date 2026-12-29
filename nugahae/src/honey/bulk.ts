import { createHash } from "node:crypto";

// 행정안전부 인허가 자료(식품소분업 따위)에서 양봉장으로 보이는 상호만 고른다.
// 옮기는 것은 상호와 시·군·구뿐이다. 번지, 전화, 대표자는 화면(브라우저)에서부터 버린다.
export const BULK_SRC = "행정안전부 인허가 자료";
export const BULK_URL = "https://www.data.go.kr/data/15044972/fileData.do";
export type Pick = { id: string; name: string; area: string; city: string };

const YES = /양봉|벌꿀|꿀벌|토종꿀|토종벌|참꿀|숙성꿀|야생꿀|천연꿀|꿀농[장원]|꿀단지|벌농[장원]|벌통|(한봉|토봉)(농|원|장|영농|$)/;
const NO = /농협|축협|협회|협동조합|마트|유통|상사|물산|무역|식당|카페|커피|떡|빵|베이커리|치킨|호떡|푸드|식품|제과|홍삼|인삼|수산|정육|식육|고구마|사과|배즙|백화점|편의점|기자재|양봉사(?!랑)|봉침/;
// 상호가 사람 이름으로 시작하면 싣지 않는다(김○○벌꿀)
const PERSON = /^(김|이|박|최|정|강|조|윤|장|임|한|오|서|신|권|황|안|송|류|유|홍|전|고|문|양|손|배|백|허|남|심|노|하|곽|성|차|주|우|구|민|나|진|지|엄|채|원|천|방|공|현|함|변|염|여|추|도|소|석|선|설|마|길|연|위|표|명|기|반|라|왕|금|옥|육|인|맹|제|모|탁|국|어|은|편|용)[가-힣]{2}(의|네)?(자연|천연|토종|참|명품)?(벌꿀|꿀|양봉|꿀벌|토종|한봉|봉장)/;
// 위 규칙에 걸리지만 사람 이름이 아닌 흔한 말
const PLACE = /^(지리산|소백산|태백산|오대산|설악산|속리산|월악산|덕유산|가야산|계룡산|내장산|한라산|치악산|주왕산|팔공산|명지산|용문산|천마산|백운산|황매산|조계산|무등산|모악산|칠갑산|정직한|우리집|하늘빛|하늘땅|강원도|경기도|충청도|전라도|경상도|제주도|백두산|남도의|산들네|고향의|우리들|안동시|천안시|여주시|이천시|원주시|나주시|전주시|진주시)/;
const AREA: [RegExp, string][] = [[/^인천/, "인천"], [/^경기/, "경기"], [/^강원/, "강원"], [/^(충북|충청북)/, "충북"], [/^(충남|충청남)/, "충남"], [/^대전/, "대전"], [/^세종/, "세종"], [/^(전북|전라북)/, "전북"], [/^(전남|전라남|광주광역)/, "전남광주"], [/^(경북|경상북)/, "경북"], [/^대구/, "대구"], [/^(경남|경상남)/, "경남"], [/^부산/, "부산"], [/^울산/, "울산"], [/^제주/, "제주"]];

export const nameKey = (s: string) => s.replace(/[\s()[\]·.,&-]/g, "").toLowerCase();
export const tidy = (s: string) => s.replace(/[(（][^)）]*[)）]/g, " ").replace(/주식회사|유한회사|농업회사법인|농업법인|㈜|\s+/g, " ").replace(/\s+/g, " ").trim();
export function pickOne(raw: unknown, addr: unknown): Pick | null {
  const name = tidy(String(raw ?? "")), w = String(addr ?? "").trim().split(/\s+/), area = AREA.find(([r]) => r.test(w[0]))?.[1];
  if (!area || name.length < 2 || name.length > 24 || /[<>\d]{6,}|https?:/.test(name)) return null;
  const bare = name.replace(/\s/g, ""); if (!YES.test(bare) || NO.test(bare) || (PERSON.test(bare) && !PLACE.test(bare))) return null;
  const city = area === "세종" ? "세종시" : w[1] ?? ""; if (!/^[가-힣]{1,6}[시군구]$/.test(city)) return null;
  return { id: `g${createHash("sha256").update(`${nameKey(name)}|${area}|${city}`).digest("hex").slice(0, 20)}`, name, area, city };
}
export function pickAll(rows: unknown): Pick[] {
  const m = new Map<string, Pick>();
  if (Array.isArray(rows)) for (const r of rows.slice(0, 20000)) { const p = Array.isArray(r) ? pickOne(r[0], r[1]) : null; if (p) m.set(p.id, p); }
  return [...m.values()];
}

// 관리자 화면에서 파일을 읽는 부분. 수십 MB 라도 서버로 보내지 않고, 이름에 꿀·벌이 들어간 영업 중인 곳의 상호와 시·군·구만 남긴다
export const BULK_JS = `
document.querySelector('[data-bulk]')?.addEventListener('change',async e=>{const F=e.target.form,S=F.querySelector('[data-say]'),B=F.querySelector('button'),out=new Map();B.disabled=true;F.rows.value='';let all=0;S.textContent='파일을 읽고 있어요';await new Promise(r=>setTimeout(r,30));
try{for(const f of e.target.files){const u=new Uint8Array(await f.arrayBuffer());if(u[0]===80&&u[1]===75)throw 1;let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(u)}catch{t=new TextDecoder('euc-kr').decode(u)}
let H=null,row=[],v='',q=false;const end=()=>{row.push(v);v='';if(!H){const n=a=>row.findIndex(x=>a.includes(x.replace(/[\\s\\ufeff"]/g,'')));H={n:n(['사업장명','업소명','BPLC_NM','bplcNm','BPLCNM']),s:n(['영업상태명','영업상태구분명','SALS_STTS_NM','TRDSTATENM','trdStateNm']),r:n(['도로명주소','도로명전체주소','소재지도로명주소','ROAD_NM_ADDR','RDNWHLADDR']),j:n(['지번주소','소재지전체주소','소재지지번주소','LOTNO_ADDR','SITEWHLADDR'])};if(H.n<0||(H.r<0&&H.j<0))throw 2}else if(row.length>2){all++;const n=row[H.n]||'';if(/꿀|벌|봉/.test(n)&&(H.s<0||/영업|정상/.test(row[H.s])&&!/폐업|취소|말소/.test(row[H.s]))){const a=(row[H.r]||row[H.j]||'').trim().split(/\\s+/).slice(0,2).join(' ');out.set(n+a,[n,a])}}row=[]};
for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){v+=c;i++}else q=false}else v+=c}else if(c==='"')q=true;else if(c===',') {row.push(v);v=''}else if(c==='\\n')end();else if(c!=='\\r')v+=c}if(v||row.length)end()}
F.rows.value=JSON.stringify([...out.values()]);S.textContent=all.toLocaleString('ko-KR')+'곳을 읽어 이름에 꿀이나 벌이 들어간 '+out.size.toLocaleString('ko-KR')+'곳을 골랐어요. 아래를 누르면 양봉장만 다시 가려 넣어요.';B.disabled=!out.size}catch(x){S.textContent=x===1?'압축 파일이나 엑셀은 읽을 수 없어요. CSV 파일을 선택해 주세요.':x===2?'상호와 주소가 있는 인허가 자료가 아니에요. 다른 파일을 선택해 주세요.':'파일을 읽지 못했어요. 다시 받아 선택해 주세요.'}});
`;
