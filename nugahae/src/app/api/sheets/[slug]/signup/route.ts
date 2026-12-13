import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/server/db";
import { getDeviceId } from "@/lib/server/device";
import { fail, noDevice, tooMany } from "@/lib/server/http";
import { allow, clientIp } from "@/lib/server/rateLimit";

const Body = z.object({
  name: z.string().trim().min(1, "이름을 써 주세요").max(10, "이름은 10자까지 쓸 수 있어요"),
  phone4: z.string().regex(/^\d{4}$/, "전화번호 뒷자리 4자리를 숫자로 써 주세요").nullable().default(null),
  slotIds: z.array(z.string().uuid()).max(50),
  note: z.string().trim().max(30, "한마디는 30자까지예요").nullable().default(null),
});

const MSG: Record<string, [number, string]> = {
  not_found: [404, "신청표를 찾을 수 없어요."],
  closed: [409, "신청이 마감됐어요."],
  invalid: [400, "선택한 칸을 다시 확인해 주세요."],
  name_taken: [409, "같은 이름으로 이미 신청한 분이 있어요. 본인이시면 전화번호 뒷자리를, 아니면 '김철수2'처럼 써 주세요."],
  slot_full: [409, "그 칸은 방금 다 찼어요. 다른 칸을 골라 주세요."],
};

export async function POST(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const device = await getDeviceId();
  if (!device) return noDevice();
  const { slug } = await ctx.params;
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail(400, "INVALID", b.error.issues[0]?.message ?? "입력을 확인해 주세요.");
  const ip = clientIp(req.headers);
  if (!(await allow([
    { key: `dev:${device}:signup`, windowSeconds: 3600, max: 60 },
    { key: `ip:${ip}:signup`, windowSeconds: 3600, max: 300 },
    { key: `sheet:${slug}:signup`, windowSeconds: 3600, max: 300 },
  ]))) return tooMany();

  const [s] = await sql<{ id: string }[]>`select id from sheets where slug = ${slug}`;
  if (!s) return fail(404, "NOT_FOUND", MSG.not_found[1]);
  const name = b.data.name.replace(/\s+/g, " ");
  const [r] = await sql<{ result: string; slot_states: Array<{ slot_id: string; state: string }> | null }[]>`
    select * from sign_up(${s.id}, ${name}, ${b.data.phone4}, ${device}, ${b.data.slotIds}::uuid[], ${b.data.note})`;
  if (r.result !== "ok") {
    const [st, m] = MSG[r.result] ?? [400, "다시 시도해 주세요."];
    return fail(st, r.result.toUpperCase(), m);
  }
  return NextResponse.json({ states: r.slot_states ?? [] });
}
