import type { Metadata } from "next";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { NewSheetFromQuery } from "./NewSheetFromQuery";

export const metadata: Metadata = { title: "신청표 만들기 — 누가해" };

export default function NewPage() {
  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto max-w-2xl px-5 py-3">
          <Logo />
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-5 pb-20 pt-8">
        <Suspense fallback={<p className="text-ink-soft">불러오는 중…</p>}>
          <NewSheetFromQuery />
        </Suspense>
      </main>
    </>
  );
}
