import { describe, expect, it } from "vitest";

import { matchPracticeAnswer } from "./answer-matching";

describe("practice answer matching", () => {
  it("ignores casing, surrounding punctuation, and apostrophe variants", () => {
    expect(matchPracticeAnswer("  L’acqua è fredda! ", "L'acqua è fredda.")).toBe("exact");
  });

  it("accepts a small transcription error without accepting a different sentence", () => {
    expect(matchPracticeAnswer("Il museo e qui", "Il museo è qui.")).toBe("close");
    expect(matchPracticeAnswer("La stazione è lontana", "Il museo è qui.")).toBe("incorrect");
  });
});
