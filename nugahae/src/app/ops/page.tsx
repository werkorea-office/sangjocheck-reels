import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { sql } from "@/lib/server/db";
import { OPS_COOKIE, opsOk } from "@/lib/server/ops";

export const metadata: Metadata = { title: "운영 지표", robots: { index: false } };

async function Body() {
  if (!opsOk((await cookies()).get(OPS_COOKIE)?.value)) {
    return (
      <form method="post" action="/api/ops" className="mx-auto max-w-sm space-y-3 py-20">
        <label className="block font-bold" htmlFor="pw">운영 비밀번호</label>
        <input id="pw" name="pw" type="password" className="h-12 w-full rounded-lg border-2 border-line px-3" />
        <button className="h-12 w-full rounded-lg bg-ink font-bold text-paper">들어가기</button>
      </form>
    );
  }
  const [t] = await sql`
    select (select count(*) from sheets)::int as sheets,
           (select count(*) from sheets where created_at > now() - interval '7 days')::int as sheets7,
           (select count(*) from sheets where ref_slug is not null)::int as ref_sheets,
           (select count(distinct (sheet_id, name)) from signups)::int as people,
           (select count(*) from groups)::int as groups,
           (select count(distinct (sheet_id, device_id)) from sheet_views)::int as views,
           (select count(distinct (sheet_id, device_id)) from signups)::int as signers`;
  const daily = await sql`select (created_at at time zone 'Asia/Seoul')::date as d, count(*)::int as n from sheets
    where created_at > now() - interval '14 days' group by 1 order by 1 desc`;
  const genres = await sql`select genre, count(*)::int as n from sheets group by genre order by n desc`;
  const reuse = await sql`select count(*)::int as n, count(*) filter (where c >= 2)::int as again
    from (select creator_device_id, count(*) c from sheets where created_at > now() - interval '30 days' group by 1) x`;
  const fb = await sql`select genre, text, created_at from feedback order by created_at desc limit 30`;
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "-");
  const cards: Array<[string, string]> = [
    ["전체 신청표", String(t.sheets)], ["최근 7일 신청표", String(t.sheets7)], ["모임", String(t.groups)],
    ["신청한 사람(연)", String(t.people)], ["퍼짐 지수(ref 비율)", pct(t.ref_sheets, t.sheets)],
    ["열람 대비 신청률", pct(t.signers, t.views)], ["30일 재사용 비율", pct(reuse[0].again, reuse[0].n)],
  ];
  return (
    <div className="space-y-8 py-8">
      <h1 className="text-[1.6rem] font-extrabold">운영 지표</h1>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map(([k, v]) => <div key={k} className="rounded-xl bg-page-alt p-4"><dt className="text-[0.85rem] text-ink-soft">{k}</dt><dd className="text-[1.6rem] font-extrabold">{v}</dd></div>)}
      </dl>
      <section><h2 className="font-extrabold">일별 생성(14일)</h2>
        <ul className="mt-2">{daily.map((r) => <li key={String(r.d)}>{String(r.d).slice(0, 10)}: {r.n}개</li>)}</ul></section>
      <section><h2 className="font-extrabold">장르별</h2>
        <ul className="mt-2">{genres.map((r) => <li key={r.genre}>{r.genre}: {r.n}개</li>)}</ul></section>
      <section><h2 className="font-extrabold">카드 요청</h2>
        <ul className="mt-2 space-y-1">{fb.map((r, i) => <li key={i}>[{r.genre}] {r.text}</li>)}</ul></section>
    </div>
  );
}

export default function Page() {
  return <main className="mx-auto max-w-4xl px-5"><Suspense fallback={<p className="py-20">불러오는 중…</p>}><Body /></Suspense></main>;
}
