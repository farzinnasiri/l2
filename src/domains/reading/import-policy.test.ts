import { describe, expect, it } from "vitest";
import {
  assertImportPreserved,
  preservedWordRatio,
  type CanonicalImportedReading,
} from "./import-policy";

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
  it("rejects schema-valid output that discards most of the source", () => {
    const source = Array.from({ length: 100 }, (_, index) => `parola${index}`).join(" ");
    const reading = readingWith("parola1 parola2 parola3");

    expect(preservedWordRatio(source, reading)).toBe(0.03);
    expect(() => assertImportPreserved(source, reading)).toThrow("discarded too much source text");
  });

  it("allows normal cleanup without requiring byte-for-byte identity", () => {
    const source = Array.from({ length: 100 }, (_, index) => `parola${index}`).join(" ");
    const reading = readingWith(Array.from({ length: 80 }, (_, index) => `parola${index}`).join(" "));

    expect(() => assertImportPreserved(source, reading)).not.toThrow();
  });
});
