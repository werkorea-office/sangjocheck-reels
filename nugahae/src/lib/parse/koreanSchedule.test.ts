import { describe, expect, it } from "vitest";
import { parseKoreanSchedule as p } from "./koreanSchedule";

// 기준: 2026-12-11(금) 21:00 KST
const NOW = new Date("2026-12-11T12:00:00Z");
const P = (s: string) => p(s, NOW);

describe("참석(attend) — 날짜·시간", () => {
  it("토요일 아침 8시 A구장 파크골프, 4팀", () => {
    const r = P("토요일 아침 8시 A구장 파크골프, 4팀");
    expect(r.kind).toBe("attend");
    expect(r.startsAt).toBe("2026-12-12T08:00:00+09:00");
    expect(r.location).toBe("A구장");
    expect(r.memo).toBe("4팀");
    expect(r.ambiguities).toHaveLength(0);
    expect(r.title).toContain("파크골프");
    expect(r.genre).toBe("club");
    expect(r.complete).toBe(true);
  });
  it("이번 토요일 8시 → 오전 기본 + 모호함", () => {
    const r = P("이번 토요일 8시");
    expect(r.startsAt).toBe("2026-12-12T08:00:00+09:00");
    expect(r.ambiguities[0].options).toEqual(["2026-12-12T08:00:00+09:00", "2026-12-12T20:00:00+09:00"]);
    expect(r.complete).toBe(false);
  });
  it("다음 주 수요일 저녁 7시 반 회식", () => {
    const r = P("다음 주 수요일 저녁 7시 반 회식");
    expect(r.startsAt).toBe("2026-12-16T19:30:00+09:00");
    expect(r.title).toBe("회식");
    expect(r.genre).toBe("club");
  });
  it("12월 24일 오후 6시 송년회", () => {
    expect(P("12월 24일 오후 6시 송년회").startsAt).toBe("2026-12-24T18:00:00+09:00");
  });
  it("내일 2시 → 오후 기본 + 모호함", () => {
    const r = P("내일 2시");
    expect(r.startsAt).toBe("2026-12-12T14:00:00+09:00");
    expect(r.ambiguities[0].options[1]).toBe("2026-12-12T02:00:00+09:00");
  });
  it("1/3 점심 12시 신년회 → 다음 해", () => {
    expect(P("1/3 점심 12시 신년회").startsAt).toBe("2027-01-03T12:00:00+09:00");
  });
  it("금요일 9시 → 오늘이 금요일이므로 다음 금요일", () => {
    const r = P("금요일 9시");
    expect(r.startsAt).toBe("2026-12-18T09:00:00+09:00");
    expect(r.ambiguities).toHaveLength(1);
  });
  it("모레 오전 10:30 충주 탄금공원", () => {
    const r = P("모레 오전 10:30 충주 탄금공원");
    expect(r.startsAt).toBe("2026-12-13T10:30:00+09:00");
    expect(r.location).toBe("충주 탄금공원");
  });
  it("오늘 저녁 7시 → 오늘", () => {
    expect(P("오늘 저녁 7시 번개").startsAt).toBe("2026-12-11T19:00:00+09:00");
  });
  it("글피 오후 3시", () => {
    expect(P("글피 오후 3시 모임").startsAt).toBe("2026-12-14T15:00:00+09:00");
  });
  it("12.31 밤 11시", () => {
    expect(P("12.31 밤 11시 해맞이").startsAt).toBe("2026-12-31T23:00:00+09:00");
  });
  it("18:00 24시간 표기는 모호하지 않음", () => {
    const r = P("12월 20일 18:00 동창회");
    expect(r.startsAt).toBe("2026-12-20T18:00:00+09:00");
    expect(r.ambiguities).toHaveLength(0);
    expect(r.genre).toBe("club");
  });
  it("3시 20분", () => {
    expect(P("내일 오후 3시 20분 회의").startsAt).toBe("2026-12-12T15:20:00+09:00");
  });
  it("새벽 5시 등산", () => {
    const r = P("일요일 새벽 5시 등산 소백산");
    expect(r.startsAt).toBe("2026-12-13T05:00:00+09:00");
    expect(r.location).toBe("소백산");
  });
  it("점심 1시 → 13시", () => {
    expect(P("월요일 점심 1시 식사").startsAt).toBe("2026-12-14T13:00:00+09:00");
  });
  it("지난 날짜는 다음 해", () => {
    expect(P("12월 1일 오후 7시 모임").startsAt).toBe("2027-12-01T19:00:00+09:00");
  });
  it("이번 주 일요일", () => {
    expect(P("이번 주 일요일 오후 2시").startsAt).toBe("2026-12-13T14:00:00+09:00");
  });
  it("다다음 주 화요일", () => {
    expect(P("다다음 주 화요일 오전 9시").startsAt).toBe("2026-12-22T09:00:00+09:00");
  });
  it("날짜만 있고 시간 없음 → 미완성", () => {
    const r = P("12월 26일 송년회");
    expect(r.kind).toBe("attend");
    expect(r.startsAt).toBeNull();
    expect(r.complete).toBe(false);
  });
  it("12시는 정오", () => {
    const r = P("내일 12시 점심");
    expect(r.startsAt).toBe("2026-12-12T12:00:00+09:00");
    expect(r.ambiguities).toHaveLength(0);
  });
  it("큰형 집은 장소로 잡지 않음(가족 호칭+집)", () => {
    expect(P("토요일 오후 6시 큰집 생신").location).toBeNull();
  });
  it("A식당", () => {
    expect(P("금요일 저녁 7시 한우식당 회식").location).toBe("한우식당");
  });
  it("생신은 가족 카드", () => {
    expect(P("토요일 오후 6시 아버지 생신 저녁").genre).toBe("family");
  });
});

