import type { PlanningDraft } from "./planning-draft";
import { nextUnaddressedCommitment } from "./commitment-follow-up";

export type PlanAwarenessGoal = {
  title: string;
  targetDate: string | null;
};

export type PlanAwarenessCommitment = {
  title: string;
  targetDate: string;
};

export type PlanAwarenessNearest = PlanAwarenessCommitment & {
  goalTitle: string;
  proof: string;
  timing: "upcoming" | "due" | "overdue";
};

export type PlanAwareness = {
  localDate: string;
  goals: PlanAwarenessGoal[];
  nearest: PlanAwarenessNearest | null;
  later: PlanAwarenessCommitment[];
};

function isActiveGoal(priority: PlanningDraft["goals"][number]["priority"]) {
  return priority === "focus" || priority === "maintain";
}

export function planAwareness(
  plan: PlanningDraft | null | undefined,
  addressed: ReadonlySet<string>,
  localDate: string,
): PlanAwareness | null {
  if (!plan) return null;
  const goals = plan.goals
    .filter((goal) => isActiveGoal(goal.priority))
    .map((goal) => ({ title: goal.title, targetDate: goal.targetDate }));
  if (!goals.length) return null;

  const nearest = nextUnaddressedCommitment(plan, addressed);
  const nearestGoal = nearest
    ? plan.goals.find((goal) => goal.id === nearest.goalId)
    : null;
  const later = (plan.commitments ?? [])
    .filter((commitment) => {
      const goal = plan.goals.find((item) => item.id === commitment.goalId);
      return Boolean(
        goal
        && isActiveGoal(goal.priority)
        && !addressed.has(commitment.id)
        && commitment.id !== nearest?.id,
      );
    })
    .map((commitment) => ({
      title: commitment.title,
      targetDate: commitment.targetDate,
    }));

  return {
    localDate,
    goals,
    nearest: nearest && nearestGoal
      ? {
          title: nearest.title,
          targetDate: nearest.targetDate,
          goalTitle: nearestGoal.title,
          proof: nearest.proof,
          timing: nearest.targetDate > localDate
            ? "upcoming"
            : nearest.targetDate === localDate
              ? "due"
              : "overdue",
        }
      : null,
    later,
  };
}
