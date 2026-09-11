import { v } from "convex/values";

const goalIdentity = { id: v.string(), title: v.string() };
export const planningDraftValidator = v.object({
  title: v.string(),
  weeklyMinutes: v.number(),
  weeklyRhythm: v.string(),
  goals: v.array(
    v.object({
      ...goalIdentity,
      priority: v.union(
        v.literal("focus"),
        v.literal("maintain"),
        v.literal("waiting"),
        v.literal("achieved"),
      ),
      reason: v.string(),
      targetDate: v.union(v.string(), v.null()),
      proof: v.string(),
      revisitWhen: v.string(),
      supportsGoalIds: v.optional(v.array(v.string())),
    }),
  ),
  commitments: v.optional(
    v.array(
      v.object({
        id: v.string(),
        goalId: v.string(),
        title: v.string(),
        targetDate: v.string(),
        proof: v.string(),
        ifStuck: v.string(),
      }),
    ),
  ),
  activities: v.array(
    v.object({
      id: v.string(),
      goalIds: v.array(v.string()),
      title: v.string(),
      action: v.string(),
      proof: v.string(),
      minutes: v.number(),
      weeklyAttempts: v.number(),
      when: v.string(),
      ifStuck: v.string(),
      ifReady: v.string(),
    }),
  ),
  firstActivityId: v.union(v.string(), v.null()),
  checkIn: v.object({
    goalId: v.string(),
    when: v.string(),
    question: v.string(),
  }),
  assumptions: v.array(v.string()),
});

export const planningReplyValidator = v.object({
  stage: v.union(v.literal("direction"), v.literal("fit"), v.literal("review")),
  understanding: v.object({
    goals: v.array(v.object(goalIdentity)),
    startingPoint: v.union(v.string(), v.null()),
    availability: v.union(v.string(), v.null()),
  }),
  content: v.string(),
  suggestions: v.array(v.string()),
  plan: v.union(v.null(), planningDraftValidator),
});
