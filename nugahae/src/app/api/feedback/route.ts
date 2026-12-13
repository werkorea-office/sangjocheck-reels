import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/server/db";
import { getDeviceId } from "@/lib/server/device";
import { fail, noDevice, tooMany } from "@/lib/server/http";
import { allow } from "@/lib/server/rateLimit";

const Body = z.object({ genre: z.string().max(10), text: z.string().trim().min(1).max(100) });
export async function POST(req: NextRequest) {
  const device = await getDeviceId();
  if (!device) return noDevice();
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail(400, "INVALID", "100자 이내로 써 주세요.");
  if (!(await allow([{ key: `dev:${device}:fb`, windowSeconds: 86400, max: 10 }]))) return tooMany();
  await sql`insert into feedback (genre, text, device_id) values (${b.data.genre}, ${b.data.text}, ${device})`;
  return NextResponse.json({ ok: true });
}
