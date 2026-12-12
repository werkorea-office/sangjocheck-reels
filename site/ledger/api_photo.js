import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureLedger, allow, aiDaily, clientIp, cleanRows } from "@/lib/ledger";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const bad = (m, s = 400) => NextResponse.json({ error: m }, { status: s });

const PROMPT = `이 사진은 한국 장례식장의 방명록 또는 부의금(조의금) 장부입니다. 사진에 적힌 줄을 위에서 아래 순서대로 읽어 주세요.
규칙:
- 줄마다 name(이름), relation(관계·소속·단체, 없으면 빈칸), amount(금액, 숫자만. "5만"은 50000, "십만원"은 100000. 없으면 null), uncertain(글씨가 흐리거나 확실하지 않으면 true)을 씁니다.
- 못 읽는 글자는 추측해서 채우지 말고 읽은 만큼만 쓰고 uncertain을 true로 하세요.
- 전화번호, 계좌번호, 주소는 옮기지 마세요.
- 표의 제목 줄, 합계 줄, 빈 줄은 빼세요.
- 방명록·부의금 장부가 아닌 사진이면 {"ok": false}만 답하세요.
JSON 하나만 답하세요. 형식:
{"ok": true, "rows": [{"name": "홍길동", "relation": "○○회사", "amount": 50000, "uncertain": false}]}`;

// 종이 장부 사진 한 장 → 줄 목록. 사진과 결과는 저장하지 않는다(상주가 확인 후 장부에 반영).
export async function POST(request) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return bad("사진으로 읽기는 준비 중입니다. 지금은 직접 입력해 주세요.", 503);
  await ensureLedger();
  const b = await request.json().catch(() => ({}));
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(b.image || ""));
  if (!m || b.image.length > 3000000) return bad("사진을 다시 골라 주세요.");
  const [l] = await prisma.$queryRawUnsafe("SELECT 1 FROM bugo_ledger WHERE token=$1", String(b.token || ""));
  if (!l) return bad("장부를 찾을 수 없습니다.", 404);
  if (!(await allow([[`ph:${b.token}`, 86400, 40], [`ph:${clientIp(request.headers)}`, 86400, 60]]))) return bad("사진 읽기는 하루 40장까지입니다. 나머지는 내일 이어서 해 주세요.", 429);
  if (!(await aiDaily(Number(process.env.AI_DAILY_CAP || 300)))) return bad("오늘 사진 읽기 사용량이 많아 잠시 멈췄습니다. 내일 다시 해 주세요.", 429);
  let text = "";
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: process.env.AI_VISION_MODEL || "claude-haiku-5-5", max_tokens: 4000, messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: m[1], data: m[2] } }, { type: "text", text: PROMPT }] }] }),
      signal: AbortSignal.timeout(45000),
    });
    if (!r.ok) return bad("사진을 읽지 못했습니다. 잠시 후 다시 해 주세요.", 502);
    const j = await r.json();
    text = (j.content || []).filter((c) => c.type === "text").map((c) => c.text || "").join("");
  } catch { return bad("사진을 읽는 데 시간이 너무 걸렸습니다. 다시 해 주세요.", 504); }
  let v = null;
  try { v = JSON.parse((text.match(/\{[\s\S]*\}/) || [""])[0]); } catch {}
  if (v && v.ok === false) return bad("방명록이나 부의금 장부 사진이 아닌 것 같습니다. 장부 전체가 보이게 다시 찍어 주세요.", 422);
  const rows = cleanRows(v?.rows).slice(0, 80);
  if (!rows.length) return bad("줄을 찾지 못했습니다. 밝은 곳에서 장부 한 면이 꽉 차게 다시 찍어 주세요.", 422);
  return NextResponse.json({ rows });
}
