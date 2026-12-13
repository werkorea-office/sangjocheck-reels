// 한국어 한 줄 → 안건(참석·정하기·맡기) 규칙 파서. AI 없이도 동작해야 한다.
// 모든 날짜는 한국 시간(+09:00) 기준.

export type Kind = "attend" | "choose" | "claim";
export type Genre = "church" | "family" | "club" | "school" | "welfare" | "free";

export interface DateOption {
  label: string;
  date?: string; // YYYY-MM-DD
}
export interface Slot extends DateOption {
  limit: number;
}
export interface Ambiguity {
  field: "starts_at";
  options: string[]; // ISO 후보
}
export interface ParseResult {
  kind: Kind;
  genre: Genre;
  title: string;
  startsAt: string | null;
  location: string | null;
  memo: string | null;
  options: DateOption[];
  slots: Slot[];
  ambiguities: Ambiguity[];
  /** AI 도움 없이 확정 가능한지 */
  complete: boolean;
}

interface YMD {
  y: number;
  m: number;
  d: number;
}

const DOW = ["일", "월", "화", "수", "목", "금", "토"];
const KST_MS = 9 * 3600 * 1000;

function todayKst(now: Date): YMD & { dow: number; hour: number } {
  const k = new Date(now.getTime() + KST_MS);
  return { y: k.getUTCFullYear(), m: k.getUTCMonth() + 1, d: k.getUTCDate(), dow: k.getUTCDay(), hour: k.getUTCHours() };
}
function addDays(a: YMD, n: number): YMD {
  const t = new Date(Date.UTC(a.y, a.m - 1, a.d + n));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}
function cmp(a: YMD, b: YMD): number {
  return Date.UTC(a.y, a.m - 1, a.d) - Date.UTC(b.y, b.m - 1, b.d);
}
function validYmd(a: YMD): boolean {
  const t = new Date(Date.UTC(a.y, a.m - 1, a.d));
  return t.getUTCFullYear() === a.y && t.getUTCMonth() === a.m - 1 && t.getUTCDate() === a.d;
}
function dowOf(a: YMD): number {
  return new Date(Date.UTC(a.y, a.m - 1, a.d)).getUTCDay();
}
const p2 = (n: number) => String(n).padStart(2, "0");
export function ymdStr(a: YMD): string {
  return `${a.y}-${p2(a.m)}-${p2(a.d)}`;
}
export function ymdLabel(a: YMD): string {
  return `${a.m}월 ${a.d}일(${DOW[dowOf(a)]})`;
}
function iso(a: YMD, h: number, mi: number): string {
  return `${ymdStr(a)}T${p2(h)}:${p2(mi)}:00+09:00`;
}

// ───────── 날짜 찾기 ─────────
interface Found {
  date: YMD;
  start: number;
  end: number;
}

