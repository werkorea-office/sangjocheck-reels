import { describe, expect, it } from "vitest";
import { draftFromVision, parseVisionText } from "./fromVision";

describe("사진 인식 결과 → 신청표", () => {
  it("교회 당번표", () => {
    const v = parseVisionText('설명 {"ok":true,"title":"12월 주일 봉사","mode":"claim","genre":"church","date":"2026-12-13","time":"11:00","slots":[{"label":"주방","capacity":4},{"label":"주차 안내","capacity":2},{"label":"주방","capacity":3}]} 끝');
    const d = draftFromVision(v!, null)!;
    expect(d.title).toBe("12월 주일 봉사");
    expect(d.slots.map((s) => [s.label, s.capacity])).toEqual([["주방", 4], ["주차 안내", 2]]);
    expect(d.startsAt).toBe("2026-12-13T11:00:00+09:00");
    expect(d.genre).toBe("church");
  });
  it("당번표가 아니면 null", () => {
    expect(draftFromVision(parseVisionText('{"ok":false,"reason":"풍경 사진"}')!, null)).toBeNull();
  });
  it("JSON이 아니면 null", () => {
    expect(parseVisionText("모르겠어요")).toBeNull();
  });
  it("인원 없음은 1, 정하기는 무제한, 고른 장르 우선", () => {
    const v = parseVisionText('{"ok":true,"mode":"choose","slots":[{"label":"짜장","capacity":null},{"label":"짬뽕","capacity":3}]}')!;
    const d = draftFromVision(v, "club")!;
    expect(d.slots.every((s) => s.capacity === null)).toBe(true);
    expect(d.genre).toBe("club");
    const c = draftFromVision(parseVisionText('{"ok":true,"slots":[{"label":"꽃꽂이","capacity":null}]}')!, null)!;
    expect(c.slots[0].capacity).toBe(1);
  });
});
