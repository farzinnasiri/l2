import { describe, expect, it } from "vitest";
import { contextAwareMeaningPrompt } from "./context-aware-meaning.prompt";

describe("context-aware meaning prompt", () => {
  it("requires the complete context sentence to be translated into English", () => {
    const prompt = contextAwareMeaningPrompt({
      term: "davanti a sé",
      contextSentence: "Quindi: lei sullo schermo, lui davanti a sé — non si",
      language: "Italian",
    });

    expect(prompt).toContain("contextTranslation: a natural English translation of the entire sentence context");
    expect(prompt).toContain("Never copy the Italian sentence into contextTranslation");
  });
});
