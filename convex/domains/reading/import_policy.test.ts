import { describe, expect, it } from "vitest";
import {
  assertImportPreserved,
  preservedWordRatio,
  type CanonicalImportedReading,
} from "./import_policy";

function readingWith(text: string): CanonicalImportedReading {
  return {
    title: "Title",
    topic: "Topic",
    paragraphs: [{
      text,
      translation: "Translation",
      index: 0,
      sentences: [{ text, translation: "Translation", index: 0 }],
    }],
  };
}

describe("reading import preservation", () => {
  it("rejects destructive imports while allowing normal cleanup", () => {
    const source = Array.from({ length: 100 }, (_, index) => `parola${index}`).join(" ");
    const destructiveReading = readingWith("parola1 parola2 parola3");

    expect(preservedWordRatio(source, destructiveReading)).toBe(0.03);
    expect(() => assertImportPreserved(source, destructiveReading)).toThrow("discarded too much source text");

    const cleanedReading = readingWith(Array.from({ length: 80 }, (_, index) => `parola${index}`).join(" "));
    expect(() => assertImportPreserved(source, cleanedReading)).not.toThrow();
  });
});
