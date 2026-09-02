import { describe, expect, it } from "vitest";
import type { Id } from "../../_generated/dataModel";
import { validateExplicitPracticeTermIds } from "./interface";

const term = (value: string) => value as Id<"terms">;

describe("explicit practice term contract", () => {
  it("preserves a valid set and rejects duplicate or oversized sets", () => {
    const ids = [term("a"), term("b"), term("c")];
    expect(validateExplicitPracticeTermIds(ids, 5)).toEqual(ids);
    expect(() => validateExplicitPracticeTermIds([term("a"), term("a")], 5)).toThrow("unique");
    expect(() => validateExplicitPracticeTermIds(
      [term("a"), term("b"), term("c"), term("d"), term("e"), term("f")],
      5,
    )).toThrow("at most 5");
  });
});