function findDates(text: string, now: Date): Found[] {
  const t = todayKst(now);
  const today: YMD = { y: t.y, m: t.m, d: t.d };
  const out: Found[] = [];
  const taken: Array<[number, number]> = [];
  const free = (s: number, e: number) => taken.every(([a, b]) => e <= a || s >= b);
  const push = (date: YMD, s: number, e: number) => {
    if (!free(s, e) || !validYmd(date)) return;
    taken.push([s, e]);
    out.push({ date, start: s, end: e });
  };

  // 1) M월 D일
  for (const m of text.matchAll(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/g)) {
    const mo = Number(m[1]), d = Number(m[2]);
    let date: YMD = { y: today.y, m: mo, d };
    if (cmp(date, today) < 0) date = { ...date, y: today.y + 1 };
    push(date, m.index, m.index + m[0].length);
  }
  // 2) M/D, M.D (시간 10:30 과 구분)
  for (const m of text.matchAll(/(?<![\d:.])(\d{1,2})\s*[/.]\s*(\d{1,2})(?![\d:])/g)) {
    const mo = Number(m[1]), d = Number(m[2]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) continue;
    let date: YMD = { y: today.y, m: mo, d };
    if (cmp(date, today) < 0) date = { ...date, y: today.y + 1 };
    push(date, m.index, m.index + m[0].length);
  }
  // 3) 오늘/내일/모레/글피
  const rel: Record<string, number> = { 오늘: 0, 내일: 1, 모레: 2, 글피: 3 };
  for (const m of text.matchAll(/오늘|내일|모레|글피/g)) {
    push(addDays(today, rel[m[0]]), m.index, m.index + m[0].length);
  }
  // 4) (이번 주|다음 주)? X요일
  for (const m of text.matchAll(/(이번\s*주|이번|다음\s*주|담주|다다음\s*주)?\s*([월화수목금토일])요일?(?=[^가-힣]|$|에|날)/g)) {
    const target = DOW.indexOf(m[2]);
    const prefix = (m[1] ?? "").replace(/\s/g, "");
    let date: YMD;
    if (prefix === "다음주" || prefix === "담주" || prefix === "다다음주") {
      const monday = addDays(today, -((t.dow + 6) % 7));
      const weeks = prefix === "다다음주" ? 2 : 1;
      date = addDays(monday, weeks * 7 + ((target + 6) % 7));
    } else {
      let diff = (target - t.dow + 7) % 7;
      if (diff === 0 && prefix === "") diff = 7; // 오늘과 같은 요일을 그냥 말하면 다음 주
      date = addDays(today, diff);
    }
    // 단독 한 글자(예: "월")는 오탐이 많으므로 '요일' 또는 접두어가 있을 때만
    if (!m[0].includes("요") && !prefix) continue;
    push(date, m.index, m.index + m[0].length);
  }
  // 4-1) (이번)? 주일 = 일요일(교회 용어). 오늘이 일요일이면 오늘
  for (const m of text.matchAll(/(이번\s*|다음\s*)?주일(?![가-힣]*학교)/g)) {
    let diff = (0 - t.dow + 7) % 7;
    if ((m[1] ?? "").startsWith("다음")) diff += diff === 0 ? 7 : 7;
    push(addDays(today, diff), m.index, m.index + m[0].length);
  }
  // 5) D일 단독 (이번 달, 지났으면 다음 달)
  for (const m of text.matchAll(/(?<![\d월])(\d{1,2})\s*일(?![간])/g)) {
    const d = Number(m[1]);
    if (d < 1 || d > 31) continue;
    let date: YMD = { y: today.y, m: today.m, d };
    if (cmp(date, today) < 0 || !validYmd(date)) {
      const nm = today.m === 12 ? { y: today.y + 1, m: 1 } : { y: today.y, m: today.m + 1 };
      date = { ...nm, d };
    }
    push(date, m.index, m.index + m[0].length);
  }
  return out.sort((a, b) => a.start - b.start);
}

// ───────── 시간 찾기 ─────────
interface FoundTime {
  h: number;
  mi: number;
  ambiguous: boolean;
  alt: number | null; // 다른 해석의 시(24h)
  start: number;
  end: number;
}

function findTime(text: string): FoundTime | null {
  const re =
    /(새벽|아침|오전|점심|낮|오후|저녁|밤)?\s*(?:(\d{1,2})\s*:\s*(\d{2})|(\d{1,2})\s*시(?:\s*(반)|\s*(\d{1,2})\s*분)?)/;
  const m = re.exec(text);
  if (!m) return null;
  const marker = m[1] ?? "";
  let h = Number(m[2] ?? m[4]);
  const mi = m[3] ? Number(m[3]) : m[5] ? 30 : m[6] ? Number(m[6]) : 0;
  if (h > 24 || mi > 59) return null;
  let ambiguous = false;
  let alt: number | null = null;
  if (h >= 13 || h === 0) {
    // 24시간 표기 그대로
  } else if (["오후", "저녁", "밤"].includes(marker)) {
    if (h < 12) h += 12;
  } else if (["새벽", "아침", "오전"].includes(marker)) {
    if (h === 12) h = 0;
  } else if (marker === "점심" || marker === "낮") {
    if (h <= 5) h += 12; // 점심 1시 → 13시
  } else if (h === 12) {
    // 12시는 정오로 본다
  } else {
    ambiguous = true;
    if (h <= 6) {
      alt = h;
      h += 12;
    } else {
      alt = h + 12;
    }
  }
  return { h: h === 24 ? 0 : h, mi, ambiguous, alt, start: m.index, end: m.index + m[0].length };
}

// ───────── 장소·메모·분류 ─────────
const PLACE_SUFFIX =
  /^[A-Za-z0-9가-힣]*(구장|공원|식당|역|회관|센터|체육관|골프장|운동장|카페|호텔|펜션|학교|강당|공터|주차장|본점|점|홀|산|저수지|해수욕장|교회|성당|절|집)$/;
