import { NextResponse, type NextRequest } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { fail, tooMany } from "@/lib/server/http";
import { OPS_COOKIE, opsToken } from "@/lib/server/ops";
import { allow, clientIp } from "@/lib/server/rateLimit";

export async function POST(req: NextRequest) {
  if (!(await allow([{ key: `ip:${clientIp(req.headers)}:ops`, windowSeconds: 600, max: 10 }]))) return tooMany();
  const form = await req.formData();
  const pw = String(form.get("pw") ?? "");
  const t = opsToken();
  const given = createHash("sha256").update(`woori-ops:${pw}`).digest("hex");
  if (!t || !timingSafeEqual(Buffer.from(given), Buffer.from(t))) return fail(403, "FORBIDDEN", "비밀번호가 맞지 않아요.");
  const res = NextResponse.redirect(new URL("/nugahae/ops", req.url), 303);
  res.cookies.set(OPS_COOKIE, t, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 43200 });
  return res;
}
