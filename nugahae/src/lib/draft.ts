// 신청표 초안: 만들기 화면 ↔ 서버가 함께 쓰는 형식. 서버는 반드시 이 스키마로 다시 검증한다.
import { z } from "zod";
import { genreOf, type GenreKey } from "./genres";
import type { ParseResult } from "./parse/koreanSchedule";

const isoKst = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+09:00$/);

export const SlotDraft = z.object({
  label: z.string().trim().min(1, "칸 이름을 써 주세요").max(30),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
  timeText: z.string().trim().max(20).nullable().default(null),
  capacity: z.number().int().min(1).max(200).nullable(),
});
export type SlotDraft = z.infer<typeof SlotDraft>;

export const SheetDraft = z
  .object({
    mode: z.enum(["claim", "attend", "choose"]),
    genre: z.enum(["church", "family", "club", "school", "welfare", "free"]),
    title: z.string().trim().min(1, "제목을 써 주세요").max(40),
    creatorName: z.string().trim().max(12, "만든 분 이름은 12자까지예요").nullable().default(null),
    memo: z.string().trim().max(200).nullable().default(null),
    location: z.string().trim().max(40).nullable().default(null),
    startsAt: isoKst.nullable().default(null),
    deadlineAt: isoKst.nullable().default(null),
    multiSelect: z.boolean(),
    askPhone4: z.boolean(),
    waitlist: z.boolean(),
    hideNames: z.boolean().default(false),
    slots: z.array(SlotDraft).min(1, "칸이 하나 이상 있어야 해요").max(50, "칸은 50개까지 만들 수 있어요"),
    sourceText: z.string().max(200).nullable().default(null),
    ref: z.string().regex(/^[A-Za-z0-9]{10}$/).nullable().default(null),
    groupSlug: z.string().regex(/^[A-Za-z0-9]{10}$/).nullable().default(null),
  })
  .superRefine((d, ctx) => {
    if (d.mode === "attend" && d.slots.length !== 2)
      ctx.addIssue({ code: "custom", message: "참석 신청표는 [참석] [불참] 두 칸이에요", path: ["slots"] });
    if (d.mode === "choose" && d.slots.length < 2)
      ctx.addIssue({ code: "custom", message: "정하기는 보기가 두 개 이상 있어야 해요", path: ["slots"] });
    const labels = d.slots.map((s) => s.label);
    if (new Set(labels).size !== labels.length)
      ctx.addIssue({ code: "custom", message: "같은 이름의 칸이 있어요", path: ["slots"] });
  });
export type SheetDraft = z.infer<typeof SheetDraft>;

export const ATTEND_SLOTS: SlotDraft[] = [
  { label: "참석", date: null, timeText: null, capacity: null },
  { label: "불참", date: null, timeText: null, capacity: null },
];

/** 모드를 바꿀 때 칸을 그 모드에 맞게 정리 */
export function slotsForMode(mode: SheetDraft["mode"], current: SlotDraft[]): SlotDraft[] {
  if (mode === "attend") return ATTEND_SLOTS;
  const base = current.filter((s) => !(s.label === "참석" || s.label === "불참"));
  const list = base.length ? base : [{ label: "", date: null, timeText: null, capacity: null }];
  return list.map((s) => ({ ...s, capacity: mode === "choose" ? null : (s.capacity ?? 1) }));
}

/** 파서 결과 → 초안 */
export function draftFromParse(p: ParseResult, chosenGenre: GenreKey | null, sourceText: string): SheetDraft {
  const genre = chosenGenre ?? (p.genre as GenreKey);
  const mode = p.kind;
  let slots: SlotDraft[];
  if (mode === "attend") slots = ATTEND_SLOTS;
  else if (mode === "choose")
    slots = (p.options.length ? p.options : [{ label: "" }, { label: "" }]).map((o) => ({
      label: o.label,
      date: o.date ?? null,
      timeText: null,
      capacity: null,
    }));
  else
    slots = p.slots.map((s) => ({ label: s.label, date: s.date ?? null, timeText: null, capacity: s.limit }));
  return {
    mode,
    genre,
    title: p.title,
    creatorName: null,
    memo: p.memo,
    location: p.location,
    startsAt: p.startsAt,
    deadlineAt: null,
    multiSelect: mode !== "attend",
    askPhone4: genreOf(genre).askPhone4,
    waitlist: true,
    hideNames: false,
    slots,
    sourceText: sourceText.slice(0, 200) || null,
    ref: null,
    groupSlug: null,
  };
}
