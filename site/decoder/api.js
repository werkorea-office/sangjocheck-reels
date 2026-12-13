import { NextResponse } from "next/server";
import { HALLS } from "@/data/funeralData";

// 부고 해석기 — 빈소가 적힌 줄만 받아 전국 장례식장 목록과 맞춘다(문자 전체는 받지 않음, 저장 안 함)
const norm = (s) => String(s || "").replace(/\s|\(.*?\)|[·.\-]/g, "");
let IDX = null;
function idx() {
  if (IDX) return IDX;
  IDX = new Map();
  for (const [slug, list] of Object.entries(HALLS)) list.forEach((h, i) => {
    const k = norm(h[0]);
    if (k.length < 4) return;
    if (!IDX.has(k)) IDX.set(k, []);
    IDX.get(k).push({ id: slug + "-" + (i + 1), name: h[0], addr: h[1], phone: h[4] || "" });
  });
  return IDX;
}
export async function POST(request) {
  const b = await request.json().catch(() => ({}));
  const lines = (Array.isArray(b.lines) ? b.lines : []).slice(0, 6).map((l) => norm(String(l).slice(0, 120)));
  let best = null;
  for (const [k, list] of idx()) {
    if (lines.some((l) => l.includes(k)) && (!best || k.length > best[0].length)) best = [k, list];
  }
  if (!best || best[1].length !== 1) return NextResponse.json({ hall: null, many: best ? best[1].length : 0 });
  return NextResponse.json({ hall: best[1][0] });
}
