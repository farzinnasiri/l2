import { describe, expect, it } from "vitest";
import { contextAwareMeaningPrompt } from "./context-aware-meaning.prompt";

describe("context-aware meaning prompt", () => {
  it("uses the source context to produce two standalone examples for one meaning", () => {
    const prompt = contextAwareMeaningPrompt({
      term: "davanti a sé",
      contextSentence: "Quindi: lei sullo schermo, lui davanti a sé — non si",
      language: "Italian",
    });

    expect(prompt).toContain("examples: exactly two short, natural, standalone Italian sentences");
    expect(prompt).toContain("preserve the source sentence when it is already natural and self-contained");
    expect(prompt).toContain("same meaning in a different ordinary situation");
  });
});
