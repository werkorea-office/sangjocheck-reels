import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { adminSheet } from "@/lib/server/admin";
import { sql } from "@/lib/server/db";
import { fail, tooMany } from "@/lib/server/http";

const Body = z.object({
  slotId: z.string().uuid(),
  name: z.string().trim().min(1, "이름을 써 주세요").max(10, "이름은 10자까지예요"),
  note: z.string().trim().max(30).nullable().default(null),
});
const MSG: Record<string, string> = {
  confirmed: "칸에 이름을 적었어요.", waitlist: "칸이 차서 대기로 넣었어요.",
  full: "칸이 다 찼고 대기도 받지 않는 신청표예요.", exists: "이미 그 칸에 같은 이름이 있어요.", not_found: "칸을 찾을 수 없어요.",
};

export async function POST(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const a = await adminSheet(req, (await ctx.params).slug);
  if (a === "limited") return tooMany();
  if (!a) return fail(403, "FORBIDDEN", "관리 링크가 맞지 않아요.");
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail(400, "INVALID", b.error.issues[0]?.message ?? "입력을 확인해 주세요.");
  const [r] = await sql<{ r: string }[]>`select admin_add_signup(${a.id}, ${b.data.slotId}, ${b.data.name.replace(/\s+/g, " ")}, ${b.data.note}) as r`;
  const ok = r.r === "confirmed" || r.r === "waitlist";
  return NextResponse.json({ result: r.r, message: MSG[r.r] }, { status: ok ? 200 : 409 });
}
