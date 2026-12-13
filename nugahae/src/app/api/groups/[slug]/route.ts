import { NextResponse, type NextRequest } from "next/server";
import { sql } from "@/lib/server/db";
import { fail } from "@/lib/server/http";
import { tokenMatches } from "@/lib/server/ids";

// 모임 페이지: 신청표 목록은 링크를 가진 누구나, 장부(사람별 횟수)는 모임 관리 토큰이 있을 때만.
export async function GET(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  if (!/^[A-Za-z0-9]{10}$/.test(slug)) return fail(404, "NOT_FOUND", "모임을 찾을 수 없어요.");
  const [g] = await sql<{ id: string; name: string; genre: string; admin_token_hash: string }[]>`
    select id, name, genre, admin_token_hash from groups where slug = ${slug}`;
  if (!g) return fail(404, "NOT_FOUND", "모임을 찾을 수 없어요. 링크를 다시 확인해 주세요.");
  const sheets = await sql`
    select s.slug, s.title, s.created_at, s.starts_at, sheet_is_closed(s) as closed,
      coalesce((select sum(capacity) from slots where sheet_id = s.id), 0)::int as cap,
      (select count(*) from slots where sheet_id = s.id and capacity is null)::int as open_slots,
      (select count(*) from signups where sheet_id = s.id and status = 'confirmed')::int as filled
    from sheets s where s.group_id = ${g.id} order by s.created_at desc limit 100`;
  const token = req.headers.get("x-group-token");
  const isAdmin = !!token && tokenMatches(token, g.admin_token_hash);
  const ledger = isAdmin
    ? await sql`select u.name, count(*)::int as times, max(s.created_at) as last
        from signups u join sheets s on s.id = u.sheet_id
        where s.group_id = ${g.id} and u.status = 'confirmed' group by u.name order by times desc, u.name limit 300`
    : [];
  return NextResponse.json({ name: g.name, genre: g.genre, sheets, ledger, isAdmin }, { headers: { "cache-control": "no-store" } });
}
