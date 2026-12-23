// 나이스 교육정보 개방 포털(open.neis.go.kr) 학교·급식 자료. 인증키(NEIS_KEY)가 없으면 한 번에 5건만 온다.
const BASE = "https://open.neis.go.kr/hub/";
type Row = Record<string, string | number | null>;

export async function neis(name: "schoolInfo" | "mealServiceDietInfo", params: Record<string, string>) {
  const q = new URLSearchParams({ Type: "json", pIndex: "1", pSize: "100", ...params });
  if (process.env.NEIS_KEY) q.set("KEY", process.env.NEIS_KEY);
  const r = await fetch(`${BASE}${name}?${q}`, { signal: AbortSignal.timeout(9_000), cache: "no-store" });
  if (!r.ok) throw new Error(`neis ${r.status}`);
  return parseNeis(await r.json(), name);
}

export function parseNeis(j: unknown, name: string): { total: number; rows: Row[] } {
  const o = j as Record<string, unknown> & { RESULT?: { CODE?: string } };
  const body = o[name] as [{ head: [{ list_total_count: number }, unknown] }, { row: Row[] }] | undefined;
  if (body) return { total: body[0].head[0].list_total_count, rows: body[1].row };
  if (o.RESULT?.CODE === "INFO-200") return { total: 0, rows: [] }; // 해당 자료 없음
  throw new Error(`neis ${o.RESULT?.CODE ?? "format"}`);
}

/** "오향장육 (5.6.10.13)<br/>우유 (2)" → ["오향장육"] */
export function dishes(s: string): string[] {
  return s.split(/<br\s*\/?>/i)
    .map((x) => x.replace(/\((?:[\d.\s]*|GAP|자율)\)/g, "").replace(/[*#@★☆◆●]+/g, "").replace(/(?:\d+\.)+\d*\s*$/, "").replace(/\s+/g, " ").trim().slice(0, 30))
    .filter((x) => x && !/^(우유|흰죽|흰우유|백우유)$/.test(x));
}

export const cached = (sMaxage: number) => ({ "Cache-Control": `public, max-age=300, s-maxage=${sMaxage}, stale-while-revalidate=86400` });