const STOP = new Set([
  "아침", "오전", "오후", "저녁", "점심", "새벽", "밤", "낮", "이번", "다음", "주", "에서", "누가", "엄마", "아빠",
]);

function findLocation(tokens: string[]): { text: string; idx: number[] } | null {
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.length >= 2 && PLACE_SUFFIX.test(tok) && !isActivity(tok) && !/^(큰|작은|우리|형|누나|언니|오빠|엄마|아빠|부모님)?집$/.test(tok)) {
      const prev = tokens[i - 1];
      if (prev && /^[가-힣]{2,4}$/.test(prev) && !STOP.has(prev) && !/(요일|시|분|일|월)$/.test(prev) && !isActivity(prev)) {
        return { text: `${prev} ${tok}`, idx: [i - 1, i] };
      }
      return { text: tok, idx: [i] };
    }
  }
  return null;
}

const ACTIVITY = /(파크골프|골프|등산|라운딩|정모|모임|회식|송년회|신년회|생신|제사|김장|여행|MT|엠티|동창회|향우회|산행|탁구|배드민턴|볼링|축구|족구|당구|미팅|회의|워크숍|저녁|점심|식사)/;
function isActivity(s: string): boolean {
  return ACTIVITY.test(s);
}

function guessGenre(text: string): Genre {
  if (/(교회|성당|주일|예배|미사|성가대|구역예배|셀모임|교구|전도회|여전도|남선교|권사|집사|장로|목사님|신부님|수녀님)/.test(text)) return "church";
  if (/(학부모|녹색어머니|급식\s*모니터|담임|학급|반모임|학교|MT|엠티|학과|과대|동아리|개강|종강)/i.test(text)) return "school";
  if (/(복지관|봉사|오전조|오후조|배식|무료급식|경로당)/.test(text)) return "welfare";
  if (/(엄마|아빠|어머니|아버지|부모님|생신|제사|명절|김장|할머니|할아버지|가족|형제|병간호|병원|설에|추석)/.test(text)) return "family";
  if (/(파크골프|골프|등산|산행|정모|라운딩|탁구|배드민턴|볼링|족구|축구|차량|카풀|동창|향우|종친|동문|동기|송년|신년|회식|2차|메뉴|모임)/.test(text)) return "club";
  return "free";
}

const CLAIM_RE = /(누가|맡아|맡을|맡기|할\s*사람|갈\s*사람|모시고|가져올|가져갈|태워\s*줄|태워줄|담당|해\s*줄\s*사람)/;
const CHOOSE_RE = /(언제가\s*좋|어디가\s*좋|뭐가\s*좋|언제\s*모일|언제\s*시간|언제\s*할|뭐\s*먹|정하자|정해요|투표|중에|중에서|아니면|\bor\b|고르)/;
// "어디서 모일까 A, B, C"처럼 쉼표 보기와 함께 올 때만 정하기로 본다
const CHOOSE_WEAK = /(어디서|어디로|어디|모일까|할까|갈까|먹을까|좋을까)/;
const TITLE_WORD = /^(메뉴|장소|날짜|시간|준비물|역할|담당)$/;
const FILLER = /^(어디서|어디로|갈까|먹을까|어디가|언제가|뭐가|어디|언제|뭐|중에|중에서|중|누가|가져올래|가져올|할래|할까|할까요|모일까|모일까요|좋아|좋을까|어때|있어|있어요|있나요|수|갈|모시고|사람|할|태워줄|태워|줄|해줄|정하자|투표|아니면|or|분|은|는|이|가|를|을|에|에서|좀|다들|우리|요|돼|되나요|될까|그날|날)$/;

function cleanTok(s: string): string {
  return s.replace(/[?!.,~…]+$/g, "").replace(/^[,]+/, "");
}

const CAP_SEG = /^(.{1,30}?)\s*(\d{1,3})\s*(명|자리|대|분)$/;
const LEAD_DATE = /^(이번\s*|다음\s*)?(주일|오늘|내일|모레|[월화수목금토일]요일)\s*/;

// 제목과 첫 칸을 가르는 말: "김장 봉사 | 배추 절이기 20명", "엄마 생신 준비 | 케이크 1명"
const HEAD_WORD = /^(봉사|당번|준비|행사|모집|담당|일손|자원봉사)$/;

