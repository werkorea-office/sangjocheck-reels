"use client";
// 신청표 만들기 3단계: 한 줄 쓰기 → 확인·고치기(실시간 당번표 미리보기) → 완료(링크 공유)
import { useMemo, useState } from "react";
import { Roster } from "@/components/Roster";
import { SheetDraft, slotsForMode, type SlotDraft } from "@/lib/draft";
import { FREE_GENRE, GENRES, genreOf, type GenreKey } from "@/lib/genres";

type Step = 1 | 2 | 3;
type Draft = SheetDraft;
interface Ambiguity { field: "starts_at"; options: string[] }
interface Created { slug: string; adminToken: string }

const MODES: Array<{ key: Draft["mode"]; name: string; hint: string }> = [
  { key: "claim", name: "맡기", hint: "칸마다 정원이 있어요" },
  { key: "attend", name: "참석", hint: "참석·불참만 받아요" },
  { key: "choose", name: "정하기", hint: "보기 중에 골라요" },
];

const btnPrimary =
  "inline-flex h-14 w-full items-center justify-center rounded-xl bg-ink px-6 text-[1.1rem] font-bold text-paper shadow-[4px_4px_0_var(--marker-deep)] disabled:opacity-50";
const btnLine = "inline-flex h-12 items-center justify-center rounded-xl border-2 border-ink px-4 font-bold";
const field = "h-12 w-full rounded-lg border-2 border-line bg-paper px-3 text-[1rem] focus:border-ink focus:outline-none";

function toLocalInput(iso: string | null): string {
  return iso ? iso.slice(0, 16) : "";
}
function fromLocalInput(v: string): string | null {
  return v ? `${v}:00+09:00` : null;
}
function whenLabel(iso: string): string {
  const d = new Date(iso);
  const k = new Date(d.getTime() + 9 * 3600e3);
  const h = k.getUTCHours();
  const m = k.getUTCMinutes();
  const ap = h < 12 ? "오전" : "오후";
  const hh = h % 12 === 0 ? 12 : h % 12;
  const dow = "일월화수목금토"[k.getUTCDay()];
  return `${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일(${dow}) ${ap} ${hh}시${m ? ` ${m}분` : ""}`;
}

