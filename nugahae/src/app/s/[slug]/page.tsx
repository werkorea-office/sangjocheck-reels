import type { Metadata } from "next";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { sheetSummary } from "@/lib/server/sheetView";
import { SignupSheet } from "./SignupSheet";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const sum = await sheetSummary((await params).slug);
  const title = sum ? `${sum.title} 신청표` : "신청표";
  const description = sum
    ? `${sum.creatorName ? `${sum.creatorName}님이 만든 신청표예요. ` : ""}${sum.status}. 이름만 쓰면 돼요.`
    : "이름만 쓰면 되는 신청표예요.";
  return { title: `${title} — 누가해`, description, robots: { index: false }, openGraph: { title, description, siteName: "누가해", type: "website" } };
}

async function Body({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <SignupSheet slug={slug} />;
}

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto max-w-xl px-5 py-3"><Logo /></div>
      </header>
      <main className="mx-auto max-w-xl px-5 pb-24 pt-6">
        <Suspense fallback={<p className="py-20 text-center text-ink-soft">불러오는 중…</p>}>
          <Body params={params} />
        </Suspense>
      </main>
    </>
  );
}
