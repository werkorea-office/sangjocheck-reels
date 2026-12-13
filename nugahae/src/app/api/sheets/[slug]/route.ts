import { NextResponse, type NextRequest } from "next/server";
import { getDeviceId } from "@/lib/server/device";
import { fail } from "@/lib/server/http";
import { loadSheet } from "@/lib/server/sheetView";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  if (!/^[A-Za-z0-9]{10}$/.test(slug)) return fail(404, "NOT_FOUND", "신청표를 찾을 수 없어요.");
  const view = await loadSheet(slug, await getDeviceId());
  if (!view) return fail(404, "NOT_FOUND", "신청표를 찾을 수 없어요. 링크를 다시 확인해 주세요.");
  const { id: _id, ...pub } = view;
  void _id;
  return NextResponse.json(pub, { headers: { "cache-control": "no-store" } });
}
