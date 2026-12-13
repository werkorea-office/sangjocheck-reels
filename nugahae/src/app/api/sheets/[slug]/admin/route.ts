import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { adminSheet, adminView } from "@/lib/server/admin";
import { sql } from "@/lib/server/db";
import { fail, tooMany } from "@/lib/server/http";

type Ctx = { params: Promise<{ slug: string }> };
const denied = (r: Awaited<ReturnType<typeof adminSheet>>) =>
  r === "limited" ? tooMany() : fail(403, "FORBIDDEN", "관리 링크가 맞지 않아요. 처음 받은 관리 링크로 다시 열어 주세요.");

export async function GET(req: NextRequest, ctx: Ctx) {
  const a = await adminSheet(req, (await ctx.params).slug);
  if (!a || a === "limited") return denied(a);
  return NextResponse.json(await adminView(a.id), { headers: { "cache-control": "no-store" } });
}

const Patch = z.discriminatedUnion("action", [
  z.object({ action: z.literal("close") }),
  z.object({ action: z.literal("open") }),
  z.object({ action: z.literal("hideNames"), value: z.boolean() }),
  z.object({ action: z.literal("decide"), slotId: z.string().uuid().nullable() }),
  z.object({ action: z.literal("roster"), names: z.array(z.string().trim().min(1).max(10)).max(300) }),
]);

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const a = await adminSheet(req, (await ctx.params).slug);
  if (!a || a === "limited") return denied(a);
  const b = Patch.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail(400, "INVALID", "요청을 확인해 주세요.");
  const d = b.data;
  if (d.action === "close") await sql`update sheets set status = 'closed', updated_at = now() where id = ${a.id}`;
  if (d.action === "open")
    await sql`update sheets set status = 'open', deadline_at = case when deadline_at <= now() then null else deadline_at end, updated_at = now() where id = ${a.id}`;
  if (d.action === "hideNames") await sql`update sheets set hide_names = ${d.value}, updated_at = now() where id = ${a.id}`;
  if (d.action === "roster") await sql`update sheets set roster = ${Array.from(new Set(d.names))}, updated_at = now() where id = ${a.id}`;
  if (d.action === "decide") {
    // 정하기 결과 확정: 확정하면 투표를 닫고, 취소하면 다시 연다. 다른 신청표의 칸 id는 거부.
    const [r] = await sql<{ id: string }[]>`
      update sheets set decided_slot_id = ${d.slotId}, status = ${d.slotId ? "closed" : "open"}, updated_at = now()
      where id = ${a.id} and mode = 'choose'
        and (${d.slotId}::uuid is null or exists (select 1 from slots where id = ${d.slotId}::uuid and sheet_id = ${a.id}))
      returning id`;
    if (!r) return fail(400, "INVALID", "정하기 신청표의 보기만 확정할 수 있어요.");
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const a = await adminSheet(req, (await ctx.params).slug);
  if (!a || a === "limited") return denied(a);
  await sql`delete from sheets where id = ${a.id}`;
  return NextResponse.json({ ok: true });
}
