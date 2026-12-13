"use client";
// 총무 관리 화면: 현황, 대신 적기, 삭제(대기자 승계), 독촉·현황 문구, 마감, 이름 가리기, 다음 회차 복제
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Roster } from "@/components/Roster";
import { withRo } from "@/lib/korean";

interface Slot { id: string; label: string; capacity: number | null }
interface Up { id: string; slot_id: string; name: string; phone4: string | null; status: "confirmed" | "waitlist"; note: string | null }
interface Sheet { slug: string; title: string; status: string; closed: boolean; hide_names: boolean; roster: string[] | null; waitlist: boolean; mode: string; decided_slot_id: string | null }
interface Data { sheet: Sheet; slots: Slot[]; signups: Up[]; members: string[] }
type Snap = Record<string, { conf: string[]; wait: string[] }>;

/** 지난번 공유 뒤로 바뀐 것만 한 줄씩: 대기→확정, 새로 들어온 분, 곧 마감·마감 */
function changesSince(prev: Snap | null, slots: Slot[], conf: Up[]): string[] {
  const out: string[] = [];
  for (const s of slots) {
    const c = conf.filter((u) => u.slot_id === s.id).map((u) => u.name);
    const p = prev?.[s.id] ?? { conf: [], wait: [] };
    const promoted = c.filter((n) => p.wait.includes(n));
    const added = c.filter((n) => !p.conf.includes(n) && !p.wait.includes(n));
    if (promoted.length) out.push(`${s.label}: 대기 → 확정 ${promoted.map((n) => `${n}님`).join(", ")}`);
    if (prev && added.length) out.push(`${s.label}: ${added.map((n) => `${n}님`).join(", ")} 신청`);
    if (s.capacity !== null) {
      const left = s.capacity - c.length;
      const wasFull = p.conf.length >= s.capacity;
      if (left <= 0 && !wasFull) out.push(`${s.label} 마감됐어요`);
      else if (left > 0 && left <= 3) out.push(`${s.label} ${left}자리 남았어요`);
    }
  }
  return out;
}

const btn = "inline-flex h-12 items-center justify-center rounded-xl border-2 border-ink px-4 font-bold disabled:opacity-40";
const btnDark = "inline-flex h-14 w-full items-center justify-center rounded-xl bg-ink px-5 text-[1.05rem] font-bold text-paper shadow-[4px_4px_0_var(--marker-deep)] disabled:opacity-50";
const field = "h-12 w-full rounded-lg border-2 border-line bg-paper px-3 focus:border-ink focus:outline-none";

