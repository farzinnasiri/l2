import { describe, expect, it } from "vitest";
import { sentenceInsertionIndex } from "./sentence-drop";

describe("dropping a word into a sentence", () => {
  it("inserts within the nearest wrapped row even when another row is wider", () => {
    const words = [
      { x: 4, y: 4, width: 60, height: 44 },
      { x: 70, y: 4, width: 110, height: 44 },
      { x: 4, y: 54, width: 90, height: 44 },
      { x: 100, y: 54, width: 60, height: 44 },
    ];

    expect(sentenceInsertionIndex(words, { x: 12, y: 72 })).toBe(2);
    expect(sentenceInsertionIndex(words, { x: 108, y: 72 })).toBe(3);
    expect(sentenceInsertionIndex(words, { x: 270, y: 30 })).toBe(2);
    expect(sentenceInsertionIndex(words, { x: 270, y: 72 })).toBe(4);
  });
});
