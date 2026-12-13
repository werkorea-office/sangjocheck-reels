// 사진 인식 결과(JSON) → 신청표 초안. AI 응답은 믿지 않고 여기서 다시 검증·정리한다.
import { z } from "zod";
import { ATTEND_SLOTS, type SheetDraft } from "@/lib/draft";
import { genreOf, type GenreKey } from "@/lib/genres";

export const VisionResult = z.object({
  ok: z.boolean(),
  reason: z.string().max(200).optional(),
  title: z.string().max(60).optional(),
  mode: z.enum(["claim", "attend", "choose"]).optional(),
  genre: z.enum(["church", "family", "club", "school", "welfare", "free"]).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  time: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  location: z.string().max(60).nullable().optional(),
  memo: z.string().max(300).nullable().optional(),
  slots: z.array(z.object({ label: z.string().min(1).max(60), capacity: z.number().int().min(1).max(200).nullable() })).max(80).optional(),
});
export type VisionResult = z.infer<typeof VisionResult>;

/** AI 응답 문자열에서 JSON만 꺼내 검증 */
export function parseVisionText(text: string): VisionResult | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const r = VisionResult.safeParse(JSON.parse(m[0]));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

export function draftFromVision(v: VisionResult, chosen: GenreKey | null): SheetDraft | null {
  if (!v.ok) return null;
  const mode = v.mode ?? "claim";
  const genre = chosen ?? v.genre ?? "free";
  const seen = new Set<string>();
  const raw = (v.slots ?? [])
    .map((s) => ({ label: s.label.replace(/\s+/g, " ").trim().slice(0, 30), capacity: s.capacity }))
    .filter((s) => s.label && !seen.has(s.label) && seen.add(s.label))
    .slice(0, 50);
  let slots;
  if (mode === "attend") slots = ATTEND_SLOTS;
  else {
    if (raw.length < (mode === "choose" ? 2 : 1)) return null;
    slots = raw.map((s) => ({ label: s.label, date: null, timeText: null, capacity: mode === "choose" ? null : (s.capacity ?? 1) }));
  }
  const startsAt = v.date ? `${v.date}T${v.time ?? "00:00"}:00+09:00` : null;
  return {
    mode, genre,
    title: (v.title ?? "봉사 신청표").replace(/\s+/g, " ").trim().slice(0, 40) || "봉사 신청표",
    creatorName: null,
    memo: v.memo ? v.memo.slice(0, 200) : null,
    location: v.location ? v.location.slice(0, 40) : null,
    startsAt: v.time ? startsAt : null,
    deadlineAt: null,
    multiSelect: mode !== "attend",
    askPhone4: genreOf(genre).askPhone4,
    waitlist: true,
    hideNames: false,
    slots,
    sourceText: "사진으로 만듦",
    ref: null,
    groupSlug: null,
  };
}

export const VISION_PROMPT = (today: string) => `이 사진은 한국 교회·모임·학교·복지관 등에서 쓰는 당번표, 봉사 명단, 주보, 공지문입니다.
사진에서 "사람들이 나눠 맡을 칸(역할·날짜·시간대)"과 "칸마다 필요한 인원"을 읽어 신청표로 바꿔 주세요.
규칙:
- 사람 이름, 전화번호, 계좌번호 등 개인정보는 절대 옮기지 마세요. 칸 이름과 인원만 씁니다.
- 병명·진료 내용은 쓰지 마세요.
- 인원이 적혀 있지 않으면 칸에 이미 적힌 이름 수나 빈칸 수로 추정하고, 알 수 없으면 1로 하세요.
- 같은 역할이 날짜별로 반복되면 "12/13 주방"처럼 날짜를 붙인 칸으로 나누세요(최대 50칸).
- 참석/불참만 묻는 공지면 mode를 "attend", 여러 보기 중 고르는 것이면 "choose", 그 외는 "claim".
- 오늘은 ${today}(한국 시간)입니다. 날짜는 YYYY-MM-DD, 시간은 HH:MM(24시간)으로.
- 당번표·명단이 아닌 사진이면 {"ok": false, "reason": "이유"}만 답하세요.
JSON 하나만 답하세요. 형식:
{"ok": true, "title": "...", "mode": "claim", "genre": "church|family|club|school|welfare|free", "date": null, "time": null, "location": null, "memo": null, "slots": [{"label": "주방 봉사", "capacity": 4}]}`;
