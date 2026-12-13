import { expect, it } from "vitest";
import { withRo } from "./korean";
it("로/으로", () => {
  expect(withRo("김순자")).toBe("로");
  expect(withRo("한정식집")).toBe("으로");
  expect(withRo("서울")).toBe("로");
  expect(withRo("ABC")).toBe("(으)로");
});
