import { describe, expect, it } from "vitest";
import { extractSelectionContext, extractSentenceSelectionContext } from "./selection";

describe("extractSelectionContext", () => {
  it("returns verifiable context for cropped and repeated selections", () => {
    const source = "Uno due tre quattro cinque sei legami forti nove dieci undici dodici tredici quattordici.";
    const context = extractSelectionContext(source, "legami forti");

    expect(source).toContain(context);
    expect(context).not.toContain("...");
    expect(context).toContain("legami forti");
    const repeatedSource = "Roma e antica. Roma e moderna.";
    const secondOccurrence = repeatedSource.lastIndexOf("Roma");

    expect(extractSentenceSelectionContext(repeatedSource, secondOccurrence, "Roma".length))
      .toBe("Roma e moderna.");
  });
});