describe("정하기(choose)", () => {
  it("다들 언제 시간 돼? → 보기 없음", () => {
    const r = P("다들 언제 시간 돼?");
    expect(r.kind).toBe("choose");
    expect(r.options).toHaveLength(0);
    expect(r.complete).toBe(false);
  });
  it("설에 언제 모일까? 2월 9일, 2월 10일", () => {
    const r = P("설에 언제 모일까? 2월 9일, 2월 10일");
    expect(r.kind).toBe("choose");
    expect(r.options.map((o) => o.date)).toEqual(["2027-02-09", "2027-02-10"]);
    expect(r.options[0].label).toBe("2월 9일(화)");
    expect(r.genre).toBe("family");
  });
  it("9일, 10일 → 이번 달 지났으므로 다음 달", () => {
    const r = P("언제 모일까? 9일, 10일");
    expect(r.options.map((o) => o.date)).toEqual(["2027-01-09", "2027-01-10"]);
  });
  it("회식 메뉴 짜장 짬뽕 탕수육 중에", () => {
    const r = P("회식 메뉴 짜장 짬뽕 탕수육 중에");
    expect(r.kind).toBe("choose");
    expect(r.options.map((o) => o.label)).toEqual(["짜장", "짬뽕", "탕수육"]);
    expect(r.title).toBe("회식 메뉴");
  });
  it("송년회 23일 아니면 26일", () => {
    const r = P("송년회 23일 아니면 26일");
    expect(r.kind).toBe("choose");
    expect(r.options.map((o) => o.date)).toEqual(["2026-12-23", "2026-12-26"]);
    expect(r.title).toBe("송년회");
  });
  it("날짜 두 개면 정하기", () => {
    expect(P("동창회 12/27, 1/3").kind).toBe("choose");
  });
  it("장소 정하기 쉼표 목록", () => {
    const r = P("김장 장소 큰집, 작은집 어디가 좋아?");
    expect(r.kind).toBe("choose");
    expect(r.options.map((o) => o.label)).toEqual(["큰집", "작은집"]);
  });
  it("투표 키워드", () => {
    expect(P("여행지 투표 제주 부산 강릉").kind).toBe("choose");
  });
  it("물음표만 있고 날짜 없음 → 정하기", () => {
    expect(P("이번 모임 어떻게 할까?").kind).toBe("choose");
  });
});

describe("맡기(claim)", () => {
  it("18일, 25일 엄마 병원 누가 모시고 갈 수 있어?", () => {
    const r = P("18일, 25일 엄마 병원 누가 모시고 갈 수 있어?");
    expect(r.kind).toBe("claim");
    expect(r.slots.map((s) => s.date)).toEqual(["2026-12-18", "2026-12-25"]);
    expect(r.slots[0].label).toBe("12월 18일(금)");
    expect(r.title).toBe("엄마 병원");
    expect(r.memo).toBeNull();
    expect(r.genre).toBe("family");
  });
  it("김장 준비물 배추 고춧가루 김치통 누가 가져올래", () => {
    const r = P("김장 준비물 배추 고춧가루 김치통 누가 가져올래");
    expect(r.kind).toBe("claim");
    expect(r.slots.map((s) => s.label)).toEqual(["배추", "고춧가루", "김치통"]);
    expect(r.title).toBe("김장 준비물");
  });
  it("정모 차량 2대 태워줄 사람", () => {
    const r = P("정모 차량 2대 태워줄 사람");
    expect(r.kind).toBe("claim");
    expect(r.slots).toEqual([{ label: "차량", limit: 2 }]);
    expect(r.genre).toBe("club");
  });
  it("누가 키워드 단독", () => {
    const r = P("회비 걷기 누가 맡아줄래");
    expect(r.kind).toBe("claim");
    expect(r.slots).toHaveLength(1);
  });
  it("담당 정하기는 맡기", () => {
    expect(P("체육대회 간식 담당").kind).toBe("claim");
  });
  it("맡기 칸 기본 한도 1", () => {
    expect(P("18일 병원 누가 갈래").slots[0].limit).toBe(1);
  });
});

