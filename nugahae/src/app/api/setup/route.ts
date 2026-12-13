import { NextResponse } from "next/server";
import { sql } from "@/lib/server/db";
import { MIGRATION } from "@/lib/server/migration";

// 최초 1회 표 만들기. 모든 문장이 "없으면 만들기"라 다시 불러도 바뀌는 것이 없다
export async function POST() {
  try {
    await sql.unsafe(MIGRATION);
    const [r] = await sql`select count(*)::int as n from information_schema.tables where table_schema = 'nugahae'`;
    return NextResponse.json({ ok: true, tables: r.n });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String((e as Error).message).slice(0, 200) }, { status: 500 });
  }
}
