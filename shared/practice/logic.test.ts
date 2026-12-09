import { describe, expect, it } from "vitest";

import { generateTasks, withRecallOptions, type PracticeTask } from "./logic";
import { termId, type Term } from "../vocabulary/model";

function makeTerm(index: number): Term {
  const word = `term${index}`;
  return {
    id: termId(`term-${index}`),
    term: word,
    meanings: [{
      translation: `meaning ${index}`,
      examples: [{
        text: `I remember ${word} today.`,
        translation: `Context ${index}`,
      }],
    }],
    status: index % 5,
    reviewCount: index,
    lastReviewedAt: null,
    createdAt: index,
    updatedAt: index,
  };
}

describe("practice task generation", () => {
  it("asks for typed recall from Practicing onward, and offers choices before that", () => {
    const tasks = generateTasks([makeTerm(0), makeTerm(1), makeTerm(2), makeTerm(3), makeTerm(4)], "typed-recall");
    const first = (status: number) => tasks.find((task) => task.id === `${makeTerm(status).id}-1`)!;
    for (const status of [2, 3, 4]) {
      const task = first(status);
      expect(task.type === "meaning-recall" || task.type === "context-inference").toBe(true);
      expect("response" in task && task.response).toBe("typing");
    }
    expect(withRecallOptions(first(2), [])).toEqual(first(2));
    for (const status of [0, 1]) {
      const task = first(status);
      expect(task.type !== "audio-recall" && "response" in task && task.response === "typing").toBe(false);
    }
  });

  it("can exercise two situations saved under the same Meaning", () => {
    const term = makeTerm(0);
    term.meanings[0].examples.push({
      text: "Tomorrow I will use term0 again.",
      translation: "Another context",
    });

    const tasks = generateTasks([term], "two-examples");

    expect(new Set(tasks.map((task) => task.exampleIndex))).toEqual(new Set([0, 1]));
  });

  it("keeps the saved example indices when blank examples are skipped", () => {
    const term = makeTerm(0);
    term.meanings[0].examples.unshift({ text: "", translation: "" });
    term.meanings[0].examples.push({ text: "I will use term0 tomorrow.", translation: "Another context" });
    const tasks = generateTasks([term], "blank-example");
    expect(new Set(tasks.map((task) => task.exampleIndex))).toEqual(new Set([1, 2]));
    for (const task of tasks) {
      expect(task.term.meanings[task.meaningIndex].examples[task.exampleIndex].text).not.toBe("");
    }
  });

  it("uses only supplied recall alternatives and falls back to listening when none are usable", () => {
    const term = makeTerm(0);
    const task: PracticeTask = {
      id: "recall", term, meaningIndex: 0, exampleIndex: 0, type: "context-inference",
    };
    const withChoices = withRecallOptions(task, ["alternative", "ALTERNATIVE", " TERM0 ", "-"]);
    expect(withChoices.type).toBe("context-inference");
    if (withChoices.type === "context-inference") {
      expect(new Set(withChoices.options)).toEqual(new Set(["term0", "alternative"]));
    }
    expect(withRecallOptions(task, ["TERM0", "-", " "])).toMatchObject({
      id: "recall", type: "audio-recall", response: "typing",
      audioText: term.meanings[0].examples[0].text,
    });
  });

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
