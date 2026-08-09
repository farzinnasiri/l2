import { describe, expect, it } from "vitest";
import { buildFlowPrompt } from "./flow.prompt";
import type { ReadingLabSession } from "@/domains/reading/model";

const session = {
  title: "I legami",
  topic: "amicizia",
  request: {
    topic: "amicizia",
    format: "article",
    length: "short",
    difficulty: "adaptive",
    language: "italian",
  },
  paragraphs: [{
    index: 0,
    text: "I legami forti crescono lentamente.",
    sentences: [{ index: 0, text: "I legami forti crescono lentamente.", translation: "Strong bonds grow slowly." }],
  }],
} as ReadingLabSession;

describe("Reading Lab flow prompt", () => {
  it("gives a verified selected passage priority without changing the learner message", () => {
    const prompt = buildFlowPrompt({
      kind: "reading_lab",
      session,
      selection: {
        text: "legami forti",
        context: "I legami forti crescono lentamente.",
      },
    });

    expect(prompt).toContain("VERIFIED SELECTED PASSAGE (PRIORITY)");
    expect(prompt).toContain("Selection: legami forti");
    expect(prompt).toContain("Sentence context: I legami forti crescono lentamente.");
  });
});
