import { NextResponse, type NextRequest } from "next/server";
import { adminSheet } from "@/lib/server/admin";
import { sql } from "@/lib/server/db";
import { fail, tooMany } from "@/lib/server/http";
import { hashToken, newAdminToken, newSlug } from "@/lib/server/ids";

// 다음 회차 복제: 신청자만 빼고 그대로. 날짜는 7일 뒤로 옮긴다.
export async function POST(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const a = await adminSheet(req, (await ctx.params).slug);
  if (a === "limited") return tooMany();
  if (!a) return fail(403, "FORBIDDEN", "관리 링크가 맞지 않아요.");
  const slug = newSlug();
  const token = newAdminToken();
  await sql.begin(async (tx) => {
    const [n] = await tx<{ id: string }[]>`
      insert into sheets (slug, admin_token_hash, group_id, genre, mode, title, creator_name, memo, location, starts_at, deadline_at,
        multi_select, ask_phone4, waitlist, hide_names, roster, creator_device_id, source_text, ai_used)
      select ${slug}, ${hashToken(token)}, group_id, genre, mode, title, creator_name, memo, location,
        starts_at + interval '7 days', deadline_at + interval '7 days',
        multi_select, ask_phone4, waitlist, hide_names, roster, creator_device_id, source_text, ai_used
      from sheets where id = ${a.id} returning id`;
    await tx`insert into slots (sheet_id, position, label, slot_date, time_text, capacity, note)
      select ${n.id}, position, label, slot_date + 7, time_text, capacity, note from slots where sheet_id = ${a.id}`;
  });
  return NextResponse.json({ slug, adminToken: token }, { status: 201 });
}
