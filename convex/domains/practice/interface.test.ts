import { describe, expect, it } from "vitest";
import type { Id } from "../../_generated/dataModel";
import { validateExplicitPracticeTermIds } from "./interface";

const term = (value: string) => value as Id<"terms">;

describe("explicit practice term contract", () => {
  it("keeps the requested set intact when it fits the selected session size", () => {
    const ids = [term("a"), term("b"), term("c")];
    expect(validateExplicitPracticeTermIds(ids, 5)).toEqual(ids);
  });

  it("rejects duplicates and sets larger than the selected session size", () => {
    expect(() => validateExplicitPracticeTermIds([term("a"), term("a")], 5)).toThrow("unique");
    expect(() => validateExplicitPracticeTermIds(
      [term("a"), term("b"), term("c"), term("d"), term("e"), term("f")],
      5,
    )).toThrow("at most 5");
  });
});
