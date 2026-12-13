import type { Metadata } from "next";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { AdminSheet } from "./AdminSheet";

export const metadata: Metadata = { title: "관리 — 누가해", robots: { index: false }, referrer: "no-referrer" };

async function Body({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <AdminSheet slug={slug} />;
}

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <>
      <header className="border-b border-line"><div className="mx-auto max-w-2xl px-5 py-3"><Logo /></div></header>
      <main className="mx-auto max-w-2xl px-5 pb-24 pt-6">
        <Suspense fallback={<p className="py-20 text-center text-ink-soft">불러오는 중…</p>}>
          <Body params={params} />
        </Suspense>
      </main>
    </>
  );
}
