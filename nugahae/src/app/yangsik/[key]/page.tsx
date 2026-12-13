import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo } from "@/components/Logo";
import { SiteFooter } from "@/components/SiteFooter";
import { YANGSIK, yangsikByKey } from "@/content/yangsik";
import { genreOf } from "@/lib/genres";

export function generateStaticParams() {
  return YANGSIK.map((y) => ({ key: y.key }));
}

export async function generateMetadata({ params }: { params: Promise<{ key: string }> }): Promise<Metadata> {
  const y = yangsikByKey((await params).key);
  if (!y) return {};
  return { title: `${y.title} — 바로 쓰는 양식 | 누가해`, description: y.intro, alternates: { canonical: `/yangsik/${y.key}` } };
}

export default async function Page({ params }: { params: Promise<{ key: string }> }) {
  const y = yangsikByKey((await params).key);
  if (!y) notFound();
  const g = genreOf(y.genre);
  const href = `/new?genre=${y.genre}&text=${encodeURIComponent(y.line)}`;
  const related = YANGSIK.filter((x) => x.genre === y.genre && x.key !== y.key);
  return (
    <>
      <header className="border-b border-line"><div className="mx-auto max-w-2xl px-5 py-3"><Logo /></div></header>
      <main className="mx-auto max-w-2xl px-5 pb-20 pt-8">
        <p className="font-bold" style={{ color: g.color }}>{g.name}</p>
        <h1 className="mt-1 text-[1.9rem] font-extrabold leading-snug">{y.title}</h1>
        <p className="mt-3 text-[1.05rem] text-ink-soft">{y.intro}</p>
        <h2 className="mt-8 text-[1.15rem] font-extrabold">단톡방에 올릴 공지 문구</h2>
        <p className="mt-2 rounded-xl border-2 border-ink p-4">{y.notice}</p>
        <h2 className="mt-8 text-[1.15rem] font-extrabold">이 한 줄이면 신청표가 만들어져요</h2>
        <p className="hand mt-2 rounded-xl bg-marker/40 p-4 text-[1.7rem]">{y.line}</p>
        <Link href={href} className="mt-6 inline-flex h-14 w-full items-center justify-center rounded-xl bg-ink text-[1.1rem] font-bold text-paper shadow-[4px_4px_0_var(--marker-deep)]">
          이 양식으로 신청표 만들기
        </Link>
        <h2 className="mt-12 text-[1.15rem] font-extrabold">비슷한 양식</h2>
        <ul className="mt-2 divide-y divide-line border-y-2 border-ink">
          {related.map((r) => <li key={r.key}><Link className="block py-3 font-bold" href={`/yangsik/${r.key}`}>{r.title}</Link></li>)}
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
