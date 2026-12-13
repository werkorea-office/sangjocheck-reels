"use client";
// 모임 고정 공간: 신청표 목록(누구나), 장부·새 신청표·관리 링크(총무 토큰이 있을 때)
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { genreOf } from "@/lib/genres";

interface SheetRow { slug: string; title: string; created_at: string; closed: boolean; cap: number; open_slots: number; filled: number }
interface Data { name: string; genre: string; sheets: SheetRow[]; ledger: Array<{ name: string; times: number }>; isAdmin: boolean }

export function GroupPage({ slug }: { slug: string }) {
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);

  const load = useCallback(async (t: string) => {
    const r = await fetch(`/nugahae/api/groups/${slug}`, { headers: { "x-group-token": t }, cache: "no-store" });
    const j = await r.json();
    if (!r.ok) return setErr(j.message);
    setD(j);
  }, [slug]);

  useEffect(() => {
    const t = decodeURIComponent(window.location.hash.slice(1));
    if (t) { try { sessionStorage.setItem(`woori:gtok:${slug}`, t); } catch { /* 무시 */ } }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 주소의 관리 토큰으로 첫 불러오기
    load(t);
  }, [load, slug]);

  if (err) return <p className="py-20 text-center text-[1.1rem] font-bold">{err}</p>;
  if (!d) return <p className="py-20 text-center text-ink-soft">불러오는 중…</p>;
  const g = genreOf(d.genre);
  const week = now - 7 * 864e5;
  const origin = typeof window !== "undefined" ? window.location.origin + "/nugahae" : "";

  return (
    <div className="space-y-8">
      <div>
        <p className="font-bold" style={{ color: g.color }}>{g.name}</p>
        <h1 className="text-[1.8rem] font-extrabold leading-snug">{d.name}</h1>
        <p className="mt-1 text-ink-soft">이 링크 하나로 우리 모임 신청표를 모두 볼 수 있어요.</p>
      </div>

      {d.isAdmin && (
        <div className="grid gap-2 sm:grid-cols-2">
          <Link href={`/new?group=${slug}&genre=${d.genre}`}
            className="inline-flex h-14 items-center justify-center rounded-xl bg-ink px-5 font-bold text-paper shadow-[4px_4px_0_var(--marker-deep)]">
            이 모임에 새 신청표 만들기
          </Link>
          <button type="button" className="h-14 rounded-xl border-2 border-ink font-bold"
            onClick={async () => { try { await navigator.clipboard.writeText(`${origin}/g/${slug}`); setCopied(true); } catch { window.prompt("길게 눌러 복사해 주세요", `${origin}/g/${slug}`); } }}>
            {copied ? "모임 링크 복사됨" : "단톡방 공지용 링크 복사"}
          </button>
        </div>
      )}

      <section>
        <h2 className="text-[1.2rem] font-extrabold">신청표</h2>
        {d.sheets.length === 0 && <p className="mt-2 text-ink-soft">아직 신청표가 없어요.</p>}
        <ul className="mt-2 divide-y divide-line border-y-2 border-ink">
          {d.sheets.map((s) => {
            const left = Math.max(0, s.cap - s.filled);
            return (
              <li key={s.slug}>
                <Link href={`/s/${s.slug}`} className="flex items-center justify-between gap-3 py-4">
                  <span className="min-w-0">
                    <span className="block font-bold">
                      {new Date(s.created_at).getTime() > week && !s.closed && <span className="mr-2 rounded bg-marker px-1.5 text-[0.8rem]">새 신청표</span>}
                      {s.title}
                    </span>
                    <span className="block text-[0.9rem] text-ink-soft">
                      {s.closed ? "마감됨" : s.cap > 0 ? (left ? `빈자리 ${left}칸` : "모두 찼어요") : `${s.filled}명 응답`}
                    </span>
                  </span>
                  <span aria-hidden="true" className="text-xl">›</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {d.isAdmin && (
        <section>
          <h2 className="text-[1.2rem] font-extrabold">장부</h2>
          <p className="mt-1 text-[0.9rem] text-ink-soft">이 모임에서 확정된 횟수예요. 총무님만 보여요.</p>
          {d.ledger.length === 0 ? <p className="mt-2 text-ink-soft">아직 기록이 없어요.</p> : (
            <ol className="mt-2 divide-y divide-line border-y-2 border-ink">
              {d.ledger.map((l) => (
                <li key={l.name} className="flex justify-between py-3">
                  <span className="hand text-[1.6rem]">{l.name}</span>
                  <span className="font-bold">{l.times}회</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </div>
  );
}
