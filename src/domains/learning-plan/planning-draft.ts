import { z } from "zod";

const text = (max: number) => z.string().trim().min(1).max(max);
const goalIdentitySchema = z.object({ id: text(80), title: text(160) });
const planningGoalSchema = goalIdentitySchema.extend({
  priority: z.enum(["focus", "maintain", "waiting", "achieved"]),
  reason: text(400),
  targetDate: text(120).nullable(),
  proof: text(600),
  revisitWhen: text(200),
  // Older saved plans predate explicit support mappings.
  supportsGoalIds: z.array(text(80)).max(20).optional(),
});
const planningCommitmentSchema = z.object({
  id: text(80),
  goalId: text(80),
  title: text(160),
  targetDate: text(10),
  proof: text(400),
  ifStuck: text(250),
});

export const planningDraftSchema = z.object({
  title: text(160),
  weeklyMinutes: z.number().int().min(0).max(10_080),
  weeklyRhythm: text(600),
  goals: z.array(planningGoalSchema).min(1),
  // Older saved plans predate dated real-world commitments.
  commitments: z.array(planningCommitmentSchema).max(24).optional(),
  activities: z.array(
    z.object({
      id: text(80),
      goalIds: z.array(text(80)).min(1),
      title: text(120),
      action: text(500),
      proof: text(400),
      minutes: z.number().int().min(1).max(120),
      weeklyAttempts: z.number().int().min(1).max(21),
      when: text(160),
      ifStuck: text(250),
      ifReady: text(250),
    }),
  ),
  firstActivityId: text(80).nullable(),
  checkIn: z.object({ goalId: text(80), when: text(120), question: text(200) }),
  assumptions: z.array(text(300)).max(4),
});

const generatedPlanningDraftSchema = planningDraftSchema.extend({
  goals: z
    .array(
      planningGoalSchema.extend({
        // Strict structured output requires every property to be present.
        supportsGoalIds: z.array(text(80)).max(20),
      }),
    )
    .min(1),
  commitments: z.array(planningCommitmentSchema).max(24),
});

export const planningReplySchema = z.object({
  stage: z.enum(["direction", "fit", "review"]),
  understanding: z.object({
    goals: z.array(goalIdentitySchema),
    startingPoint: text(180).nullable(),
    availability: text(120).nullable(),
  }),
  content: text(700),
  suggestions: z.array(text(100)).max(4),
  plan: generatedPlanningDraftSchema.nullable(),
});

export type PlanningDraft = z.infer<typeof planningDraftSchema>;
type GeneratedPlanningReply = z.infer<typeof planningReplySchema>;
export type PlanningReply = Omit<GeneratedPlanningReply, "plan"> & {
  plan: PlanningDraft | null;
};

export function plannedWeeklyMinutes(plan: PlanningDraft) {
  return plan.activities.reduce(
    (sum, activity) => sum + activity.minutes * activity.weeklyAttempts,
    0,
  );
}

function selectedPlanningGoalId(title: string) {
  let hash = 2166136261;
  for (const character of title.toLocaleLowerCase()) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  const slug = title
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `chosen-${slug || "goal"}-${(hash >>> 0).toString(36)}`;
}

export function captureSelectedPlanningGoals(
  reply: PlanningReply,
  selectedAmbitions: string[],
): PlanningReply {
  if (!selectedAmbitions.length) return reply;
  const seen = new Set<string>();
  const goals = selectedAmbitions.flatMap((title) => {
    const normalized = title.toLocaleLowerCase();
    if (seen.has(normalized)) return [];
    seen.add(normalized);
    return [{ id: selectedPlanningGoalId(title), title }];
  });
  return {
    ...reply,
    understanding: { ...reply.understanding, goals },
    // Opening selections are the authoritative ambitions. L2 discusses their
    // grouping before proposing a coordinated plan with stable identities.
    plan: null,
  };
}

export function preserveCapturedPlanningGoals(
  reply: PlanningReply,
  capturedGoals: Array<{ id: string; title: string }>,
): PlanningReply {
  const replyGoalIds = new Set(
    reply.understanding.goals.map((goal) => goal.id),
  );
  const missingGoals = capturedGoals.filter(
    (goal) => !replyGoalIds.has(goal.id),
  );
  if (!missingGoals.length) return reply;
  return {
    ...reply,
    understanding: {
      ...reply.understanding,
      goals: [...reply.understanding.goals, ...missingGoals],
    },
    // The incomplete generated proposal cannot be saved until L2 includes
    // every captured goal in the coordinated plan.
    plan: null,
  };
}

