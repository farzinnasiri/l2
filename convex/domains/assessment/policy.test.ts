import { describe, expect, it } from "vitest";
import { buildExamReport } from "./policy";
import { EXAM_SECTIONS, type ExamTaskResult } from "../../../shared/assessment/model";

function sitting(currentScore: number, targetScore: number, level = 2) {
  return EXAM_SECTIONS.flatMap(({ id: section }) =>
    [level, Math.min(6, level + 1)].map((taskLevel, index): ExamTaskResult => ({
      taskId: `${section}.${index}`,
      section,
      level: taskLevel,
      score: index ? targetScore : currentScore,
      feedback: "",
      evidence: "",
      pronunciationAssessed: false,
    })),
  );
}
function report(
  results: ExamTaskResult[],
  startingLevel = 2,
  currentProgress = 39,
) {
  return buildExamReport({
    id: "examination",
    startingLevel,
    currentProgress,
    results,
    totalTasks: results,
    feedback: "",
    strengths: [],
    priorities: [],
    now: Date.UTC(2026, 9, 7),
  });
}

describe("examination level decisions", () => {
  it("advances from zero only when every next-level skill meets its floor", () => {
    const results = sitting(90, 80, 0);
    expect(report(results, 0).progression).toMatchObject({
      decision: "advance",
      proposedLevel: 1,
      proposedProgress: 10,
    });
    results.find(
      (task) => task.section === "speaking" && task.level === 1,
    )!.score = 59;
    expect(report(results, 0).progression.decision).toBe("stay");
  });

  it("withholds a level decision and progress adjustment when evidence is missing", () => {
    const results = sitting(100, 100);
    results.find((task) => task.section === "speaking")!.score = null;
    expect(report(results).progression).toMatchObject({
      decision: "incomplete",
      proposedLevel: 2,
      proposedProgress: 39,
      progressDelta: 0,
    });
  });

  it("does not suggest moving down because the next level is difficult", () => {
    const result = report(sitting(75, 0));
    expect(result.progression).toMatchObject({
      decision: "stay",
      proposedLevel: 2,
      proposedProgress: 34,
      progressDelta: -5,
    });
  });

  it("offers a lower level without applying it and bounds progress at zero", () => {
    const result = report(sitting(10, 0), 2, 3);
    expect(result.assessedLevel).toBe(1);
    expect(result.progression).toMatchObject({
      decision: "offer_lower",
      proposedLevel: 2,
      proposedProgress: 0,
      progressDelta: -3,
    });
    expect(result.progression.nextAvailableAt - result.completedAt).toBe(
      7 * 86_400_000,
    );
  });
});
