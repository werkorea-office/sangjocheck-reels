import { NextResponse, type NextRequest } from "next/server";
import { SheetDraft } from "@/lib/draft";
import { getDeviceId } from "@/lib/server/device";
import { fail, noDevice, tooMany } from "@/lib/server/http";
import { allow, clientIp } from "@/lib/server/rateLimit";
import { createSheet, verifyGroup } from "@/lib/server/sheets";

export async function POST(req: NextRequest) {
  const device = await getDeviceId();
  if (!device) return noDevice();
  const parsed = SheetDraft.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? "입력한 내용을 다시 확인해 주세요.";
    return fail(400, "INVALID", msg);
  }
  const ip = clientIp(req.headers);
  if (!(await allow([
    { key: `dev:${device}:create`, windowSeconds: 86400, max: 20 },
    { key: `ip:${ip}:create`, windowSeconds: 86400, max: 60 },
  ]))) return tooMany();

  let groupId: string | null = null;
  if (parsed.data.groupSlug) {
    groupId = await verifyGroup(parsed.data.groupSlug, req.headers.get("x-group-token"));
    if (!groupId) return fail(403, "FORBIDDEN", "모임 관리 링크가 맞지 않아요.");
  }
  const { slug, adminToken } = await createSheet(parsed.data, device, false, groupId);
  return NextResponse.json({ slug, adminToken }, { status: 201 });
}
