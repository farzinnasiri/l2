import { describe, expect, it } from "vitest";

import { generateTasks } from "./logic";
import { termId, type Term } from "../vocabulary/model";

function makeTerm(index: number): Term {
  const word = `term${index}`;
  return {
    id: termId(`term-${index}`),
    term: word,
    meanings: [{
      translation: `meaning ${index}`,
      contextPhrase: `I remember ${word} today.`,
      contextTranslation: `Context ${index}`,
    }],
    status: index % 5,
    reviewCount: index,
    lastReviewedAt: null,
    createdAt: index,
    updatedAt: index,
  };
}

describe("practice task generation", () => {
  it("keeps short sessions varied without requiring every audio variation", () => {
    const tasks = generateTasks(Array.from({ length: 5 }, (_, index) => makeTerm(index)), "short");

    expect(tasks).toHaveLength(10);
    expect(tasks.some((task) => task.type === "audio-recall" && task.response === "typing")).toBe(true);
    expect(tasks.some((task) => task.type === "audio-recall" && task.response === "scramble")).toBe(false);
    expect(tasks.some((task) => task.type === "sentence-scramble")).toBe(true);
  });

  it("includes both reconstruction styles and both audio responses in long sessions", () => {
    const tasks = generateTasks(Array.from({ length: 10 }, (_, index) => makeTerm(index)), "long");
    const sentenceVariations = tasks
      .filter((task) => task.type === "sentence-scramble")
      .map((task) => task.variation);

    expect(sentenceVariations).toContain("guided");
    expect(sentenceVariations).toContain("free");
    expect(tasks.some((task) => task.type === "audio-recall" && task.response === "typing")).toBe(true);
    expect(tasks.some((task) => task.type === "audio-recall" && task.response === "scramble")).toBe(true);
  });
});
