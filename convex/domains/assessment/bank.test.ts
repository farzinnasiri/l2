import { describe, expect, it } from "vitest";
import { ITALIAN_BANK, publicTask, selectExamTasks } from "./bank";
import { gradeObjectiveTask } from "./objective_grading";

describe("Italian examination bank", () => {
  it("distinguishes incorrect answers from missing or unplayed evidence", () => {
    const tasks = selectExamTasks(0, []);
    const gap = tasks.find((task) => task.kind === "gap")!;
    if (gap.kind !== "gap") throw new Error("Expected a gap task.");
    const response = { taskId: gap.id, choices: [], text: "" };
    expect(gradeObjectiveTask(gap, response).score).toBeNull();
    expect(
      gradeObjectiveTask(gap, { ...response, text: "unrelated answer" }).score,
    ).toBe(0);
    expect(
      gradeObjectiveTask(gap, {
        ...response,
        text: ` ${gap.options[gap.answerIndex].toLocaleUpperCase("it")} `,
      }).score,
    ).toBe(100);
    const listening = tasks.find((task) => task.section === "listening")!;
    if (listening.kind !== "comprehension")
      throw new Error("Expected a listening task.");
    const answers = {
      taskId: listening.id,
      text: "",
      choices: listening.questions.map((question) => question.answerIndex),
    };
    expect(gradeObjectiveTask(listening, answers).score).toBeNull();
    expect(
      gradeObjectiveTask(listening, { ...answers, playbackCount: 1 }).score,
    ).toBe(100);
  });

  it("rotates unseen tasks and keeps answer keys and listening scripts off the client", () => {
    for (let level = 0; level <= 6; level++) {
      const first = selectExamTasks(level, [], () => 0);
      const next = selectExamTasks(
        level,
        first.map((task) => task.id),
        () => 0,
      );
      expect(new Set(first.map((task) => task.id)).size).toBe(first.length);
      for (const sample of next) {
        const group = next.filter(
          (task) =>
            task.level === sample.level && task.section === sample.section,
        );
        const freshAvailable = ITALIAN_BANK.filter(
          (task) =>
            task.level === sample.level &&
            task.section === sample.section &&
            !first.some((previous) => previous.id === task.id),
        ).length;
        const repeats = group.filter((task) =>
          first.some((previous) => previous.id === task.id),
        ).length;
        expect(repeats).toBe(Math.max(0, group.length - freshAvailable));
      }
      for (const task of first) {
        const visible = publicTask(task);
        expect(JSON.stringify(visible)).not.toMatch(
          /answerIndex|explanation|sampleResponse|criteria/,
        );
        if (visible.section === "listening")
          expect(visible).not.toHaveProperty("passage");
      }
    }
  });
});