/**
 * "주방 봉사 4명, 주차 안내 2명" → 칸 목록(정원 포함).
 * 날짜·시간을 지운 글(masked)로 나눈다 — 원문으로 나누면 "24일 김장 봉사 46명"처럼 숫자로 시작해 버려진다.
 * 첫 조각 앞부분이 제목이면 head로 돌려준다.
 */
function capacitySegments(masked: string): { slots: Slot[]; head: string } {
  const segs = masked.split(/[,，\n]|\s그리고\s/).map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  const out: Slot[] = [];
  let head = "";
  segs.forEach((seg, i) => {
    const m = CAP_SEG.exec(seg.replace(/[?!.~]+$/, "").replace(/\s*(이\s*)?(필요해요|필요합니다|필요|구해요|모집해요|모집)$/, ""));
    if (!m) return;
    let label = m[1].replace(LEAD_DATE, "").replace(/^(이번|다음)\s*/, "").trim();
    label = label.replace(/\s*(필요|구해요|모집)$/, "").trim();
    if (i === 0 && out.length === 0) {
      const w = label.split(" ");
      const h = w.map((x) => HEAD_WORD.test(x)).lastIndexOf(true);
      if (h >= 0 && h < w.length - 1) {
        head = w.slice(0, h + 1).join(" ");
        label = w.slice(h + 1).join(" ");
      }
    }
    if (!label || /^\d/.test(label)) return;
    out.push({ label: label.slice(0, 30), limit: Math.min(Number(m[2]), 200) });
  });
  return { slots: out, head };
}