export function AdminSheet({ slug }: { slug: string }) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [addSlot, setAddSlot] = useState("");
  const [addName, setAddName] = useState("");
  const [rosterText, setRosterText] = useState("");
  const [dup, setDup] = useState<{ slug: string; adminToken: string } | null>(null);

  const api = useCallback(
    (path: string, init?: RequestInit) =>
      fetch(`/nugahae/api/sheets/${slug}/admin${path}`, {
        ...init,
        headers: { "content-type": "application/json", "x-admin-token": token ?? "", ...(init?.headers ?? {}) },
        cache: "no-store",
      }),
    [slug, token],
  );

  const load = useCallback(async () => {
    if (!token) return;
    const r = await api("");
    const j = await r.json();
    if (!r.ok) return setErr(j.message);
    setD(j);
    // 저장한 명단이 없으면, 모임에서 한 번이라도 신청한 분들이 자동 명단
    setRosterText((t) => t || ((j.sheet.roster?.length ? j.sheet.roster : j.members) ?? []).join("\n"));
  }, [api, token]);

  useEffect(() => {
    const t = decodeURIComponent(window.location.hash.slice(1));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 주소의 # 뒤 관리 토큰을 한 번 읽는다
    if (t) setToken(t);
    else setErr("관리 링크가 아니에요. 신청표를 만들 때 받은 관리 링크로 열어 주세요.");
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 토큰을 읽은 뒤 현황 불러오기
    load();
  }, [load]);

  const origin = typeof window !== "undefined" ? window.location.origin + "/nugahae" : "";
  const shareUrl = () => `${origin}/s/${slug}?v=${Date.now().toString(36)}`;

  const stats = useMemo(() => {
    if (!d) return null;
    const conf = d.signups.filter((u) => u.status === "confirmed");
    const wait = d.signups.filter((u) => u.status === "waitlist");
    const left = d.slots.reduce((n, s) => (s.capacity === null ? n : n + Math.max(0, s.capacity - conf.filter((u) => u.slot_id === s.id).length)), 0);
    const names = new Set(d.signups.map((u) => u.name));
    const roster = rosterText.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean);
    const missing = Array.from(new Set(roster)).filter((n) => !names.has(n));
    return { conf, wait, left, people: names.size, missing };
  }, [d, rosterText]);

  async function copy(text: string, done: string) {
    try { await navigator.clipboard.writeText(text); setMsg(done); } catch { window.prompt("길게 눌러 복사해 주세요", text); }
  }
  async function act(fn: () => Promise<Response>, ok?: string) {
    setBusy(true); setMsg(null);
    try {
      const r = await fn();
      const j = await r.json().catch(() => ({}));
      setMsg(j.message ?? (r.ok ? ok ?? "반영했어요." : "다시 시도해 주세요."));
      await load();
      return r.ok;
    } finally { setBusy(false); }
  }

  if (err) return <p className="py-20 text-center text-[1.1rem] font-bold">{err}</p>;
  if (!d || !stats) return <p className="py-20 text-center text-ink-soft">불러오는 중…</p>;
  const { sheet, slots, signups } = d;
  const snapKey = `woori:shared:${slug}`;
  let prevSnap: Snap | null = null;
  try { prevSnap = JSON.parse(localStorage.getItem(snapKey) ?? "null"); } catch { /* 무시 */ }
  const changes = prevSnap ? changesSince(prevSnap, slots, stats.conf) : [];
  const saveSnap = () => {
    const snap: Snap = Object.fromEntries(slots.map((s) => [s.id, {
      conf: stats.conf.filter((u) => u.slot_id === s.id).map((u) => u.name),
      wait: stats.wait.filter((u) => u.slot_id === s.id).map((u) => u.name),
    }]));
    try { localStorage.setItem(snapKey, JSON.stringify(snap)); } catch { /* 무시 */ }
  };
  const decided = sheet.decided_slot_id ? slots.find((s) => s.id === sheet.decided_slot_id) ?? null : null;

  const statusText = slots
    .map((s) => {
      const c = stats.conf.filter((u) => u.slot_id === s.id).length;
      return s.capacity === null ? `${s.label} ${c}명` : c >= s.capacity ? `${s.label} 마감` : s.capacity - c <= 3 ? `${s.label} ${s.capacity - c}자리 남았어요` : `${s.label} ${s.capacity - c}자리 남음`;
    })
    .join(", ");

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[0.9rem] font-bold text-ink-soft">총무 관리 화면</p>
        <h1 className="text-[1.6rem] font-extrabold leading-snug">{sheet.title}</h1>
        <p className="mt-1 text-ink-soft">
          신청 {stats.people}명, 빈자리 {stats.left}칸{stats.wait.length ? `, 대기 ${stats.wait.length}명` : ""}{sheet.closed ? " (마감됨)" : ""}
        </p>
      </div>

      {msg && <p role="status" className="rounded-xl border-2 border-ok p-3 font-bold text-ok">{msg}</p>}

      <Roster
        title={sheet.title}
        waitlist={sheet.waitlist}
        rows={slots.map((s) => ({ label: s.label, capacity: s.capacity, names: stats.conf.filter((u) => u.slot_id === s.id).map((u) => u.name) }))}
        waitNames={slots.map((s) => stats.wait.filter((u) => u.slot_id === s.id).map((u) => u.name))}
      />

      {sheet.mode === "choose" && (
        <section className="rounded-xl border-2 border-ink p-4">
          <h2 className="text-[1.2rem] font-extrabold">{decided ? `${decided.label}${withRo(decided.label)} 확정했어요` : "결과 확정하기"}</h2>
          {decided ? (
            <div className="mt-3 grid gap-2">
              <button type="button" className={btnDark}
                onClick={() => copy(`📌 ${sheet.title} → ${decided.label}${withRo(decided.label)} 정했어요!\n👉 ${shareUrl()}`, "확정 알림 문구를 복사했어요.")}>
                확정 알림 문구 복사
              </button>
              <a className={btn} href={`/nugahae/new?text=${encodeURIComponent(`${sheet.title} ${decided.label} 참석`)}`}>이어서 참석 신청표 만들기</a>
              <a className={btn} href={`/nugahae/new?text=${encodeURIComponent(`${sheet.title} 준비 `)}`}>이어서 준비물 맡기 만들기</a>
              <button type="button" className="h-11 font-bold text-ink-soft underline" disabled={busy}
                onClick={() => act(() => api("", { method: "PATCH", body: JSON.stringify({ action: "decide", slotId: null }) }), "확정을 취소하고 투표를 다시 열었어요.")}>
                확정 취소
              </button>
            </div>
          ) : (
            <>
              <p className="mt-1 text-[0.9rem] text-ink-soft">고르면 투표가 닫히고, 받는 분 화면에 결과가 크게 보여요.</p>
              <div className="mt-3 grid gap-2">
                {slots.map((s) => (
                  <button key={s.id} type="button" className={btn} disabled={busy}
                    onClick={() => act(() => api("", { method: "PATCH", body: JSON.stringify({ action: "decide", slotId: s.id }) }), `${s.label}${withRo(s.label)} 확정했어요.`)}>
                    {s.label} ({stats.conf.filter((u) => u.slot_id === s.id).length}표) 확정
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      <section className="grid gap-3 sm:grid-cols-2">
        {prevSnap && changes.length > 0 ? (
          <button type="button" className={btnDark}
            onClick={() => { copy(`📋 ${sheet.title} 바뀐 소식\n${changes.join("\n")}\n👉 ${shareUrl()}`, "바뀐 소식 문구를 복사했어요. 단톡방에 붙여 주세요."); saveSnap(); }}>
            바뀐 소식 {changes.length}개 알리기
          </button>
        ) : (
          <button type="button" className={btnDark}
            onClick={() => { copy(`📋 ${sheet.title}\n${statusText}\n👉 ${shareUrl()}`, "현황 문구를 복사했어요. 단톡방에 붙여 주세요."); saveSnap(); }}>
            현황 공유 문구 복사
          </button>
        )}
        <button type="button" className={btn} onClick={() => copy(shareUrl(), "신청 링크를 복사했어요.")}>신청 링크 복사</button>
      </section>

      <section>
        <h2 className="text-[1.2rem] font-extrabold">아직 신청 안 한 분 챙기기</h2>
        <p className="mt-1 text-[0.9rem] text-ink-soft">
          {!sheet.roster?.length && d.members.length
            ? "모임에서 신청했던 분들로 명단을 채워 뒀어요. 빠진 분만 더 적으세요."
            : "모임 명단을 한 줄에 한 명씩 붙여 넣으면, 신청 안 한 분을 찾아 드려요."}
        </p>
        <textarea rows={4} value={rosterText} onChange={(e) => setRosterText(e.target.value)} className={`${field} mt-2 h-auto py-2`}
          placeholder={"김영희\n박순자\n이덕순"} />
        <div className="mt-2 flex gap-2">
          <button type="button" className={btn} disabled={busy}
            onClick={() => act(() => api("", { method: "PATCH", body: JSON.stringify({ action: "roster", names: rosterText.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean).slice(0, 300) }) }), "명단을 저장했어요.")}>
            명단 저장
          </button>
        </div>
        {rosterText.trim() && (
          stats.missing.length ? (
            <div className="mt-3 rounded-xl bg-marker/40 p-4">
              <p className="font-bold">아직 신청 전: {stats.missing.join(", ")}</p>
              <button type="button" className={`${btn} mt-3 w-full bg-paper`}
                onClick={() => copy(`${stats.missing.map((n) => `${n}님`).join(", ")} 아직 신청 전이세요 🙏\n${sheet.title} 빈칸에 이름 적어 주세요\n👉 ${shareUrl()}`, "독촉 문구를 복사했어요.")}>
                독촉 문구 복사
              </button>
            </div>
          ) : <p className="mt-3 font-bold text-ok">명단의 모든 분이 신청했어요.</p>
        )}
      </section>

      <section>
        <h2 className="text-[1.2rem] font-extrabold">총무가 대신 적기</h2>
        <p className="mt-1 text-[0.9rem] text-ink-soft">전화나 종이로 신청한 분을 넣어 주세요.</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <select aria-label="칸 고르기" className={field} value={addSlot} onChange={(e) => setAddSlot(e.target.value)}>
            <option value="">칸 고르기</option>
            {slots.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          <input aria-label="이름" className={field} value={addName} maxLength={10} placeholder="이름" onChange={(e) => setAddName(e.target.value)} />
          <button type="button" className={btn} disabled={busy || !addSlot || !addName.trim()}
            onClick={async () => { if (await act(() => api("/signups", { method: "POST", body: JSON.stringify({ slotId: addSlot, name: addName }) }))) setAddName(""); }}>
            넣기
          </button>
        </div>
      </section>

      <section>
        <h2 className="text-[1.2rem] font-extrabold">신청자</h2>
        <ul className="mt-2 divide-y divide-line border-y-2 border-ink">
          {signups.length === 0 && <li className="py-4 text-ink-soft">아직 신청한 분이 없어요.</li>}
          {slots.flatMap((s) =>
            signups.filter((u) => u.slot_id === s.id).map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="font-bold">{u.name}</span>
                  {u.phone4 && <span className="text-ink-soft"> ({u.phone4})</span>}
                  <span className="text-ink-soft"> · {s.label}{u.status === "waitlist" ? " 대기" : ""}</span>
                  {u.note && <span className="block text-[0.9rem] text-ink-soft">“{u.note}”</span>}
                </span>
                <button type="button" className="h-11 shrink-0 rounded-lg border-2 border-line px-3 font-bold" disabled={busy}
                  onClick={() => { if (window.confirm(`${u.name}님 신청을 지울까요? 대기자가 있으면 자동으로 확정돼요.`)) act(() => api(`/signups/${u.id}`, { method: "DELETE" }), "지웠어요."); }}>
                  지우기
                </button>
              </li>
            )),
          )}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-[1.2rem] font-extrabold">설정</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <button type="button" className={btn} disabled={busy}
            onClick={() => act(() => api("", { method: "PATCH", body: JSON.stringify({ action: sheet.closed ? "open" : "close" }) }), sheet.closed ? "다시 받기 시작했어요." : "마감했어요.")}>
            {sheet.closed ? "다시 받기" : "지금 마감하기"}
          </button>
          <button type="button" className={btn} disabled={busy}
            onClick={() => act(() => api("", { method: "PATCH", body: JSON.stringify({ action: "hideNames", value: !sheet.hide_names }) }), sheet.hide_names ? "이름을 다시 보여 줘요." : "이름을 가렸어요.")}>
            {sheet.hide_names ? "이름 다시 보이기" : "신청자 이름 가리기"}
          </button>
          <button type="button" className={btn} disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const r = await api("/duplicate", { method: "POST" });
                const j = await r.json();
                if (!r.ok) return setMsg(j.message);
                setDup(j);
                try {
                  const list = JSON.parse(localStorage.getItem("woori:mine") ?? "[]") as unknown[];
                  list.unshift({ slug: j.slug, token: j.adminToken, title: sheet.title, at: Date.now() });
                  localStorage.setItem("woori:mine", JSON.stringify(list.slice(0, 100)));
                } catch { /* 무시 */ }
              } finally { setBusy(false); }
            }}>
            다음 회차로 복제(1주 뒤)
          </button>
          <button type="button" className={`${btn} border-stamp text-stamp`} disabled={busy}
            onClick={async () => { if (window.confirm("신청표와 신청 내역을 모두 지울까요? 되돌릴 수 없어요.") && (await act(() => api("", { method: "DELETE" }), "지웠어요."))) router.push("/"); }}>
            신청표 지우기
          </button>
        </div>
        {dup && (
          <div className="rounded-xl bg-marker/40 p-4">
            <p className="font-bold">다음 회차 신청표를 만들었어요.</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <button type="button" className={`${btn} bg-paper`} onClick={() => copy(`${origin}/s/${dup.slug}`, "새 신청 링크를 복사했어요.")}>새 신청 링크 복사</button>
              <a className={`${btn} bg-paper`} href={`/nugahae/m/${dup.slug}#${dup.adminToken}`}>새 관리 화면 열기</a>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