export function reconcilePlannedGoalIdentities(
  reply: PlanningReply,
  capturedGoals: Array<{ id: string; title: string }>,
): PlanningReply {
  if (!reply.plan) return preserveCapturedPlanningGoals(reply, capturedGoals);

  const identities = new Map<string, { id: string; title: string }>();
  for (const goal of reply.plan.goals) {
    identities.set(goal.id, { id: goal.id, title: goal.title });
  }
  for (const goal of reply.understanding.goals) identities.set(goal.id, goal);
  // The learner's original wording remains authoritative if the model changes
  // a title while synthesizing the coordinated plan.
  for (const goal of capturedGoals) identities.set(goal.id, goal);

  const plannedById = new Map(reply.plan.goals.map((goal) => [goal.id, goal]));
  const goals = [...identities.values()].map((identity) => {
    const planned = plannedById.get(identity.id);
    if (!planned) throw new Error("Planning proposal omitted a saved goal");
    return { ...planned, title: identity.title };
  });

  return {
    ...reply,
    understanding: {
      ...reply.understanding,
      goals: [...identities.values()],
    },
    plan: { ...reply.plan, goals },
  };
}

// Enforce relationships and capacity after generation and at persistence.
export function validatePlanningReply(
  reply: PlanningReply,
  knownGoalIds: string[] = [],
) {
  const normalized = planningReplySchema.parse({
    ...reply,
    plan: reply.plan
      ? {
          ...reply.plan,
          goals: reply.plan.goals.map((goal) => ({
            ...goal,
            supportsGoalIds: goal.supportsGoalIds ?? [],
          })),
        }
      : null,
  });
  if (new TextEncoder().encode(JSON.stringify(normalized)).length > 100_000)
    throw new Error("Planning response is too large");
  const captured = new Set(
    normalized.understanding.goals.map((goal) => goal.id),
  );
  if (
    captured.size !== normalized.understanding.goals.length ||
    knownGoalIds.some((id) => !captured.has(id))
  ) {
    throw new Error(
      "Every saved goal must remain in the planning conversation",
    );
  }
  const plan = normalized.plan;
  if (!plan) return;
  const goals = new Map(plan.goals.map((goal) => [goal.id, goal]));
  const activityIds = new Set(plan.activities.map((activity) => activity.id));
  const commitmentIds = new Set(
    plan.commitments?.map((commitment) => commitment.id) ?? [],
  );
  if (
    goals.size !== plan.goals.length ||
    activityIds.size !== plan.activities.length ||
    commitmentIds.size !== (plan.commitments?.length ?? 0) ||
    goals.size !== captured.size ||
    [...captured].some((id) => !goals.has(id))
  ) {
    throw new Error(
      "The plan must preserve every goal with distinct identities",
    );
  }
  if (plannedWeeklyMinutes(plan) > plan.weeklyMinutes)
    throw new Error("The plan exceeds the shared weekly time budget");
  for (const activity of plan.activities) {
    if (
      new Set(activity.goalIds).size !== activity.goalIds.length ||
      activity.goalIds.some((id) => {
        const goal = goals.get(id);
        return (
          !goal || goal.priority === "waiting" || goal.priority === "achieved"
        );
      })
    )
      throw new Error("Activities must serve active goals");
  }
  for (const goal of plan.goals) {
    if (
      goal.supportsGoalIds?.some(
        (supportedGoalId) =>
          supportedGoalId === goal.id || !goals.has(supportedGoalId),
      )
    ) {
      throw new Error("A grouped goal can only support other saved goals");
    }
    if (
      (goal.priority === "focus" || goal.priority === "maintain") &&
      !plan.activities.some((activity) => activity.goalIds.includes(goal.id))
    ) {
      throw new Error("Every active goal needs time in the shared plan");
    }
    if (
      plan.commitments &&
      (goal.priority === "focus" || goal.priority === "maintain") &&
      !plan.commitments.some((commitment) => commitment.goalId === goal.id)
    ) {
      throw new Error("Every active goal needs a dated real-world commitment");
    }
  }
  for (const [index, commitment] of (plan.commitments ?? []).entries()) {
    const goal = goals.get(commitment.goalId);
    const parsed = new Date(`${commitment.targetDate}T12:00:00Z`);
    if (!goal || goal.priority === "waiting" || goal.priority === "achieved")
      throw new Error("Commitments must serve active goals");
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(commitment.targetDate) ||
      Number.isNaN(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== commitment.targetDate
    )
      throw new Error("Commitments need valid calendar dates");
    if (
      index > 0 &&
      plan.commitments![index - 1].targetDate > commitment.targetDate
    )
      throw new Error("Commitments must be ordered by date");
    if (
      goal.targetDate?.match(/^\d{4}-\d{2}-\d{2}$/) &&
      commitment.targetDate > goal.targetDate
    )
      throw new Error("A commitment cannot fall after its goal date");
  }
  const first = plan.activities.find(
    (activity) => activity.id === plan.firstActivityId,
  );
  if (
    plan.activities.length
      ? !first || first.minutes > 30
      : plan.firstActivityId !== null
  ) {
    throw new Error(
      "The next action must be a planned activity of at most 30 minutes",
    );
  }
  if (!goals.has(plan.checkIn.goalId))
    throw new Error("The check-in must concern a saved goal");
}
