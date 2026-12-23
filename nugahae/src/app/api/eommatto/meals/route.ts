import { NextResponse, type NextRequest } from "next/server";
import { cached, dishes, neis } from "@/lib/eommatto/neis";
import { fail } from "@/lib/server/http";

// 한 주 점심 급식: ?o=M10&c=8021067&from=20261221 (월요일)
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const o = p.get("o") ?? "", c = p.get("c") ?? "", from = p.get("from") ?? "";
  if (!/^[A-Z]\d{2}$/.test(o) || !/^\d{7}$/.test(c) || !/^20\d{6}$/.test(from)) return fail(400, "INVALID", "학교를 다시 골라 주세요.");
  const start = Date.UTC(+from.slice(0, 4), +from.slice(4, 6) - 1, +from.slice(6));
  if (Math.abs(start - Date.now()) > 60 * 864e5) return fail(400, "INVALID", "가까운 날짜만 볼 수 있어요.");
  const to = new Date(start + 4 * 864e5).toISOString().slice(0, 10).replaceAll("-", "");
  try {
    const { rows } = await neis("mealServiceDietInfo", { ATPT_OFCDC_SC_CODE: o, SD_SCHUL_CODE: c, MMEAL_SC_CODE: "2", MLSV_FROM_YMD: from, MLSV_TO_YMD: to });
    const days: Record<string, string[]> = {};
    for (const x of rows) days[String(x.MLSV_YMD)] = dishes(String(x.DDISH_NM ?? ""));
    return NextResponse.json({ days }, { headers: cached(10800) });
  } catch (e) {
    console.error("eommatto meals", String(e).slice(0, 200));
    return fail(502, "NEIS", "급식표를 불러오지 못했어요.");
  }
}
