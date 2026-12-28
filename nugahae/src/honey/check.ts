import "server-only";
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

// 농가를 확인하는 도구: 서류 속 사실끼리 맞춰 보기, 국세청 조회, 계좌번호 잠그기
export type Mark = { ok: boolean | null; name: string; text: string }; // null = 아직 모름

// 양봉산업법 시행규칙 제5조 4항: 등록번호는 시·군·구 이름, 꿀벌 종류, 일련번호를 이어 붙인 고유번호다
export function autoMarks(f: { regno: string; place: string; hives: number; twins: number }): Mark[] {
  const root = (f.place.split(/\s+/).filter((x) => /[시군구]$/.test(x)).pop() ?? f.place.split(/\s+/).pop() ?? "").replace(/(특별자치시|광역시|시|군|구)$/, ""), no = f.regno.replace(/\s/g, "");
  return [
    { ok: !!root && no.includes(root), name: "등록번호와 지역", text: no.includes(root) && root ? `등록번호에 "${root}"이 있습니다` : `등록번호에 "${root || f.place}"이 없습니다. 등록증과 다시 견주어 보세요` },
    { ok: f.hives >= 30 ? true : f.hives >= 10 ? null : false, name: "벌통 수", text: f.hives >= 30 ? `${f.hives}통. 등록 기준(30통)을 넘습니다` : f.hives >= 10 ? `${f.hives}통. 토종벌이라야 등록 대상입니다. 벌 종류를 물어보세요` : "등록 기준(토종벌 10통)에 못 미칩니다" },
    { ok: !f.twins, name: "번호 겹침", text: f.twins ? `같은 등록번호를 쓴 농가가 ${f.twins}곳 더 있습니다` : "같은 번호를 쓴 다른 농가가 없습니다" },
  ];
}

export const bizOk = (n: string) => { const d = [...n].map(Number), w = [1, 3, 7, 1, 3, 7, 1, 3, 5]; if (!/^\d{10}$/.test(n)) return false; const s = w.reduce((a, x, i) => a + x * d[i], 0) + Math.floor((d[8] * 5) / 10); return (10 - (s % 10)) % 10 === d[9]; };
// 국세청 사업자 상태 조회(공공데이터포털 15081808). 열쇠(DATA_GO_KR_KEY)가 없거나 응답이 없으면 "" 을 준다. 없는 답을 지어내지 않는다
export async function ntsState(biz: string) {
  const key = process.env.DATA_GO_KR_KEY; if (!key) return "";
  try {
    const r = await fetch(`https://api.odcloud.kr/api/nts-businessman/v1/status?serviceKey=${encodeURIComponent(key)}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ b_no: [biz] }), signal: AbortSignal.timeout(6000) });
    if (!r.ok) return ""; const x = (await r.json())?.data?.[0]; return String(x?.b_stt || (x?.tax_type ? "국세청에 없는 번호" : "")).slice(0, 40);
  } catch { return ""; }
}

// 계좌번호는 잠가서 넣는다. 열쇠는 자료 창고 밖(환경변수)에만 있다
let box: Buffer | undefined;
const lock = () => (box ??= scryptSync(process.env.HONEY_KEY || process.env.CRON_SECRET || process.env.DATABASE_URL || "", "honey-account", 32));
export function seal(s: string) { const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", lock(), iv), e = Buffer.concat([c.update(s, "utf8"), c.final()]); return Buffer.concat([iv, c.getAuthTag(), e]).toString("base64"); }
export function open(v: unknown) { try { const b = Buffer.from(String(v), "base64"), d = createDecipheriv("aes-256-gcm", lock(), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8"); } catch { return ""; } }
