"use client";
// 첫 화면 체험: 잠시 뒤 누군가의 이름이 손글씨로 적히고, 칸이 차면 도장이 찍힌다. 빈칸을 누르면 '나'가 적힌다.
import { useEffect, useState } from "react";
import { Roster, type RosterRow } from "./Roster";

const START: RosterRow[] = [
  { label: "주방 봉사", capacity: 4, names: ["김영희", "박순자", "이덕순"] },
  { label: "주차 안내", capacity: 2, names: ["최정호"] },
  { label: "성가대 간식", capacity: 2, names: [] },
];

export function HeroRoster() {
  const [rows, setRows] = useState<RosterRow[]>(START);
  const [stampRow, setStampRow] = useState<number | null>(null);
  const [mine, setMine] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setRows((rs) => rs.map((r, i) => (i === 0 ? { ...r, names: [...r.names, "정미숙"], fresh: "정미숙" } : r)));
      setTimeout(() => setStampRow(0), 750);
    }, 1400);
    return () => clearTimeout(t);
  }, []);

  function fill(i: number) {
    if (mine) return;
    setMine(true);
    setRows((rs) => rs.map((r, k) => (k === i ? { ...r, names: [...r.names, "나"], fresh: "나" } : r)));
    const r = rows[i];
    if (r.capacity !== null && r.names.length + 1 >= r.capacity) setTimeout(() => setStampRow(i), 750);
  }

  return (
    <div>
      <Roster
        title="이번 주일 봉사"
        meta="12월 13일(일) 예배 후, 본당 식당"
        rows={rows}
        stampRow={stampRow}
        onEmptyClick={fill}
      />
      <p className="mt-4 text-center text-[0.9rem] text-ink-soft" aria-live="polite">
        {mine ? "이렇게 빈칸에 이름이 적혀요. 실제로는 이름만 쓰면 끝나요." : "노란 빈칸을 눌러 보세요."}
      </p>
    </div>
  );
}
