import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/server/db";
import { getDeviceId } from "@/lib/server/device";
import { fail, noDevice, tooMany } from "@/lib/server/http";
import { hashToken, newAdminToken, newSlug, tokenMatches } from "@/lib/server/ids";
import { allow } from "@/lib/server/rateLimit";

const Body = z.object({
  name: z.string().trim().min(1, "모임 이름을 써 주세요").max(20, "모임 이름은 20자까지예요"),
  genre: z.enum(["church", "family", "club", "school", "welfare"]),
  sheetSlug: z.string().regex(/^[A-Za-z0-9]{10}$/).nullable().default(null),
  sheetToken: z.string().max(100).nullable().default(null),
});

// 모임(고정 공간) 만들기. 방금 만든 신청표를 함께 넣을 수 있다(신청표 관리 토큰 확인).
export async function POST(req: NextRequest) {
  const device = await getDeviceId();
  if (!device) return noDevice();
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail(400, "INVALID", b.error.issues[0]?.message ?? "입력을 확인해 주세요.");
  if (!(await allow([{ key: `dev:${device}:group`, windowSeconds: 86400, max: 10 }]))) return tooMany();
  let sheetId: string | null = null;
  if (b.data.sheetSlug) {
    const [s] = await sql<{ id: string; admin_token_hash: string }[]>`select id, admin_token_hash from sheets where slug = ${b.data.sheetSlug}`;
    if (!s || !b.data.sheetToken || !tokenMatches(b.data.sheetToken, s.admin_token_hash))
      return fail(403, "FORBIDDEN", "신청표 관리 링크가 맞지 않아요.");
    sheetId = s.id;
  }
  const slug = newSlug();
  const token = newAdminToken();
  await sql.begin(async (tx) => {
    const [g] = await tx<{ id: string }[]>`
      insert into groups (slug, admin_token_hash, name, genre, creator_device_id)
      values (${slug}, ${hashToken(token)}, ${b.data.name}, ${b.data.genre}, ${device}) returning id`;
    if (sheetId) await tx`update sheets set group_id = ${g.id} where id = ${sheetId}`;
  });
  return NextResponse.json({ slug, adminToken: token }, { status: 201 });
}
