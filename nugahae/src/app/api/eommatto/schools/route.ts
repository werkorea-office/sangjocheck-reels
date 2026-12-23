import { NextResponse, type NextRequest } from "next/server";
import { cached, neis } from "@/lib/eommatto/neis";
import { fail } from "@/lib/server/http";

// 학교 이름 찾기: ?q=연수초&r=M10
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").replace(/\s+/g, "");
  const r = req.nextUrl.searchParams.get("r") ?? "";
  if (!/^[가-힣A-Za-z0-9·]{2,20}$/.test(q) || !/^([A-Z]\d{2})?$/.test(r)) return fail(400, "INVALID", "학교 이름을 두 글자 이상 적어 주세요.");
  try {
    const { total, rows } = await neis("schoolInfo", { SCHUL_NM: q, ...(r ? { ATPT_OFCDC_SC_CODE: r } : {}) });
    const list = rows
      .map((x) => ({ o: String(x.ATPT_OFCDC_SC_CODE), c: String(x.SD_SCHUL_CODE), n: String(x.SCHUL_NM), a: String(x.ORG_RDNMA ?? x.LCTN_SC_NM ?? "").split(" ").slice(0, 3).join(" ") }))
      .sort((a, b) => a.n.length - b.n.length);
    return NextResponse.json({ total, list }, { headers: cached(604800) });
  } catch (e) {
    console.error("eommatto schools", String(e).slice(0, 200));
    return fail(502, "NEIS", "학교 자료를 불러오지 못했어요. 잠시 뒤 다시 해 주세요.");
  }
}
