import { describe, expect, it } from "vitest";
import { dishes, parseNeis } from "./neis";
describe("급식 자료 읽기", () => {
  it("알레르기 번호와 우유, 흰죽을 뺀다", () => {
    expect(dishes("친환경현미찹쌀밥 <br/>흰죽 <br/>오향장육 (5.6.10.13)<br/>배추김치(자율) (9)<br/>우유 (2)<br/>배(GAP) <br/>나시고랭(인도네시아볶음밥) (1.5.6)")).toEqual(["친환경현미찹쌀밥", "오향장육", "배추김치", "배", "나시고랭(인도네시아볶음밥)"]);
  });
  it("자료 없음은 빈 목록, 그 밖의 오류는 던진다", () => {
    expect(parseNeis({ RESULT: { CODE: "INFO-200" } }, "schoolInfo")).toEqual({ total: 0, rows: [] });
    expect(() => parseNeis({ RESULT: { CODE: "ERROR-300" } }, "schoolInfo")).toThrow();
  });
});