/** 한 줄 파싱. now는 테스트 고정을 위해 주입 */
export function parseKoreanSchedule(input: string, now: Date = new Date()): ParseResult {
  const text = input.replace(/\s+/g, " ").trim().slice(0, 200);
  const dates = findDates(text, now);
  const time = findTime(text);

  // 날짜·시간 구간을 지운 나머지 토큰
  const mask = text.split("");
  const blank = (s: number, e: number) => {
    for (let i = s; i < e; i++) mask[i] = " ";
  };
  dates.forEach((d) => blank(d.start, d.end));
  if (time) blank(time.start, time.end);
  const rest = mask.join("").replace(/[,，]/g, " , ");
  let tokens = rest.split(" ").map(cleanTok).filter((x) => x.length > 0);

  // 메모: N팀/N명/N대
  const memoParts: string[] = [];
  let limitFromCount: number | null = null;
  tokens = tokens.filter((tk) => {
    const m = /^(\d{1,3})(팀|명|조)$/.exec(tk);
    if (m) {
      memoParts.push(tk);
      return false;
    }
    const c = /^(\d{1,2})(대|자리)$/.exec(tk);
    if (c) {
      limitFromCount = Number(c[1]);
      return false;
    }
    return true;
  });

  // 종류
  const cap = capacitySegments(mask.join(""));
  const capSlots = cap.slots;
  const capContext = capSlots.length >= 2 || (capSlots.length === 1 && /(봉사|당번|담당|모집|필요)/.test(text));
  let kind: Kind;
  if (capContext) kind = "claim";
  else if (CLAIM_RE.test(text)) kind = "claim";
  else if (CHOOSE_RE.test(text) || dates.length >= 2) kind = "choose";
  else if (CHOOSE_WEAK.test(text) && rest.split(",").filter((x) => x.trim()).length >= 2) kind = "choose";
  else if (dates.length === 1 || time) kind = "attend";
  else kind = /\?|까$|까요$/.test(text) ? "choose" : "attend";

  const loc = findLocation(tokens.filter((x) => x !== ","));
  const plain = tokens.filter((x) => x !== ",");
  const locIdxSet = new Set(loc?.idx ?? []);
  const words = plain.filter((_, i) => !locIdxSet.has(i));

  // 보기/칸 항목(날짜가 없을 때): 제목 단어(메뉴·준비물 등) 뒤 ~ 채움말 앞
  const itemWords: string[] = [];
  let titleWords: string[] = words;
  const twIdx = words.findIndex((w) => TITLE_WORD.test(w));
  if (dates.length < 2 && (kind === "choose" || kind === "claim")) {
    if (twIdx >= 0) {
      titleWords = words.slice(0, twIdx + 1);
      for (const w of words.slice(twIdx + 1)) {
        if (FILLER.test(w) || CLAIM_RE.test(w) || CHOOSE_RE.test(w)) break;
        itemWords.push(w);
      }
    } else if (/,/.test(rest)) {
      // 쉼표 목록
      const segs = rest.split(",").map((s) => s.trim()).filter(Boolean);
      if (segs.length >= 2) {
        const lastWords = segs[segs.length - 1].split(" ").map(cleanTok).filter(Boolean);
        const firstWords = segs[0].split(" ").map(cleanTok).filter(Boolean);
        const head = firstWords.slice(0, -1);
        itemWords.push(firstWords[firstWords.length - 1], ...segs.slice(1, -1), lastWords[0]);
        titleWords = head;
      }
    }
  }

  const titleCore = titleWords
    .filter((w) => !FILLER.test(w) && !CLAIM_RE.test(w) && !CHOOSE_RE.test(w) && !itemWords.includes(w))
    .filter((w) => !/^(이번|다음|주|에|까지)$/.test(w))
    .join(" ")
    .replace(/(을|를|은|는|에|의)$/u, "")
    .trim();

  let title = titleCore.slice(0, 40);
  if (capContext) {
    const lead = /(이번\s*|다음\s*)?주일/.exec(text)?.[0];
    title = lead
      ? `${lead.replace(/\s+/g, " ")} 봉사`
      : cap.head || (capSlots.length === 1 ? capSlots[0].label : `${capSlots[0].label} 신청`);
    if (!/봉사/.test(text) && lead) title = `${lead} 당번`;
  }
  if (!title) title = kind === "claim" ? "맡을 사람 찾아요" : kind === "choose" ? "함께 정해요" : "모임";

  const options: DateOption[] = [];
  const slots: Slot[] = [];
  const ambiguities: Ambiguity[] = [];
  let startsAt: string | null = null;

  if (kind === "attend") {
    const d = dates[0]?.date ?? (time ? nextDateForTime(now, time.h, time.mi) : null);
    if (d && time) {
      startsAt = iso(d, time.h, time.mi);
      if (time.ambiguous && time.alt !== null) {
        const altH = time.alt % 24;
        ambiguities.push({ field: "starts_at", options: [startsAt, iso(d, altH, time.mi)] });
      }
    } else if (d) {
      startsAt = null; // 날짜만 있고 시간 없음 → 확인 카드에서 입력
    }
  } else if (kind === "choose") {
    if (dates.length >= 2) dates.forEach((x) => options.push({ label: ymdLabel(x.date), date: ymdStr(x.date) }));
    else itemWords.forEach((w) => options.push({ label: w.slice(0, 20) }));
  } else if (capContext) {
    capSlots.forEach((c) => slots.push(c));
    if (dates[0]) startsAt = time ? iso(dates[0].date, time.h, time.mi) : null;
  } else {
    if (dates.length >= 1) dates.forEach((x) => slots.push({ label: ymdLabel(x.date), date: ymdStr(x.date), limit: 1 }));
    else if (itemWords.length) itemWords.forEach((w) => slots.push({ label: w.slice(0, 20), limit: 1 }));
    else slots.push({ label: title.split(" ").slice(-1)[0] || "담당", limit: limitFromCount ?? 1 });
    if (limitFromCount !== null && slots.length === 1) slots[0].limit = limitFromCount;
  }

  const complete =
    kind === "attend"
      ? startsAt !== null && ambiguities.length === 0
      : kind === "choose"
        ? options.length >= 2
        : slots.length >= 1;

  return {
    kind,
    genre: guessGenre(text),
    title,
    startsAt,
    location: loc && !(kind === "choose" && options.some((o) => loc.text.includes(o.label))) ? loc.text : null,
    memo: memoParts.length && !capContext ? memoParts.join(", ") : null,
    options,
    slots,
    ambiguities,
    complete,
  };
}

function nextDateForTime(now: Date, h: number, mi: number): YMD {
  const t = todayKst(now);
  const today: YMD = { y: t.y, m: t.m, d: t.d };
  const k = new Date(now.getTime() + KST_MS);
  const passed = h < k.getUTCHours() || (h === k.getUTCHours() && mi <= k.getUTCMinutes());
  return passed ? addDays(today, 1) : today;
}
