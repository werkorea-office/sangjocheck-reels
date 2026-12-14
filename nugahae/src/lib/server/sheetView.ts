import "server-only";
import { sql } from "./db";

export interface SlotView { id: string; label: string; capacity: number | null; date: string | null; confirmed: string[]; waitlist: string[]; swap: string[] }
export interface SheetView {
  id: string; title: string; creatorName: string | null; memo: string | null; location: string | null;
  startsAt: string | null; deadlineAt: string | null; mode: "claim" | "attend" | "choose"; genre: string;
  multiSelect: boolean; askPhone4: boolean; waitlist: boolean; closed: boolean; decidedSlotId: string | null;
  slots: SlotView[]; me: { name: string | null; slotIds: string[]; swapSlotIds: string[] };
}

export async function loadSheet(slug: string, device: string | null): Promise<SheetView | null> {
  const [s] = await sql<{
    id: string; title: string; creator_name: string | null; memo: string | null; location: string | null; starts_at: Date | null;
    decided_slot_id: string | null; deadline_at: Date | null; mode: SheetView["mode"]; genre: string; multi_select: boolean;
    ask_phone4: boolean; waitlist: boolean; hide_names: boolean; closed: boolean;
  }[]>`select id, title, creator_name, decided_slot_id, memo, location, starts_at, deadline_at, mode, genre, multi_select, ask_phone4, waitlist, hide_names,
        sheet_is_closed(sheets) as closed from sheets where slug = ${slug}`;
  if (!s) return null;
  const slots = await sql<{ id: string; label: string; capacity: number | null; date: string | null }[]>`
    select id, label, capacity, to_char(slot_date, 'YYYY-MM-DD') as date from slots where sheet_id = ${s.id} order by position`;
  const ups = await sql<{ slot_id: string; name: string; status: string; device_id: string; swap: boolean }[]>`
    select slot_id, name, status, device_id, swap from signups where sheet_id = ${s.id} order by created_at, id`;
  if (device) {
    await sql`insert into sheet_views (sheet_id, device_id, day) values (${s.id}, ${device}, (now() at time zone 'Asia/Seoul')::date)
              on conflict do nothing`;
  }
  const mine = ups.filter((u) => u.device_id === device);
  const myName = mine[0]?.name ?? null;
  const shown = (n: string) => (s.hide_names && n !== myName ? "신청 완료" : n);
  const iso = (d: Date | null) => (d ? d.toISOString() : null);
  return {
    id: s.id, title: s.title, creatorName: s.creator_name, memo: s.memo, location: s.location, startsAt: iso(s.starts_at), deadlineAt: iso(s.deadline_at),
    mode: s.mode, genre: s.genre, multiSelect: s.multi_select, askPhone4: s.ask_phone4, waitlist: s.waitlist, closed: s.closed, decidedSlotId: s.decided_slot_id,
    slots: slots.map((sl) => ({
      ...sl,
      confirmed: ups.filter((u) => u.slot_id === sl.id && u.status === "confirmed").map((u) => shown(u.name)),
      waitlist: ups.filter((u) => u.slot_id === sl.id && u.status === "waitlist").map((u) => shown(u.name)),
      swap: ups.filter((u) => u.slot_id === sl.id && u.status === "confirmed" && u.swap).map((u) => shown(u.name)),
    })),
    me: { name: mine[0]?.name ?? null, slotIds: mine.map((u) => u.slot_id), swapSlotIds: mine.filter((u) => u.swap).map((u) => u.slot_id) },
  };
}

/** 링크 미리보기용 요약 */
export async function sheetSummary(slug: string) {
  if (!/^[A-Za-z0-9]{10}$/.test(slug)) return null;
  const [s] = await sql<{ title: string; creator_name: string | null; genre: string; closed: boolean; cap: number; filled: number; unlimited: number }[]>`
    select s.title, s.creator_name, s.genre, sheet_is_closed(s) as closed,
      coalesce((select sum(capacity) from slots where sheet_id = s.id), 0)::int as cap,
      (select count(*) from slots where sheet_id = s.id and capacity is null)::int as unlimited,
      (select count(*) from signups where sheet_id = s.id and status = 'confirmed')::int as filled
    from sheets s where s.slug = ${slug}`;
  if (!s) return null;
  const left = Math.max(0, s.cap - s.filled);
  const status = s.closed ? "신청이 마감됐어요" : s.cap > 0 ? (left ? `빈자리 ${left}칸 남았어요` : "모두 찼어요 · 대기 신청 가능") : `${s.filled}명 응답`;
  return { title: s.title, creatorName: s.creator_name, genre: s.genre, status };
}

export const OG_IMAGE: Record<string, string> = {
  church: "kitchen", family: "kimjang", club: "board", school: "phone", welfare: "kitchen", free: "board",
};
