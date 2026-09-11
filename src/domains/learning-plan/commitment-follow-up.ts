import type { PlanningDraft } from "./planning-draft";

type CommitmentAttempt = {
  commitmentId?: string;
};

export function addressedCommitmentIds(attempts: readonly CommitmentAttempt[]) {
  return new Set(
    attempts.flatMap((attempt) =>
      attempt.commitmentId ? [attempt.commitmentId] : [],
    ),
  );
}

function asAddressedSet(
  addressed: ReadonlySet<string> | readonly CommitmentAttempt[],
): ReadonlySet<string> {
  if (isAttemptList(addressed)) return addressedCommitmentIds(addressed);
  return addressed;
}

function isAttemptList(
  addressed: ReadonlySet<string> | readonly CommitmentAttempt[],
): addressed is readonly CommitmentAttempt[] {
  return Array.isArray(addressed);
}

export function nextUnaddressedCommitment(
  plan: PlanningDraft | null | undefined,
  addressed: ReadonlySet<string> | readonly CommitmentAttempt[],
) {
  if (!plan?.commitments?.length) return null;
  const activeGoalIds = new Set(
    plan.goals
      .filter(
        (goal) => goal.priority === "focus" || goal.priority === "maintain",
      )
      .map((goal) => goal.id),
  );
  const addressedIds = asAddressedSet(addressed);
  return (
    plan.commitments.find(
      (commitment) =>
        activeGoalIds.has(commitment.goalId) && !addressedIds.has(commitment.id),
    ) ?? null
  );
}

export function dueCommitment(
  plan: PlanningDraft | null | undefined,
  addressed: ReadonlySet<string> | readonly CommitmentAttempt[],
  localDate: string,
) {
  const commitment = nextUnaddressedCommitment(plan, addressed);
  if (!commitment || commitment.targetDate > localDate) return null;
  const goal = plan?.goals.find((item) => item.id === commitment.goalId);
  if (!goal) return null;
  return {
    ...commitment,
    goalTitle: goal.title,
    timing:
      commitment.targetDate < localDate
        ? ("overdue" as const)
        : ("due" as const),
  };
}
