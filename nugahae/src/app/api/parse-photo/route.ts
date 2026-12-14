import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { VISION_PROMPT, draftFromVision, parseVisionText } from "@/lib/photo/fromVision";
import { sql } from "@/lib/server/db";
import { getDeviceId } from "@/lib/server/device";
import { fail, noDevice, tooMany } from "@/lib/server/http";
import { allow, clientIp } from "@/lib/server/rateLimit";

// 사진 한 장 → 신청표 초안. 사진은 저장하지 않고 AI에 한 번 보낸 뒤 버린다.
const Body = z.object({
  image: z.string().regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/).max(3_000_000, "사진이 너무 커요"),
  genre: z.enum(["church", "family", "club", "school", "welfare", "free"]).nullable().default(null),
});

export async function POST(req: NextRequest) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return fail(503, "NO_AI", "사진으로 만들기는 아직 준비 중이에요. 한 줄로 써 주시면 바로 만들어 드려요.");
  const device = await getDeviceId();
  if (!device) return noDevice();
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail(400, "INVALID", "사진을 다시 골라 주세요.");
  const ip = clientIp(req.headers);
  if (!(await allow([
    { key: `dev:${device}:photo`, windowSeconds: 86400, max: 5 },
    { key: `ip:${ip}:photo`, windowSeconds: 86400, max: 20 },
  ]))) return fail(429, "RATE_LIMITED", "사진으로 만들기는 하루 5번까지예요. 한 줄로 써 주셔도 돼요.");
  const [cap] = await sql<{ ok: boolean }[]>`select consume_ai_daily(5, ${Number(process.env.AI_DAILY_CAP ?? 500)}) as ok`;
  if (!cap.ok) return tooMany();

  const [, mediaType, data] = /^data:(image\/[a-z]+);base64,(.+)$/.exec(b.data.image)!;
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  let text = "";
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: process.env.AI_VISION_MODEL ?? "claude-haiku-5-5",
        max_tokens: 1500,
        messages: [{ role: "user", content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data } },
          { type: "text", text: VISION_PROMPT(today) },
        ] }],
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!r.ok) { console.error("parse-photo upstream", r.status, (await r.text()).slice(0, 300)); return fail(502, `AI_ERROR_${r.status}`, "사진을 읽지 못했어요. 잠시 후 다시 해 보시거나 한 줄로 써 주세요."); }
    const j = (await r.json()) as { content?: Array<{ type: string; text?: string }> };
    text = (j.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join("");
  } catch {
    return fail(504, "AI_TIMEOUT", "사진을 읽는 데 시간이 너무 걸렸어요. 다시 해 보시거나 한 줄로 써 주세요.");
  }
  const v = parseVisionText(text);
  if (v && !v.ok) return fail(422, "NOT_ROSTER", "당번표나 명단 사진이 아닌 것 같아요. 칸이 보이게 다시 찍어 주세요.");
  const draft = v ? draftFromVision(v, b.data.genre) : null;
  if (!draft) return fail(422, "UNREADABLE", "칸을 찾지 못했어요. 표 전체가 보이게 밝은 곳에서 다시 찍어 주세요.");
  return NextResponse.json({ draft, ambiguities: [], complete: true });
}
