"use client";
// 내 모임함: 이 휴대폰에서 만든 모임과 신청표(관리 링크는 기기에만 저장)
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Logo } from "@/components/Logo";

interface Item { slug: string; token: string; title?: string; name?: string; at: number }
const subscribe = () => () => {};
const snap = (key: string) => () => { try { return localStorage.getItem(key) ?? "[]"; } catch { return "[]"; } };
const parse = (s: string): Item[] => { try { return JSON.parse(s) as Item[]; } catch { return []; } };

export default function MyPage() {
  const sheets = parse(useSyncExternalStore(subscribe, snap("woori:mine"), () => "[]"));
  const groups = parse(useSyncExternalStore(subscribe, snap("woori:groups"), () => "[]"));
  return (
    <>
      <header className="border-b border-line"><div className="mx-auto max-w-2xl px-5 py-3"><Logo /></div></header>
      <main className="mx-auto max-w-2xl space-y-8 px-5 pb-24 pt-6">
        <h1 className="text-[1.7rem] font-extrabold">내 모임함</h1>
        <p className="text-ink-soft">이 휴대폰에서 만든 모임과 신청표예요. 다른 기기에서는 보이지 않으니 관리 링크를 따로 보관해 주세요.</p>
        <section>
          <h2 className="text-[1.2rem] font-extrabold">모임</h2>
          {groups.length === 0 ? <p className="mt-2 text-ink-soft">아직 없어요.</p> : (
            <ul className="mt-2 divide-y divide-line border-y-2 border-ink">
              {groups.map((g) => <li key={g.slug}><a className="block py-4 font-bold" href={`/nugahae/g/${g.slug}#${g.token}`}>{g.name}</a></li>)}
            </ul>
          )}
        </section>
        <section>
          <h2 className="text-[1.2rem] font-extrabold">신청표</h2>
          {sheets.length === 0 ? <p className="mt-2 text-ink-soft">아직 없어요. <Link className="underline" href="/new">신청표 만들기</Link></p> : (
            <ul className="mt-2 divide-y divide-line border-y-2 border-ink">
              {sheets.map((s) => (
                <li key={s.slug}>
                  <a className="flex justify-between py-4" href={`/nugahae/m/${s.slug}#${s.token}`}>
                    <span className="font-bold">{s.title}</span>
                    <span className="text-[0.9rem] text-ink-soft">{new Date(s.at).toLocaleDateString("ko-KR")}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
