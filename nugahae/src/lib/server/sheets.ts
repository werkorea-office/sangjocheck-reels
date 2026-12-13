import "server-only";
import { sql } from "./db";
import { hashToken, newAdminToken, newSlug } from "./ids";
import type { SheetDraft } from "@/lib/draft";

export async function createSheet(d: SheetDraft, deviceId: string, aiUsed: boolean, groupId: string | null = null) {
  const slug = newSlug();
  const adminToken = newAdminToken();
  await sql.begin(async (tx) => {
    const [s] = await tx<{ id: string }[]>`
      insert into sheets (slug, admin_token_hash, group_id, genre, mode, title, creator_name, memo, location, starts_at, deadline_at,
                          multi_select, ask_phone4, waitlist, hide_names, creator_device_id, ref_slug, source_text, ai_used)
      values (${slug}, ${hashToken(adminToken)}, ${groupId}, ${d.genre}, ${d.mode}, ${d.title}, ${d.creatorName}, ${d.memo}, ${d.location},
              ${d.startsAt}, ${d.deadlineAt}, ${d.mode === "attend" ? false : d.multiSelect}, ${d.askPhone4},
              ${d.mode === "claim" ? d.waitlist : false}, ${d.hideNames}, ${deviceId}, ${d.ref}, ${d.sourceText}, ${aiUsed})
      returning id`;
    for (const [i, sl] of d.slots.entries()) {
      await tx`
        insert into slots (sheet_id, position, label, slot_date, time_text, capacity)
        values (${s.id}, ${i}, ${sl.label}, ${sl.date}, ${sl.timeText}, ${d.mode === "claim" ? sl.capacity : null})`;
    }
  });
  return { slug, adminToken };
}

/** 모임 관리 토큰 확인 → 모임 id */
export async function verifyGroup(slug: string | null, token: string | null): Promise<string | null> {
  if (!slug || !token) return null;
  const { tokenMatches } = await import("./ids");
  const [g] = await sql<{ id: string; admin_token_hash: string }[]>`select id, admin_token_hash from groups where slug = ${slug}`;
  return g && tokenMatches(token, g.admin_token_hash) ? g.id : null;
}
