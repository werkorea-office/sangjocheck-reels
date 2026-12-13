import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { SiteFooter } from "@/components/SiteFooter";
import { YANGSIK } from "@/content/yangsik";
import { GENRES } from "@/lib/genres";

export const metadata: Metadata = { title: "당번표·신청표 양식 모음 | 누가해", description: "교회 봉사, 가족 돌봄, 동호회, 학부모, 복지관 봉사 신청표를 한 줄로 만드는 양식 모음." };

export default function Page() {
  return (
    <>
      <header className="border-b border-line"><div className="mx-auto max-w-2xl px-5 py-3"><Logo /></div></header>
      <main className="mx-auto max-w-2xl px-5 pb-20 pt-8">
        <h1 className="text-[1.9rem] font-extrabold">양식 모음</h1>
        {GENRES.map((g) => (
          <section key={g.key} className="mt-8">
            <h2 className="text-[1.2rem] font-extrabold" style={{ color: g.color }}>{g.name}</h2>
            <ul className="mt-2 divide-y divide-line border-y-2 border-ink">
              {YANGSIK.filter((y) => y.genre === g.key).map((y) => <li key={y.key}><Link className="block py-3 font-bold" href={`/yangsik/${y.key}`}>{y.title}</Link></li>)}
            </ul>
          </section>
        ))}
      </main>
      <SiteFooter />
    </>
  );
}
