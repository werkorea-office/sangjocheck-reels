"use client";
// 신청 화면: 당번표에서 빈칸(또는 대기)을 누르면 아래에서 신청 창이 올라온다.
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { withRo } from "@/lib/korean";
import { Roster } from "@/components/Roster";
import { FontSize } from "@/components/FontSize";
import { GENRES } from "@/lib/genres";

interface SlotView { id: string; label: string; capacity: number | null; confirmed: string[]; waitlist: string[] }
interface View {
  title: string; creatorName: string | null; memo: string | null; location: string | null; startsAt: string | null; deadlineAt: string | null;
  mode: "claim" | "attend" | "choose"; multiSelect: boolean; askPhone4: boolean; waitlist: boolean; closed: boolean; decidedSlotId?: string | null;
  slots: SlotView[]; me: { name: string | null; slotIds: string[] };
}

function when(iso: string) {
  const k = new Date(new Date(iso).getTime() + 9 * 3600e3);
  const h = k.getUTCHours(), m = k.getUTCMinutes();
  return `${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일(${"일월화수목금토"[k.getUTCDay()]}) ${h < 12 ? "오전" : "오후"} ${h % 12 || 12}시${m ? ` ${m}분` : ""}`;
}
const field = "h-14 w-full rounded-lg border-2 border-line bg-paper px-4 text-[1.1rem] focus:border-ink focus:outline-none";

