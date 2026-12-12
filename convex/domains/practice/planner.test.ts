import { describe, expect, it } from "vitest";

import { generateTasks, withRecallOptions } from "./planner";
import { assessPracticeTerm, type PracticeTask } from "../../../shared/practice/logic";
import { termId, type Term } from "../../../shared/vocabulary/model";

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

  it("uses two situations from the same meaning and preserves their indices across blank examples", () => {
    const term = makeTerm(0);
    term.meanings[0].examples.unshift({ text: "", translation: "" });
    term.meanings[0].examples.push({ text: "I will use term0 tomorrow.", translation: "Another context" });
    const tasks = generateTasks([term], "blank-example");
    expect(new Set(tasks.map((task) => task.exampleIndex))).toEqual(new Set([1, 2]));
    for (const task of tasks) {
      expect(task.term.meanings[task.meaningIndex].examples[task.exampleIndex].text).not.toBe("");
    }
  });

  it("keeps the original prompt and asks only for the target if no usable alternatives arrive", () => {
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
      id: "recall", type: "context-inference", response: "typing",
    });
  });

  it("starts with recognition and avoids unfamiliar reconstructions even on stretch", () => {
    const term = makeTerm(0);
    term.meanings[0].examples.unshift({
      text: "Three unfamiliar words term0 plus four more unknowns.",
      translation: "A difficult sentence",
    });
    const tasks = generateTasks([term], "beginner", { difficulty: "stretch" });
    expect(tasks[0]).toMatchObject({ type: "context-inference", exampleIndex: 1 });
    expect(tasks[0]).not.toHaveProperty("response");
    expect(tasks[1]).toMatchObject({ type: "meaning-recall", response: "typing" });
    term.status = 3;
    expect(generateTasks([term], "advanced")[1]).toMatchObject({
      type: "audio-recall", audioText: term.term, response: "typing",
    });
  });

  it("keeps a familiar sentence for guided practice while gentle offers more support", () => {
    const term = makeTerm(1);
    const familiarWords = ["i", "remember"];
    const [first, second] = generateTasks([term], "familiar", { familiarWords });
    expect(first).not.toHaveProperty("response");
    expect(second).toMatchObject({ type: "sentence-scramble", variation: "guided" });
    expect(generateTasks([term], "gentle", { familiarWords, difficulty: "gentle" })[1].type).toBe("meaning-recall");
    expect(generateTasks([term], "stretch", { familiarWords, difficulty: "stretch" })[0]).toMatchObject({ response: "typing" });
  });

  it("varies listening and sentence practice when all four tasks have familiar context", () => {
    const terms = [2, 3, 4, 7].map(makeTerm);
    const tasks = generateTasks(terms, "familiar", { familiarWords: ["i", "remember", "today"] });
    expect(tasks).toHaveLength(8);
    const variations = tasks.flatMap(task => task.type === "sentence-scramble" ? [task.variation]
      : task.type === "audio-recall" ? [task.response] : []);
    expect(new Set(variations)).toEqual(new Set(["guided", "free", "typing", "scramble"]));
  });

  it("does not mistake sentence order for evidence of target recall", () => {
    const tasks = generateTasks([makeTerm(1)], "familiar", { familiarWords: ["i", "remember"] });
    const right = { success: true, peeked: false };
    const wrong = { success: false, peeked: true };
    expect(assessPracticeTerm(tasks, {
      [tasks[0].id]: right, [tasks[1].id]: wrong,
    })).toEqual({ outcome: "promote", recalled: false, needsReview: false });
    expect(assessPracticeTerm(tasks, {
      [tasks[0].id]: wrong, [tasks[1].id]: right,
    })).toEqual({ outcome: "review", recalled: false, needsReview: true });
    expect(assessPracticeTerm(tasks, { [tasks[1].id]: wrong }).outcome).toBe("unassessed");
  });
});
