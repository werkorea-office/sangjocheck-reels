import { NextResponse, type NextRequest } from "next/server";
import { PHOTO_PROMPT, isJpeg, parsePhoto } from "@/lib/eommatto/photo";
import { fail } from "@/lib/server/http";
import { allow, clientIp } from "@/lib/server/rateLimit";

export const maxDuration = 45;
const MAX = 2_500_000;
const DAY = 86400;

// 냉장고·장 본 것·영수증 사진 한 장 → 재료 목록. 사진은 저장하지 않는다. 한 사람 하루 3장, 전체 하루 1,000장.
export async function POST(req: NextRequest) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return fail(503, "NO_AI", "지금은 사진을 읽을 수 없어요. 재료를 적거나 골라 주세요.");
  const id = req.headers.get("x-em-id") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(id) || req.headers.get("content-type") !== "image/jpeg" || Number(req.headers.get("content-length") ?? 0) > MAX)
    return fail(400, "INVALID", "사진을 다시 골라 주세요.");
  const img = new Uint8Array(await req.arrayBuffer());
  if (!isJpeg(img) || img.length > MAX) return fail(400, "INVALID", "사진을 다시 골라 주세요.");

  if (!(await allow([
    { key: `em:dev:${id}:photo`, windowSeconds: DAY, max: 3 },
    { key: `em:ip:${clientIp(req.headers)}:photo`, windowSeconds: DAY, max: 60 },
  ]))) return fail(429, "RATE_LIMITED", "사진은 하루 3장까지 읽어 드려요. 재료를 적거나 골라 주시면 바로 짜 드려요.");
  if (!(await allow([{ key: "em:all:photo", windowSeconds: DAY, max: Number(process.env.EOMMATTO_PHOTO_CAP ?? 1000) }])))
    return fail(429, "DAILY_CAP", "오늘은 사진을 읽는 분이 많아 마감됐어요. 재료를 적거나 골라 주시면 바로 짜 드려요.");

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: "claude-haiku-5-5",
        // 생각하는 분량도 max_tokens에 들어간다. 작으면 목록이 중간에 잘린다.
        max_tokens: 4000,
        output_config: { effort: "low" },
        messages: [{ role: "user", content: [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: Buffer.from(img).toString("base64") } },
          { type: "text", text: PHOTO_PROMPT },
        ] }],
      }),
      signal: AbortSignal.timeout(35_000),
    });
    if (!r.ok) {
      console.error("eommatto photo upstream", r.status, (await r.text()).slice(0, 300));
      return fail(502, `AI_ERROR_${r.status}`, "사진을 읽지 못했어요. 재료를 적거나 골라 주세요.");
    }
    const j = (await r.json()) as { content?: { type: string; text?: string }[]; stop_reason?: string; usage?: { input_tokens: number; output_tokens: number } };
    console.info("eommatto photo usage", j.usage?.input_tokens, j.usage?.output_tokens, j.stop_reason);
    const v = parsePhoto((j.content ?? []).map((c) => c.text ?? "").join(""));
    return v ? NextResponse.json({ ...v, used: [j.usage?.input_tokens ?? 0, j.usage?.output_tokens ?? 0] }) : fail(422, `UNREADABLE_${j.stop_reason}`, "재료를 읽지 못했어요. 더 밝게, 한 칸씩 가까이 찍어 주세요.");
  } catch (e) {
    console.error("eommatto photo", String(e).slice(0, 200));
    return fail(504, "AI_TIMEOUT", "사진을 읽는 데 시간이 너무 걸렸어요. 다시 해 보시거나 재료를 적어 주세요.");
  }
}
