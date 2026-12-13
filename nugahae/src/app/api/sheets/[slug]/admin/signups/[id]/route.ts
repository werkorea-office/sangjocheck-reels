import { NextResponse, type NextRequest } from "next/server";
import { adminSheet } from "@/lib/server/admin";
import { sql } from "@/lib/server/db";
import { fail, tooMany } from "@/lib/server/http";

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await ctx.params;
  const a = await adminSheet(req, slug);
  if (a === "limited") return tooMany();
  if (!a) return fail(403, "FORBIDDEN", "관리 링크가 맞지 않아요.");
  if (!/^[0-9a-f-]{36}$/.test(id)) return fail(400, "INVALID", "잘못된 요청이에요.");
  const [own] = await sql`select 1 from signups where id = ${id} and sheet_id = ${a.id}`;
  if (!own) return fail(404, "NOT_FOUND", "신청을 찾을 수 없어요.");
  await sql`select admin_remove_signup(${id})`;
  return NextResponse.json({ ok: true });
}
