import { describe, expect, it } from "vitest";
import type { ReadingParagraph } from "@backend/domains/reading/model";
import { readingPassages, resumeSentenceIndex, sentenceProgress } from "./reading-position";

function paragraph(index: number, texts: string[]): ReadingParagraph {
  return {
    index, text: texts.join(" "), translation: "Translation",
    sentences: texts.map((text, offset) => ({ text, translation: "Translation", index: 10 + offset })),
  };
}

describe("Reading Progress", () => {
  it("resumes the same global source sentence when switching between Sentence and Paragraph", () => {
    const { sentences, paragraphStarts, paragraphForSentence } = readingPassages([
      paragraph(12, ["One", "Two", "Three"]),
      paragraph(15, ["Four", "Five"]),
      { ...paragraph(20, []), text: "A legacy passage without sentences." },
    ]);
    const position = resumeSentenceIndex(4, sentenceProgress(4, sentences.length), sentences.length, paragraphStarts);
    expect(sentences[position].text).toBe("Five");
    const currentParagraph = paragraphForSentence[position];
    expect(sentences[paragraphStarts[currentParagraph]].text).toBe("Four");
    expect(sentences[paragraphStarts[currentParagraph + 1]].text).toBe("A legacy passage without sentences.");
  });

  it("converts legacy paragraph checkpoints while keeping exact source indexes authoritative", () => {
    const starts = [0, 8, 12];
    expect(resumeSentenceIndex(1, 33, 18, starts)).toBe(8);
    expect(resumeSentenceIndex(2, 66, 18, starts)).toBe(12);
    expect(resumeSentenceIndex(2, 67, 18, starts)).toBe(12);
    expect(resumeSentenceIndex(2, sentenceProgress(2, 18), 18, starts)).toBe(2);
    expect(resumeSentenceIndex(999, 30, 18, starts)).toBe(17);
    expect(sentenceProgress(999, 1000)).toBe(99);
  });
});
