"use client";
// 글씨 크기 3단계(18/20/24px), 기기에 저장
import { useEffect, useSyncExternalStore } from "react";

const SCALES = [1, 1.11, 1.33];
const listeners = new Set<() => void>();
function read(): number {
  try { return Number(localStorage.getItem("woori:fs") ?? 0) || 0; } catch { return 0; }
}
function subscribe(cb: () => void) { listeners.add(cb); return () => listeners.delete(cb); }

export function FontSize() {
  const i = useSyncExternalStore(subscribe, read, () => 0);
  useEffect(() => {
    document.documentElement.style.setProperty("--font-scale", String(SCALES[i] ?? 1));
  }, [i]);
  function pick(n: number) {
    try { localStorage.setItem("woori:fs", String(n)); } catch { /* 무시 */ }
    listeners.forEach((l) => l());
  }
  return (
    <div role="group" aria-label="글씨 크기" className="inline-flex overflow-hidden rounded-lg border-2 border-ink">
      {["가", "가+", "가++"].map((t, n) => (
        <button key={t} type="button" aria-pressed={i === n} onClick={() => pick(n)}
          className={`h-11 px-3 font-bold ${i === n ? "bg-ink text-paper" : "bg-paper"}`}>{t}</button>
      ))}
    </div>
  );
}
