import { NextResponse, type NextRequest } from "next/server";
import { sql } from "@/lib/server/db";
import { fail } from "@/lib/server/http";
import { cleanup as cleanupDongnehwaga } from "@/dongnehwaga/env";
import { cleanup as cleanupFive } from "@/fiveseconds/server";
import { cleanup as cleanupHoney } from "@/honey/server";

// Vercel Cron(매일 19:00 UTC = 04:00 KST). Authorization: Bearer CRON_SECRET
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return fail(401, "UNAUTHORIZED", "권한이 없어요.");
  await sql`select cleanup_expired()`;
  await cleanupDongnehwaga();
  await cleanupFive();
  await cleanupHoney();
  return NextResponse.json({ ok: true });
}
