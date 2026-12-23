import { describe, expect, it } from "vitest";
import { PHOTO_PROMPT, isJpeg, parsePhoto } from "./photo";
describe("사진 읽기", () => {
  it("앞뒤 말이 붙어도 목록만 꺼내고 긴 번호는 버린다", () => {
    const v = parsePhoto('네. {"items":[{"name":"계란","kind":"재료","amount":"15개","sure":true},{"name":"카드 12345678","kind":"기타"},{"name":"장조림","kind":"반찬","sure":false}],"hidden":2} 끝');
    expect(v).toEqual({ items: [{ name: "계란", kind: "재료", amount: "15개", sure: true }, { name: "장조림", kind: "반찬", amount: "", sure: false }], hidden: 2 });
  });
  it("엉뚱한 답은 null", () => { expect(parsePhoto("모르겠어요")).toBeNull(); expect(parsePhoto('{"a":1}')).toBeNull(); });
  it("JPEG만 받는다", () => { const b = new Uint8Array(600); expect(isJpeg(b)).toBe(false); b.set([255, 216, 255]); expect(isJpeg(b)).toBe(true); });
  it("안내문에 재료 이름이 들어 있다", () => expect(PHOTO_PROMPT).toContain("도토리묵"));
});