describe("정원 있는 칸 목록", () => {
  it("이번 주일 주방 봉사 4명, 주차 안내 2명, 성가대 간식 2명", () => {
    const r = P("이번 주일 주방 봉사 4명, 주차 안내 2명, 성가대 간식 2명");
    expect(r.kind).toBe("claim");
    expect(r.slots).toEqual([
      { label: "주방 봉사", limit: 4 },
      { label: "주차 안내", limit: 2 },
      { label: "성가대 간식", limit: 2 },
    ]);
    expect(r.title).toBe("이번 주일 봉사");
    expect(r.genre).toBe("church");
    expect(r.memo).toBeNull();
  });
  it("복지관 오전조 5명, 오후조 5명", () => {
    const r = P("복지관 배식 오전조 5명, 오후조 5명");
    expect(r.slots.map((s) => s.limit)).toEqual([5, 5]);
    expect(r.genre).toBe("welfare");
  });
  it("봉사 문맥이면 한 칸도 정원 있는 맡기", () => {
    const r = P("토요일 경로당 봉사 3명 필요");
    expect(r.kind).toBe("claim");
    expect(r.slots[0].limit).toBe(3);
  });
  it("주일은 일요일", () => {
    expect(P("이번 주일 오전 11시 예배 후 점심").startsAt).toBe("2026-12-13T11:00:00+09:00");
  });
  it("4팀은 칸이 아니라 메모", () => {
    expect(P("토요일 아침 8시 A구장 파크골프, 4팀").kind).toBe("attend");
  });
});

describe("장르 추정", () => {
  it("교회", () => {
    expect(P("이번 주일 주방 봉사 1부 2부 누가 할래").genre).toBe("church");
  });
  it("성당 성가대 간식", () => {
    expect(P("성가대 간식 담당 12월 20일").genre).toBe("church");
  });
  it("복지관", () => {
    expect(P("복지관 배식 오전조 오후조 담당").genre).toBe("welfare");
  });
  it("학부모", () => {
    expect(P("녹색어머니 교통봉사 월 화 수 담당").genre).toBe("school");
  });
});

describe("기타", () => {
  it("빈 내용도 오류 없이", () => {
    const r = P("   ");
    expect(r.kind).toBe("attend");
    expect(r.complete).toBe(false);
    expect(r.title).toBe("모임");
  });
  it("200자 넘으면 자름", () => {
    expect(() => P("가".repeat(500))).not.toThrow();
  });
  it("학교 카드", () => {
    expect(P("MT 참석 여부 3월 6일 오전 10시").genre).toBe("school");
  });
  it("관계없는 숫자는 날짜로 안 봄", () => {
    const r = P("회비 3만원 정모");
    expect(r.startsAt).toBeNull();
  });
  it("제목 40자 이하", () => {
    expect(P("아주 ".repeat(30) + "토요일 8시").title.length).toBeLessThanOrEqual(40);
  });
  it("now 기본값으로도 동작", () => {
    expect(() => p("토요일 8시")).not.toThrow();
  });
});

describe("설명서 예시 문장", () => {
  const N = new Date("2026-12-12T05:00:00Z");
  it("김장 봉사 46명 → 정원 46명 한 칸", () => {
    const r = p("12월 24일 김장 봉사 46명", N);
    expect(r.kind).toBe("claim");
    expect(r.genre).toBe("welfare");
    expect(r.title).toBe("김장 봉사");
    expect(r.slots).toEqual([{ label: "김장 봉사", limit: 46 }]);
  });
  it("제목 + 여러 칸: 첫 칸이 빠지지 않는다", () => {
    const r = p("12월 24일 오전 9시 김장 봉사 배추 절이기 20명, 양념 버무리기 20명, 포장 배달 6명", N);
    expect(r.title).toBe("김장 봉사");
    expect(r.startsAt).toBe("2026-12-24T09:00:00+09:00");
    expect(r.slots.map((s) => [s.label, s.limit])).toEqual([["배추 절이기", 20], ["양념 버무리기", 20], ["포장 배달", 6]]);
  });
  it("가족 준비물 맡기", () => {
    const r = p("엄마 생신 준비 케이크 1명, 꽃 1명, 운전 1명", N);
    expect(r.genre).toBe("family");
    expect(r.title).toBe("엄마 생신 준비");
    expect(r.slots.map((s) => s.label)).toEqual(["케이크", "꽃", "운전"]);
  });
  it("어디서 모일까 + 쉼표 보기 → 정하기", () => {
    const r = p("12월 25일 엄마 생신 어디서 모일까 큰집, 한정식집, 우리집", N);
    expect(r.kind).toBe("choose");
    expect(r.title).toBe("엄마 생신");
    expect(r.options.map((o) => o.label)).toEqual(["큰집", "한정식집", "우리집"]);
    expect(r.location).toBeNull();
  });
  it("보기 없는 '모일까'는 그대로 참석", () => {
    expect(p("토요일 저녁 7시 모일까?", N).kind).toBe("attend");
  });
  it("탁구 정기전 참석", () => {
    const r = p("토요일 오후 2시 탁구 정기전 참석", N);
    expect(r.kind).toBe("attend");
    expect(r.genre).toBe("club");
    expect(r.startsAt).toBe("2026-12-19T14:00:00+09:00");
  });
});
