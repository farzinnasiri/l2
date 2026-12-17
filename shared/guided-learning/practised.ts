import type { PracticePoint, PracticePointStatus } from "../coaching/practice";
import { MAX_PRACTICE_POINTS } from "../coaching/practice";
import type { GuidedLearningReview } from "./model";
import type { GuidedLearningRequirement, GuidedLearningRequirementAssessment } from "./topic";

const STATUS: Record<Exclude<GuidedLearningRequirementAssessment["result"], "not_assessed">, PracticePointStatus> = {
  struggling: "open",
  supported: "helped",
  independent: "independent",
};

/**
 * Learn with L2's language points, read from what the lesson already records: L2 assesses each
 * requirement as the learner answers, and the review records what was taught and achieved.
 */
export function guidedPractisedPoints(
  requirements: readonly GuidedLearningRequirement[],
  messages: readonly { role: string; assessments?: GuidedLearningRequirementAssessment[] }[],
  coverage?: GuidedLearningReview["coverage"],
): PracticePoint[] {
  const latest = new Map<string, PracticePointStatus>();
  for (const message of messages) {
    for (const assessment of message.assessments ?? []) {
      if (assessment.result !== "not_assessed") latest.set(assessment.requirementId, STATUS[assessment.result]);
    }
  }
  for (const item of coverage ?? []) {
    const status: PracticePointStatus | undefined = item.independentSuccess ? "independent"
      : item.understoodWithSupport ? "helped" : item.attempted ? "open" : undefined;
    if (status) latest.set(item.requirementId, status);
  }
  // Requirements can share an outcome; the learner sees one point, as strong as its weakest part.
  const points = new Map<string, PracticePoint>();
  for (const requirement of requirements) {
    const status = latest.get(requirement.id);
    if (!status) continue;
    const seen = points.get(requirement.outcome);
    if (!seen) points.set(requirement.outcome, { label: requirement.outcome, status, example: requirement.examples[0]?.target });
    else if (RANK[status] < RANK[seen.status]) seen.status = status;
  }
  return [...points.values()].slice(0, MAX_PRACTICE_POINTS);
}

const RANK: Record<PracticePointStatus, number> = { open: 0, helped: 1, independent: 2 };
