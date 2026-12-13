// 종이 당번표 모양의 신청 현황. 첫 화면 체험, 만들기 미리보기, 신청 화면이 같은 모양을 쓴다.
export interface RosterRow {
  label: string;
  capacity: number | null; // null = 무제한
  names: string[];
  fresh?: string; // 방금 적힌 이름(손글씨 애니메이션)
}

interface Props {
  title: string;
  meta?: string;
  rows: RosterRow[];
  waitlist?: boolean;
  onEmptyClick?: (rowIndex: number) => void;
  stampRow?: number | null; // 방금 마감된 줄(도장 애니메이션)
  compact?: boolean;
  onFullClick?: (rowIndex: number) => void; // 꽉 찬 줄: 대기 신청
  myName?: string | null;
  waitNames?: string[][]; // 줄별 대기자
}

export function Roster({ title, meta, rows, waitlist = true, onEmptyClick, stampRow = null, compact = false, onFullClick, myName, waitNames }: Props) {
  return (
    <div className="rounded-xl border-2 border-ink bg-paper shadow-[6px_6px_0_var(--ink)]">
      <div className="border-b-2 border-ink px-4 py-3">
        <p className="text-lg font-extrabold leading-snug">{title}</p>
        {meta && <p className="mt-0.5 text-[0.85rem] text-ink-soft">{meta}</p>}
      </div>
      <ul>
        {rows.map((r, i) => {
          const cap = r.capacity;
          const full = cap !== null && r.names.length >= cap;
          const cells = cap === null ? Math.max(r.names.length + 1, 2) : cap;
          return (
            <li key={`${r.label}-${i}`} className="border-b border-line px-4 py-3 last:border-b-0">
              <div className="flex items-center justify-between gap-3">
                <span className="font-bold">{r.label}</span>
                {full ? (
                  <span className={`stamp px-2 py-0.5 text-[0.8rem] ${stampRow === i ? "stamp-in" : ""}`}>
                    {waitlist ? "마감(대기 가능)" : "마감"}
                  </span>
                ) : (
                  <span className="text-[0.85rem] text-ink-soft">
                    {cap === null ? `${r.names.length}명` : `${r.names.length}/${cap}명`}
                  </span>
                )}
              </div>
              <div className={`mt-2 grid gap-1.5 ${compact ? "grid-cols-4" : "grid-cols-2 min-[420px]:grid-cols-4"}`}>
                {Array.from({ length: cells }, (_, c) => {
                  const name = r.names[c];
                  if (name) {
                    return (
                      <span key={c} className={`flex h-11 items-center justify-center rounded-md border px-1 ${name === myName ? "border-ink border-2 bg-marker/40" : "border-line"}`}>
                        <span className={`hand truncate ${r.fresh === name ? "write-in" : ""}`}>{name}</span>
                      </span>
                    );
                  }
                  const label = "빈칸";
                  return onEmptyClick ? (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onEmptyClick(i)}
                      className="marker-cell flex h-11 items-center justify-center rounded-md border border-dashed border-marker-deep text-[0.85rem] font-semibold text-ink-soft"
                      aria-label={`${r.label} 빈칸에 이름 쓰기`}
                    >
                      {label}
                    </button>
                  ) : (
                    <span
                      key={c}
                      className="marker-cell flex h-11 items-center justify-center rounded-md border border-dashed border-marker-deep text-[0.85rem] font-semibold text-ink-soft"
                    >
                      {label}
                    </span>
                  );
                })}
              </div>
              {waitNames?.[i]?.length ? (
                <p className="mt-2 text-[0.85rem] text-ink-soft">대기: {waitNames[i].map((w, k) => `${k + 1}. ${w}`).join("  ")}</p>
              ) : null}
              {full && waitlist && onFullClick ? (
                <button type="button" onClick={() => onFullClick(i)}
                  className="mt-2 h-11 w-full rounded-md border-2 border-dashed border-line font-bold text-ink-soft">
                  대기 신청하기
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