export function SignupSheet({ slug }: { slug: string }) {
  const [v, setV] = useState<View | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [name, setName] = useState(() => {
    if (typeof window === "undefined") return "";
    try { return localStorage.getItem("woori:name") ?? ""; } catch { return ""; }
  });
  const [phone4, setPhone4] = useState(() => {
    if (typeof window === "undefined") return "";
    try { return localStorage.getItem("woori:p4") ?? ""; } catch { return ""; }
  });
  // 기억된 이름이 있으면 입력칸 대신 "OO으로 신청" 한 번으로 끝낸다
  const [typing, setTyping] = useState(false); // 창을 열 때 정한다: 기억된 이름이 없으면 입력칸
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch(`/nugahae/api/sheets/${slug}`, { cache: "no-store" });
    const d = await r.json();
    if (!r.ok) return setErr(d.message);
    setV(d);
    if (d.me.name) setName(d.me.name);
  }, [slug]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 첫 화면 데이터 불러오기
    load();
  }, [load]);

  async function submit(slotIds: string[], label: string) {
    setFormErr(null);
    if (!name.trim()) return setFormErr("이름을 써 주세요.");
    if (v?.askPhone4 && !/^\d{4}$/.test(phone4)) return setFormErr("전화번호 뒷자리 4자리를 숫자로 써 주세요.");
    setBusy(true);
    try {
      const r = await fetch(`/nugahae/api/sheets/${slug}/signup`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, phone4: v?.askPhone4 ? phone4 : null, slotIds, note: note || null }),
      });
      const d = await r.json();
      if (!r.ok) return setFormErr(d.message);
      try {
        localStorage.setItem("woori:name", name.trim());
        if (v?.askPhone4) localStorage.setItem("woori:p4", phone4);
      } catch { /* 무시 */ }
      const st = (d.states as Array<{ slot_id: string; state: string }>).find((x) => slotIds.includes(x.slot_id) && label);
      setOpen(null);
      await load();
      setDone(label ? (st?.state === "waitlist" ? `${label} 대기로 신청했어요. 자리가 나면 순서대로 자동 확정돼요.` : `${label} 칸에 이름을 적었어요.`) : "신청을 취소했어요.");
    } catch {
      setFormErr("인터넷 연결을 확인해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  if (err) return <p className="py-20 text-center text-[1.1rem] font-bold">{err}</p>;
  if (!v) return <p className="py-20 text-center text-ink-soft">불러오는 중…</p>;

  const mine = v.me.slotIds;
  const pick = (i: number) => {
    setDone(null);
    setFormErr(null);
    setTyping(!name.trim());
    setOpen(i);
  };
  const targetIds = (i: number) => {
    const id = v.slots[i].id;
    if (v.mode === "attend" || !v.multiSelect) return [id];
    return Array.from(new Set([...mine, id]));
  };
  const meta = [v.startsAt && when(v.startsAt), v.location].filter(Boolean).join(", ");
  const sel = open !== null ? v.slots[open] : null;
  const selFull = sel ? sel.capacity !== null && sel.confirmed.length >= sel.capacity : false;
  const quick = !typing && !!name.trim();
  const decided = v.decidedSlotId ? v.slots.find((x) => x.id === v.decidedSlotId) ?? null : null;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="font-bold">{v.creatorName ? `${v.creatorName}님이 만든 신청표` : "모임 신청표"}</p>
        <FontSize />
      </div>
      <p className="mb-4 rounded-lg bg-page-alt px-4 py-3 text-[0.9rem] text-ink-soft">
        이 화면은 이름만 받아요. 비밀번호, 계좌번호, 인증번호, 앱 설치를 절대 요구하지 않습니다.
      </p>
      {decided ? (
        <p className="mb-4 rounded-xl border-2 border-ink bg-marker p-4 text-center text-[1.25rem] font-extrabold">
          {decided.label}{withRo(decided.label)} 정해졌어요
        </p>
      ) : v.closed && <p className="mb-4 rounded-xl bg-page-alt p-4 text-center text-[1.1rem] font-bold">신청이 마감됐어요.</p>}
      <Roster
        title={v.title}
        meta={meta || undefined}
        waitlist={v.waitlist}
        myName={v.me.name}
        rows={v.slots.map((s) => ({ label: s.label, capacity: s.capacity, names: s.confirmed }))}
        waitNames={v.slots.map((s) => s.waitlist)}
        onEmptyClick={v.closed ? undefined : pick}
        onFullClick={v.closed ? undefined : pick}
      />
      {v.memo && <p className="mt-4 rounded-xl bg-page-alt p-4">{v.memo}</p>}
      {v.deadlineAt && !v.closed && <p className="mt-3 text-[0.9rem] text-ink-soft">{when(v.deadlineAt)}까지 받아요.</p>}

      {done && <p role="status" className="mt-5 rounded-xl border-2 border-ok p-4 font-bold text-ok">{done}</p>}

      {mine.length > 0 && !v.closed && (
        <div className="mt-6 rounded-xl border-2 border-ink p-4">
          <p className="font-extrabold">{v.me.name}님 신청</p>
          <ul className="mt-2 space-y-2">
            {mine.map((id) => {
              const s = v.slots.find((x) => x.id === id);
              if (!s) return null;
              const w = s.waitlist.indexOf(v.me.name ?? "");
              return (
                <li key={id} className="flex items-center justify-between gap-3">
                  <span>{s.label} <span className="text-ink-soft">{w >= 0 ? `(대기 ${w + 1}번)` : "(확정)"}</span></span>
                  <button type="button" disabled={busy} onClick={() => submit(mine.filter((x) => x !== id), "")}
                    className="h-11 rounded-lg border-2 border-line px-3 font-bold">취소</button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {(done || mine.length > 0) && (
        <div className="mt-10 border-t-2 border-ink pt-6">
          <p className="text-[1.2rem] font-extrabold">우리 모임에도 써 보세요</p>
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {GENRES.map((g) => (
              <li key={g.key}>
                <Link href={`/new?genre=${g.key}&ref=${slug}`} className="block rounded-lg border-2 border-line p-3 font-bold" style={{ color: g.color }}>
                  {g.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {sel && open !== null && (
        <div className="fixed inset-0 z-20 flex items-end bg-ink/40" onClick={() => setOpen(null)}>
          <div role="dialog" aria-modal="true" aria-label={`${sel.label} 신청`} onClick={(e) => e.stopPropagation()}
            className="mx-auto w-full max-w-xl rounded-t-2xl border-t-2 border-ink bg-paper p-5 pb-8">
            <p className="text-[1.3rem] font-extrabold">{sel.label}{selFull ? " 대기 신청" : " 신청"}</p>
            {selFull && <p className="mt-1 text-ink-soft">자리가 나면 대기 순서대로 자동 확정돼요.</p>}
            {quick ? (
              <p className="mt-4 flex items-baseline justify-between gap-3">
                <span className="font-hand text-[2rem] leading-none">{name.trim()}</span>
                {!v.me.name && (
                  <button type="button" onClick={() => setTyping(true)} className="font-bold text-ink-soft underline">다른 이름으로</button>
                )}
              </p>
            ) : (
              <>
                <label className="mt-4 block font-bold" htmlFor="nm">이름</label>
                <input id="nm" className={`${field} mt-2`} value={name} maxLength={10} autoComplete="name"
                  onChange={(e) => setName(e.target.value)} disabled={!!v.me.name} />
              </>
            )}
            {v.askPhone4 && !(quick && /^\d{4}$/.test(phone4)) && (
              <>
                <label className="mt-4 block font-bold" htmlFor="p4">전화번호 뒷자리 4자리</label>
                <input id="p4" className={`${field} mt-2`} value={phone4} inputMode="numeric" maxLength={4}
                  onChange={(e) => setPhone4(e.target.value.replace(/\D/g, ""))} />
                <p className="mt-1 text-[0.8rem] text-ink-soft">다른 휴대폰에서 본인 확인할 때만 써요.</p>
              </>
            )}
            <label className="mt-4 block font-bold" htmlFor="nt">한마디 <span className="font-normal text-ink-soft">(안 써도 돼요)</span></label>
            <input id="nt" className={`${field} mt-2`} value={note} maxLength={30} placeholder="예: 조금 늦게 가요"
              onChange={(e) => setNote(e.target.value)} />
            {formErr && <p role="alert" className="mt-3 font-bold text-stamp">{formErr}</p>}
            <button type="button" disabled={busy} onClick={() => submit(targetIds(open), sel.label)}
              className="mt-5 h-14 w-full rounded-xl bg-ink text-[1.15rem] font-bold text-paper shadow-[4px_4px_0_var(--marker-deep)] disabled:opacity-50">
              {busy ? "적는 중…" : quick ? `${name.trim()}${withRo(name.trim())} ${selFull ? "대기 신청" : "신청"}` : selFull ? "대기 신청하기" : "신청하기"}
            </button>
            <button type="button" onClick={() => setOpen(null)} className="mt-3 h-12 w-full font-bold text-ink-soft">닫기</button>
          </div>
        </div>
      )}
    </div>
  );
}