export function NewSheet({ initialGenre, refSlug, groupSlug = null, initialText = "" }: { initialGenre: GenreKey | null; refSlug: string | null; groupSlug?: string | null; initialText?: string }) {
  const [step, setStep] = useState<Step>(1);
  const [genre] = useState<GenreKey | null>(initialGenre);
  const [text, setText] = useState(initialText);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [amb, setAmb] = useState<Ambiguity[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Created | null>(null);

  const g = genre ? genreOf(genre) : FREE_GENRE;
  const examples = genre ? g.examples : GENRES.map((x) => x.examples[0]).slice(0, 4);

  async function makeDraft() {
    setError(null);
    if (!text.trim()) return setError("한 줄 내용을 먼저 써 주세요.");
    setBusy(true);
    try {
      const res = await fetch("/nugahae/api/parse", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, genre }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.message ?? "다시 시도해 주세요.");
      setDraft({ ...data.draft, ref: refSlug, groupSlug });
      setAmb(data.ambiguities ?? []);
      setStep(2);
      window.scrollTo({ top: 0 });
    } catch {
      setError("인터넷 연결을 확인한 뒤 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  async function fromPhoto(file: File) {
    setError(null);
    setBusy(true);
    try {
      const image = await shrink(file);
      const res = await fetch("/nugahae/api/parse-photo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ image, genre }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.message ?? "사진을 읽지 못했어요.");
      setDraft({ ...data.draft, ref: refSlug, groupSlug });
      setAmb([]);
      setStep(2);
      window.scrollTo({ top: 0 });
    } catch {
      setError("사진을 열지 못했어요. 다른 사진으로 해 보세요.");
    } finally {
      setBusy(false);
    }
  }

  async function create() {
    if (!draft) return;
    setError(null);
    const check = SheetDraft.safeParse(draft);
    if (!check.success) return setError(check.error.issues[0]?.message ?? "입력한 내용을 확인해 주세요.");
    setBusy(true);
    try {
      let gtok = "";
      try { gtok = groupSlug ? sessionStorage.getItem(`woori:gtok:${groupSlug}`) ?? "" : ""; } catch { /* 무시 */ }
      const res = await fetch("/nugahae/api/sheets", {
        method: "POST",
        headers: { "content-type": "application/json", "x-group-token": gtok },
        body: JSON.stringify(check.data),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.message ?? "다시 시도해 주세요.");
      setCreated(data);
      try {
        const list = JSON.parse(localStorage.getItem("woori:mine") ?? "[]") as unknown[];
        list.unshift({ slug: data.slug, token: data.adminToken, title: draft.title, at: Date.now() });
        localStorage.setItem("woori:mine", JSON.stringify(list.slice(0, 100)));
      } catch {
        /* 저장소를 못 쓰는 브라우저는 관리 링크 복사로 대신 */
      }
      setStep(3);
      window.scrollTo({ top: 0 });
    } catch {
      setError("인터넷 연결을 확인한 뒤 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <ol className="mb-8 flex gap-2 text-[0.85rem] font-bold" aria-label="진행 단계">
        {["한 줄 쓰기", "확인하기", "링크 보내기"].map((s, i) => (
          <li
            key={s}
            aria-current={step === i + 1 ? "step" : undefined}
            className={`flex-1 border-b-4 pb-2 ${step >= i + 1 ? "border-ink text-ink" : "border-line text-ink-soft"}`}
          >
            {i + 1}. {s}
          </li>
        ))}
      </ol>

      {step === 1 && (
        <section>
          <h1 className="text-[1.7rem] font-extrabold leading-snug">무엇을 나눠 맡길지 한 줄로 써 주세요</h1>
          <p className="mt-2 text-ink-soft">평소 단톡방에 쓰던 말투 그대로 쓰시면 돼요.</p>

          <label htmlFor="line" className="sr-only">한 줄 내용</label>
          <textarea
            id="line"
            value={text}
            maxLength={200}
            rows={3}
            autoFocus
            onChange={(e) => setText(e.target.value)}
            placeholder={examples[0]}
            className="mt-6 w-full resize-none rounded-xl border-2 border-ink bg-paper p-4 text-[1.1rem] leading-relaxed focus:outline-none"
          />
          <p className="mt-1 text-right text-[0.8rem] text-ink-soft">{text.length}/200</p>

          {error && <p role="alert" className="mt-3 font-bold text-stamp">{error}</p>}
          <button type="button" onClick={makeDraft} disabled={busy || !text.trim()} className={`${btnPrimary} mt-4`}>
            {busy ? "칸을 만드는 중…" : "신청표 만들기"}
          </button>

          <p className="mt-8 text-[0.9rem] font-bold text-ink-soft">이렇게 써 보세요 (누르면 채워져요)</p>
          <ul className="mt-2 space-y-2">
            {examples.map((ex) => (
              <li key={ex}>
                <button type="button" onClick={() => setText(ex)} className="w-full rounded-lg bg-page-alt px-4 py-3 text-left hover:bg-marker/60">
                  {ex}
                </button>
              </li>
            ))}
          </ul>
          <label className="mt-8 flex h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-ink bg-marker/30 font-bold">
            <input type="file" accept="image/*" className="sr-only" disabled={busy}
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) fromPhoto(f); }} />
            {busy ? "사진을 읽는 중이에요… (10초쯤)" : "종이 당번표 사진으로 만들기"}
          </label>
          <p className="mt-1 text-center text-[0.8rem] text-ink-soft">지금 쓰는 당번표를 찍으면 칸과 인원을 읽어 드려요. 사진은 저장하지 않아요.</p>
          <Feedback genre={genre ?? "free"} />
        </section>
      )}

      {step === 2 && draft && (
        <Editor
          draft={draft}
          setDraft={setDraft}
          amb={amb}
          setAmb={setAmb}
          busy={busy}
          error={error}
          onBack={() => setStep(1)}
          onCreate={create}
        />
      )}

      {step === 3 && created && draft && <Done created={created} draft={draft} inGroup={!!groupSlug} />}
    </div>
  );
}

function Editor(props: {
  draft: Draft;
  setDraft: (d: Draft) => void;
  amb: Ambiguity[];
  setAmb: (a: Ambiguity[]) => void;
  busy: boolean;
  error: string | null;
  onBack: () => void;
  onCreate: () => void;
}) {
  const { draft: d, setDraft, amb, setAmb } = props;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft({ ...d, [k]: v });
  const setSlot = (i: number, patch: Partial<SlotDraft>) =>
    set("slots", d.slots.map((s, k) => (k === i ? { ...s, ...patch } : s)));

  const meta = useMemo(() => {
    const parts: string[] = [];
    if (d.startsAt) parts.push(whenLabel(d.startsAt));
    if (d.location) parts.push(d.location);
    return parts.join(", ");
  }, [d.startsAt, d.location]);

  return (
    <section>
      <h1 className="text-[1.7rem] font-extrabold leading-snug">이렇게 만들어 볼게요</h1>
      <p className="mt-2 text-ink-soft">받는 분은 아래 모양 그대로 보게 돼요. 틀린 곳만 고쳐 주세요.</p>

      <div className="mt-6">
        <Roster
          title={d.title || "제목"}
          meta={meta || undefined}
          waitlist={d.mode === "claim" && d.waitlist}
          rows={d.slots.map((s) => ({ label: s.label || "칸 이름", capacity: s.capacity, names: [] }))}
          compact
        />
      </div>

      {amb.map((a) => (
        <div key={a.field} className="mt-6 rounded-xl border-2 border-marker-deep bg-marker/30 p-4">
          <p className="font-bold">시간을 확인해 주세요</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {a.options.map((o) => (
              <button
                key={o}
                type="button"
                className={`${btnLine} bg-paper`}
                onClick={() => {
                  setDraft({ ...d, startsAt: o });
                  setAmb(amb.filter((x) => x !== a));
                }}
              >
                {whenLabel(o)}
              </button>
            ))}
          </div>
        </div>
      ))}

      <fieldset className="mt-8">
        <legend className="font-bold">어떻게 받을까요?</legend>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              aria-pressed={d.mode === m.key}
              onClick={() =>
                setDraft({
                  ...d,
                  mode: m.key,
                  slots: slotsForMode(m.key, d.slots),
                  multiSelect: m.key !== "attend",
                })
              }
              className={`rounded-xl border-2 px-2 py-3 text-center ${d.mode === m.key ? "border-ink bg-ink text-paper" : "border-line"}`}
            >
              <span className="block text-[1.05rem] font-extrabold">{m.name}</span>
              <span className={`block text-[0.75rem] ${d.mode === m.key ? "text-paper/80" : "text-ink-soft"}`}>{m.hint}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <label className="mt-8 block font-bold" htmlFor="title">제목</label>
      <input id="title" className={`${field} mt-2`} value={d.title} maxLength={40} onChange={(e) => set("title", e.target.value)} />

      <label className="mt-6 block font-bold" htmlFor="creator">만든 분 이름</label>
      <input id="creator" className={`${field} mt-2`} value={d.creatorName ?? ""} maxLength={12} placeholder="예: 김철수 총무"
        onChange={(e) => set("creatorName", e.target.value || null)} />

      <label htmlFor="genre" className="mt-5 block font-bold">어디서 쓰나요 <span className="font-normal text-ink-soft">(자동으로 골랐어요)</span></label>
      <select id="genre" className={`${field} mt-2`} value={d.genre}
        onChange={(e) => { const k = e.target.value as GenreKey; setDraft({ ...d, genre: k, askPhone4: genreOf(k).askPhone4 }); }}>
        {[...GENRES, FREE_GENRE].map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}
      </select>
      <p className="mt-1 text-[0.8rem] text-ink-soft">카톡 미리보기와 신청 화면에 보여서, 받는 분이 믿고 누를 수 있어요.</p>

      {d.mode !== "attend" && (
        <fieldset className="mt-8">
          <legend className="font-bold">{d.mode === "choose" ? "보기" : "칸과 정원"}</legend>
          <ul className="mt-2 space-y-2">
            {d.slots.map((s, i) => (
              <li key={i} className="flex items-center gap-2">
                <input
                  aria-label={`${i + 1}번째 칸 이름`}
                  className={field}
                  value={s.label}
                  maxLength={30}
                  placeholder={d.mode === "choose" ? "예: 짜장" : "예: 주방 봉사"}
                  onChange={(e) => setSlot(i, { label: e.target.value })}
                />
                {d.mode === "claim" && (
                  <span className="flex shrink-0 items-center rounded-lg border-2 border-line">
                    <button type="button" aria-label="정원 줄이기" className="size-11 text-xl font-bold"
                      onClick={() => setSlot(i, { capacity: Math.max(1, (s.capacity ?? 1) - 1) })}>−</button>
                    <span className="w-10 text-center font-bold" aria-label="정원">{s.capacity ?? 1}명</span>
                    <button type="button" aria-label="정원 늘리기" className="size-11 text-xl font-bold"
                      onClick={() => setSlot(i, { capacity: Math.min(200, (s.capacity ?? 1) + 1) })}>+</button>
                  </span>
                )}
                <button
                  type="button"
                  aria-label={`${s.label || "이"} 칸 지우기`}
                  disabled={d.slots.length <= (d.mode === "choose" ? 2 : 1)}
                  onClick={() => set("slots", d.slots.filter((_, k) => k !== i))}
                  className="size-11 shrink-0 rounded-lg border-2 border-line text-xl text-ink-soft disabled:opacity-30"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={d.slots.length >= 50}
            onClick={() =>
              set("slots", [...d.slots, { label: "", date: null, timeText: null, capacity: d.mode === "claim" ? 1 : null }])
            }
            className={`${btnLine} mt-3 w-full border-dashed`}
          >
            칸 하나 더 넣기
          </button>
        </fieldset>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block font-bold" htmlFor="when">날짜와 시간</label>
          <input id="when" type="datetime-local" className={`${field} mt-2`} value={toLocalInput(d.startsAt)}
            onChange={(e) => set("startsAt", fromLocalInput(e.target.value))} />
        </div>
        <div>
          <label className="block font-bold" htmlFor="where">장소</label>
          <input id="where" className={`${field} mt-2`} value={d.location ?? ""} maxLength={40} placeholder="예: 본당 식당"
            onChange={(e) => set("location", e.target.value || null)} />
        </div>
        <div className="sm:col-span-2">
          <label className="block font-bold" htmlFor="memo">알릴 말</label>
          <textarea id="memo" rows={2} className={`${field} mt-2 h-auto py-2`} value={d.memo ?? ""} maxLength={200}
            placeholder="예: 앞치마는 각자 챙겨 주세요" onChange={(e) => set("memo", e.target.value || null)} />
        </div>
        <div>
          <label className="block font-bold" htmlFor="deadline">신청 마감</label>
          <input id="deadline" type="datetime-local" className={`${field} mt-2`} value={toLocalInput(d.deadlineAt)}
            onChange={(e) => set("deadlineAt", fromLocalInput(e.target.value))} />
          <p className="mt-1 text-[0.8rem] text-ink-soft">비워 두면 직접 마감할 때까지 받아요.</p>
        </div>
      </div>

      <fieldset className="mt-8 divide-y divide-line rounded-xl border-2 border-line">
        <legend className="sr-only">받는 방식</legend>
        {d.mode !== "attend" && (
          <Toggle label="한 사람이 여러 칸 신청" checked={d.multiSelect} onChange={(v) => set("multiSelect", v)} />
        )}
        {d.mode === "claim" && (
          <Toggle label="정원이 차면 대기 신청 받기" desc="취소가 나오면 대기 순서대로 자동 확정돼요." checked={d.waitlist}
            onChange={(v) => set("waitlist", v)} />
        )}
        <Toggle label="신청자 이름 가리기" desc="신청한 분끼리는 '신청 완료'로만 보여요. 총무님은 다 보여요."
          checked={d.hideNames} onChange={(v) => set("hideNames", v)} />
        <Toggle label="전화번호 뒷자리 4자리 받기" desc="다른 휴대폰에서 들어와도 본인 확인이 돼요. 꼭 필요할 때만 켜 주세요."
          checked={d.askPhone4} onChange={(v) => set("askPhone4", v)} />
      </fieldset>

      {props.error && <p role="alert" className="mt-5 font-bold text-stamp">{props.error}</p>}
      <div className="mt-8 grid grid-cols-[auto_1fr] gap-3">
        <button type="button" className={`${btnLine} h-14`} onClick={props.onBack}>다시 쓰기</button>
        <button type="button" className={btnPrimary} onClick={props.onCreate} disabled={props.busy}>
          {props.busy ? "링크를 만드는 중…" : "링크 만들기"}
        </button>
      </div>
    </section>
  );
}

function Toggle({ label, desc, checked, onChange }: { label: string; desc?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3">
      <span>
        <span className="block font-bold">{label}</span>
        {desc && <span className="block text-[0.8rem] text-ink-soft">{desc}</span>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden="true"
        className="relative h-8 w-14 shrink-0 rounded-full bg-line transition-colors after:absolute after:left-1 after:top-1 after:size-6 after:rounded-full after:bg-paper after:transition-transform peer-checked:bg-ink peer-checked:after:translate-x-6 peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-marker-deep" />
    </label>
  );
}

function Done({ created, draft, inGroup }: { created: Created; draft: Draft; inGroup: boolean }) {
  const [copied, setCopied] = useState<string | null>(null);
  const origin = typeof window !== "undefined" ? window.location.origin + "/nugahae" : "";
  const share = `${origin}/s/${created.slug}`;
  const admin = `${origin}/m/${created.slug}#${created.adminToken}`;
  const notice = `📋 ${draft.title}${draft.creatorName ? ` (${draft.creatorName})` : ""}\n빈칸에 이름만 적어 주세요. 가입·앱 설치·비밀번호 없어요.\n👉 ${share}`;

  async function copy(v: string, what: string) {
    try {
      await navigator.clipboard.writeText(v);
      setCopied(what);
    } catch {
      setCopied(null);
      window.prompt("길게 눌러 복사해 주세요", v);
    }
  }
  async function sendKakao() {
    if (navigator.share) {
      try {
        await navigator.share({ title: draft.title, text: `${draft.title} — 빈칸에 이름을 적어 주세요`, url: share });
        return;
      } catch {
        /* 사용자가 닫음 */
      }
    }
    copy(notice, "notice");
  }

  return (
    <section>
      <h1 className="text-[1.7rem] font-extrabold leading-snug">신청표가 만들어졌어요</h1>
      <p className="mt-2 text-ink-soft">이 링크를 단톡방에 올리면 받는 분들이 빈칸을 채워요.</p>

      <div className="mt-6 rounded-xl border-2 border-ink p-4">
        <p className="text-[0.85rem] font-bold text-ink-soft">신청 링크</p>
        <p className="mt-1 break-all font-bold">{share}</p>
      </div>
      <button type="button" onClick={sendKakao} className={`${btnPrimary} mt-4`}>카톡으로 보내기</button>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <button type="button" className={btnLine} onClick={() => copy(share, "link")}>
          {copied === "link" ? "링크 복사됨" : "링크만 복사"}
        </button>
        <button type="button" className={btnLine} onClick={() => copy(notice, "notice")}>
          {copied === "notice" ? "공지 문구 복사됨" : "공지 문구 복사"}
        </button>
      </div>

      <div className="mt-10 rounded-xl bg-marker/40 p-5">
        <p className="text-[1.1rem] font-extrabold">총무님만 보관하세요: 관리 링크</p>
        <p className="mt-1 text-[0.9rem] text-ink-soft">
          신청 현황 보기, 독촉 문구, 마감은 이 링크에서 해요. 이 휴대폰에는 자동으로 저장했어요. 다른 기기에서도 쓰시려면 복사해 두세요.
        </p>
        <button type="button" className={`${btnLine} mt-3 w-full bg-paper`} onClick={() => copy(admin, "admin")}>
          {copied === "admin" ? "관리 링크 복사됨" : "관리 링크 복사"}
        </button>
      </div>
      {!inGroup && draft.genre !== "free" && <MakeGroup created={created} draft={draft} />}
      <p className="sr-only" aria-live="polite">{copied ? "복사했어요" : ""}</p>
    </section>
  );
}

function MakeGroup({ created, draft }: { created: Created; draft: Draft }) {
  const [name, setName] = useState(draft.title.slice(0, 20));
  const [g, setG] = useState<{ slug: string; adminToken: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function make() {
    setBusy(true); setErr(null);
    try {
      const r = await fetch("/nugahae/api/groups", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, genre: draft.genre, sheetSlug: created.slug, sheetToken: created.adminToken }),
      });
      const j = await r.json();
      if (!r.ok) return setErr(j.message);
      setG(j);
      try {
        const list = JSON.parse(localStorage.getItem("woori:groups") ?? "[]") as unknown[];
        list.unshift({ slug: j.slug, token: j.adminToken, name, at: Date.now() });
        localStorage.setItem("woori:groups", JSON.stringify(list.slice(0, 50)));
      } catch { /* 무시 */ }
    } finally { setBusy(false); }
  }
  const origin = typeof window !== "undefined" ? window.location.origin + "/nugahae" : "";
  return (
    <div className="mt-10 rounded-xl border-2 border-ink p-5">
      <p className="text-[1.1rem] font-extrabold">매주 쓰시나요? 모임 공간으로 묶어 두세요</p>
      <p className="mt-1 text-[0.9rem] text-ink-soft">
        링크 하나를 단톡방 공지에 고정해 두면, 앞으로 만드는 신청표가 모두 그 안에 쌓이고 누가 몇 번 했는지 장부로 남아요.
      </p>
      {g ? (
        <div className="mt-3 space-y-2">
          <p className="break-all font-bold">{origin}/g/{g.slug}</p>
          <a className={`${btnLine} w-full`} href={`/nugahae/g/${g.slug}#${g.adminToken}`}>모임 공간 열기(총무용)</a>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <input aria-label="모임 이름" className={field} value={name} maxLength={20} onChange={(e) => setName(e.target.value)} />
          <button type="button" className={btnLine} disabled={busy || !name.trim()} onClick={make}>만들기</button>
          {err && <p role="alert" className="col-span-2 font-bold text-stamp">{err}</p>}
        </div>
      )}
    </div>
  );
}

function Feedback({ genre }: { genre: string }) {
  const [t, setT] = useState("");
  const [sent, setSent] = useState(false);
  if (sent) return <p className="mt-8 text-[0.9rem] text-ok">의견 고맙습니다. 자주 나오는 요청은 양식에 넣을게요.</p>;
  return (
    <form className="mt-10 border-t border-line pt-5" onSubmit={async (e) => {
      e.preventDefault();
      if (!t.trim()) return;
      const r = await fetch("/nugahae/api/feedback", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ genre, text: t }) });
      if (r.ok) setSent(true);
    }}>
      <label htmlFor="fb" className="text-[0.9rem] font-bold text-ink-soft">이런 칸도 있으면 좋겠어요</label>
      <div className="mt-2 grid grid-cols-[1fr_auto] gap-2">
        <input id="fb" className={field} value={t} maxLength={100} onChange={(e) => setT(e.target.value)} placeholder="예: 차량 출발 장소 칸" />
        <button type="submit" className={btnLine}>보내기</button>
      </div>
    </form>
  );
}

/** 사진을 긴 변 1600px JPEG로 줄인다(전송량·AI 비용 절약) */
async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85);
}
