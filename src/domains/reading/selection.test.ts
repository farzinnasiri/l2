import { describe, expect, it } from "vitest";
import { extractSelectionContext, extractSentenceSelectionContext } from "./selection";

describe("extractSelectionContext", () => {
  it("returns a verifiable source substring when a long sentence is cropped", () => {
    const source = "Uno due tre quattro cinque sei legami forti nove dieci undici dodici tredici quattordici.";
    const context = extractSelectionContext(source, "legami forti");

    expect(source).toContain(context);
    expect(context).not.toContain("...");
    expect(context).toContain("legami forti");
  });

  it("uses the selected occurrence when the same text appears twice", () => {
    const source = "Roma e antica. Roma e moderna.";
    const secondOccurrence = source.lastIndexOf("Roma");

    expect(extractSentenceSelectionContext(source, secondOccurrence, "Roma".length))
      .toBe("Roma e moderna.");
  });
});
