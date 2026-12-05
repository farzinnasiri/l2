import { EXAM_SECTIONS, type ExamReport, type ExamTaskResult } from "../../../shared/assessment/model";

export const ASSESSMENT_POLICY = {
  version: "italian-1",
  daysBetweenChecks: 7,
  sectionPass: 60,
  advanceScore: 70,
  maximumDecrease: 5,
  maximumIncrease: 20,
} as const;

/** These thresholds are product choices, not certification cut scores. */
export function buildExamReport(input: {
  id: string;
  startingLevel: number;
  currentProgress: number;
  results: ExamTaskResult[];
  totalTasks: Array<{ section: ExamTaskResult["section"] }>;
  feedback: string;
  strengths: string[];
  priorities: string[];
  now: number;
}): ExamReport {
  const sections = EXAM_SECTIONS.map(({ id: section }) => {
    const measured = input.results.filter(
      (result) => result.section === section && result.score !== null,
    );
    return {
      section,
      score: measured.length
        ? Math.round(
            measured.reduce((sum, result) => sum + result.score!, 0) /
              measured.length,
          )
        : null,
      assessedTasks: measured.length,
      totalTasks: input.totalTasks.filter((task) => task.section === section)
        .length,
    };
  });
  const complete = sections.every(
    (section) =>
      section.totalTasks > 0 && section.assessedTasks === section.totalTasks,
  );
  const measured = sections.filter((section) => section.score !== null);
  const score = measured.length
    ? Math.round(
        measured.reduce((sum, section) => sum + section.score!, 0) /
          measured.length,
      )
    : null;
  const nextLevel = Math.min(6, input.startingLevel + 1);
  const targetSections = EXAM_SECTIONS.map(({ id }) =>
    input.results.filter(
      (result) => result.section === id && result.level === nextLevel,
    ),
  );
  const targetPass = targetSections.every(
    (results) =>
      results.length > 0 &&
      results.every((result) => result.score !== null) &&
      results.reduce((sum, result) => sum + result.score!, 0) /
        results.length >=
        ASSESSMENT_POLICY.sectionPass,
  );
  const targetScore =
    targetSections.reduce(
      (sum, results) =>
        sum +
        (results.length
          ? results.reduce((total, result) => total + (result.score ?? 0), 0) /
            results.length
          : 0),
      0,
    ) / EXAM_SECTIONS.length;
  const advance =
    complete &&
    input.startingLevel < 6 &&
    targetPass &&
    targetScore >= ASSESSMENT_POLICY.advanceScore;
  const lowSections = EXAM_SECTIONS.filter(({ id }) => {
    const current = input.results.filter(
      (result) =>
        result.section === id &&
        result.level === input.startingLevel &&
        result.score !== null,
    );
    return (
      current.length > 0 &&
      current.reduce((sum, result) => sum + result.score!, 0) / current.length <
        45
    );
  }).length;
  const decision = !complete
    ? "incomplete"
    : advance
      ? "advance"
      : input.startingLevel > 0 && lowSections >= 2
        ? "offer_lower"
        : "stay";
  const previousProgress = Math.max(0, Math.min(100, input.currentProgress));
  const delta =
    complete && score !== null
      ? Math.max(
          -ASSESSMENT_POLICY.maximumDecrease,
          Math.min(
            ASSESSMENT_POLICY.maximumIncrease,
            Math.round((score - 60) / 2),
          ),
        )
      : 0;
  const proposedProgress = advance
    ? Math.max(
        0,
        Math.min(40, Math.round(targetScore - ASSESSMENT_POLICY.advanceScore)),
      )
    : Math.max(0, Math.min(100, previousProgress + delta));
  return {
    id: input.id,
    completedAt: input.now,
    startingLevel: input.startingLevel,
    assessedLevel: advance
      ? nextLevel
      : decision === "offer_lower"
        ? input.startingLevel - 1
        : input.startingLevel,
    score,
    sections,
    tasks: input.results,
    strengths: input.strengths,
    priorities: input.priorities,
    feedback: input.feedback,
    complete,
    progression: {
      decision,
      previousProgress,
      proposedProgress,
      progressDelta: advance ? 0 : proposedProgress - previousProgress,
      proposedLevel: advance ? nextLevel : input.startingLevel,
      decreaseCap: ASSESSMENT_POLICY.maximumDecrease,
      nextAvailableAt:
        input.now + ASSESSMENT_POLICY.daysBetweenChecks * 86_400_000,
    },
  };
}
