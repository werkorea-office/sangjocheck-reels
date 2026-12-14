import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/server/db";
import { getDeviceId } from "@/lib/server/device";
import { fail, noDevice, tooMany } from "@/lib/server/http";
import { allow, clientIp } from "@/lib/server/rateLimit";

// 교대 요청: 확정된 사람이 "못 가요"를 누르면 그 자리가 '교대 구함'으로 보이고, 다른 사람이 "제가 할게요"로 넘겨받는다
const Body = z.object({
  action: z.enum(["ask", "cancel", "take"]),
  slotId: z.string().uuid(),
  name: z.string().trim().min(1, "이름을 써 주세요").max(10, "이름은 10자까지 쓸 수 있어요").optional(),
  phone4: z.string().regex(/^\d{4}$/).nullable().optional(),
});

export async function POST(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const device = await getDeviceId();
  if (!device) return noDevice();
  const { slug } = await ctx.params;
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail(400, "INVALID", b.error.issues[0]?.message ?? "입력을 확인해 주세요.");
  if (!(await allow([
    { key: `dev:${device}:swap`, windowSeconds: 3600, max: 40 },
    { key: `ip:${clientIp(req.headers)}:swap`, windowSeconds: 3600, max: 200 },
  ]))) return tooMany();
  const [s] = await sql<{ id: string; ask_phone4: boolean; closed: boolean }[]>`
    select id, ask_phone4, sheet_is_closed(sheets) as closed from sheets where slug = ${slug}`;
  if (!s) return fail(404, "NOT_FOUND", "신청표를 찾을 수 없어요.");
  if (s.closed) return fail(409, "CLOSED", "신청이 마감됐어요.");
  const { action, slotId } = b.data;

  if (action !== "take") {
    const r = await sql`update signups set swap = ${action === "ask"}, updated_at = now()
      where sheet_id = ${s.id} and slot_id = ${slotId} and device_id = ${device} and status = 'confirmed'`;
    if (!r.count) return fail(404, "NOT_MINE", "내 확정 칸에서만 교대를 요청할 수 있어요.");
    return NextResponse.json({ ok: true });
  }

  const name = (b.data.name ?? "").replace(/\s+/g, " ");
  if (!name) return fail(400, "INVALID", "이름을 써 주세요.");
  if (s.ask_phone4 && !b.data.phone4) return fail(400, "INVALID", "전화번호 뒷자리 4자리를 써 주세요.");
  const result = await sql.begin(async (tx) => {
    const [from] = await tx<{ id: string; name: string; device_id: string }[]>`
      select id, name, device_id from signups where sheet_id = ${s.id} and slot_id = ${slotId} and status = 'confirmed' and swap
      order by updated_at limit 1 for update`;
    if (!from) return "gone";
    if (from.device_id === device) return "self";
    const [dup] = await tx`select 1 from signups where slot_id = ${slotId} and name = ${name}`;
    if (dup) return "dup";
    await tx`delete from signups where id = ${from.id}`;
    await tx`insert into signups (sheet_id, slot_id, name, phone4, device_id, status)
             values (${s.id}, ${slotId}, ${name}, ${b.data.phone4 ?? null}, ${device}, 'confirmed')`;
    return "ok";
  });
  const MSG: Record<string, [number, string]> = {
    gone: [409, "방금 다른 분이 맡았어요."], self: [400, "내가 요청한 교대는 내가 받을 수 없어요."],
    dup: [409, "그 칸에 같은 이름이 이미 있어요. '김철수2'처럼 써 주세요."],
  };
  if (result !== "ok") return fail(MSG[result][0], result.toUpperCase(), MSG[result][1]);
  return NextResponse.json({ ok: true });
}
