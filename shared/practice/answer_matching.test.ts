import { describe, expect, it } from "vitest";

import { matchPracticeAnswer } from "./answer_matching";

describe("practice answer matching", () => {
  it("distinguishes normalized, close, and incorrect answers", () => {
    expect(matchPracticeAnswer("  L’acqua è fredda! ", "L'acqua è fredda.")).toBe("exact");
    expect(matchPracticeAnswer("Il museo e qui", "Il museo è qui.")).toBe("close");
    expect(matchPracticeAnswer("La stazione è lontana", "Il museo è qui.")).toBe("incorrect");
  });
});
