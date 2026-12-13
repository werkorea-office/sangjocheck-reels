import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { draftFromParse } from "@/lib/draft";
import { parseKoreanSchedule } from "@/lib/parse/koreanSchedule";
import { getDeviceId } from "@/lib/server/device";
import { fail, noDevice, tooMany } from "@/lib/server/http";
import { allow, clientIp } from "@/lib/server/rateLimit";

const Body = z.object({
  text: z.string().trim().min(1).max(200),
  genre: z.enum(["church", "family", "club", "school", "welfare", "free"]).nullable().default(null),
});

export async function POST(req: NextRequest) {
  const device = await getDeviceId();
  if (!device) return noDevice();
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail(400, "INVALID", "한 줄 내용을 200자 이내로 써 주세요.");
  const ip = clientIp(req.headers);
  if (!(await allow([
    { key: `dev:${device}:parse`, windowSeconds: 86400, max: 60 },
    { key: `ip:${ip}:parse`, windowSeconds: 86400, max: 200 },
  ]))) return tooMany();

  // 1단계 출시: 규칙 파서만 사용(AI 키 연결은 설정 후 같은 자리에서 보강)
  const parsed = parseKoreanSchedule(body.data.text);
  const draft = draftFromParse(parsed, body.data.genre, body.data.text);
  return NextResponse.json({ draft, ambiguities: parsed.ambiguities, complete: parsed.complete });
}
