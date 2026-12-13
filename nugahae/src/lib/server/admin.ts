import "server-only";
import { sql } from "./db";
import { tokenMatches } from "./ids";
import { allow, clientIp } from "./rateLimit";

/** 관리 토큰 확인. 맞으면 신청표 id, 틀리면 null(틀린 시도는 IP당 10회/10분 제한) */
export async function adminSheet(req: Request, slug: string): Promise<{ id: string } | "limited" | null> {
  const token = req.headers.get("x-admin-token") ?? "";
  const [s] = await sql<{ id: string; admin_token_hash: string }[]>`select id, admin_token_hash from sheets where slug = ${slug}`;
  if (s && token && tokenMatches(token, s.admin_token_hash)) return { id: s.id };
  const ok = await allow([{ key: `ip:${clientIp(req.headers)}:adminfail`, windowSeconds: 600, max: 10 }]);
  return ok ? null : "limited";
}

export async function adminView(id: string) {
  const [s] = await sql`select slug, title, memo, location, starts_at, deadline_at, mode, genre, multi_select, ask_phone4,
    waitlist, hide_names, roster, status, decided_slot_id, group_id, sheet_is_closed(sheets) as closed from sheets where id = ${id}`;
  const slots = await sql`select id, label, capacity, slot_date, time_text from slots where sheet_id = ${id} order by position`;
  const ups = await sql`select id, slot_id, name, phone4, status, note, created_at from signups where sheet_id = ${id} order by created_at, id`;
  // 모임에 묶인 신청표면 지난번까지 신청한 사람들이 자동 회원 명단이 된다
  const members = s?.group_id
    ? (await sql<{ name: string }[]>`select name from group_members where group_id = ${s.group_id} order by name`).map((m) => m.name)
    : [];
  if (s) delete s.group_id;
  return { sheet: s, slots, signups: ups, members };
}
