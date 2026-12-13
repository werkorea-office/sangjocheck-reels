import { Logo } from "./Logo";
import { SiteFooter } from "./SiteFooter";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-line"><div className="mx-auto max-w-2xl px-5 py-3"><Logo /></div></header>
      <main className="mx-auto max-w-2xl px-5 pb-20 pt-8 [&_h2]:mt-8 [&_h2]:text-[1.15rem] [&_h2]:font-extrabold [&_li]:mt-1 [&_p]:mt-2 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
        <h1 className="text-[1.8rem] font-extrabold">{title}</h1>
        <p className="text-ink-soft">시행일: 2026년 12월 11일</p>
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
