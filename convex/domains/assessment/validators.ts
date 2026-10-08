import { v } from "convex/values";

export const sectionValidator = v.union(
  v.literal("language"),
  v.literal("reading"),
  v.literal("listening"),
  v.literal("writing"),
  v.literal("speaking"),
);
const taskBase = {
  id: v.string(),
  level: v.union(
    v.literal(0),
    v.literal(1),
    v.literal(2),
    v.literal(3),
    v.literal(4),
    v.literal(5),
    v.literal(6),
  ),
  section: sectionValidator,
  title: v.string(),
  instruction: v.string(),
  capability: v.string(),
  estimatedSeconds: v.number(),
};
export const taskValidator = v.union(
  v.object({
    ...taskBase,
    kind: v.union(v.literal("choice"), v.literal("gap")),
    prompt: v.string(),
    options: v.array(v.string()),
    answerIndex: v.number(),
    explanation: v.string(),
  }),
  v.object({
    ...taskBase,
    kind: v.literal("comprehension"),
    passage: v.string(),
    questions: v.array(
      v.object({
        id: v.string(),
        prompt: v.string(),
        options: v.array(v.string()),
        answerIndex: v.number(),
        explanation: v.string(),
      }),
    ),
  }),
  v.object({
    ...taskBase,
    kind: v.literal("production"),
    prompt: v.string(),
    minWords: v.number(),
    maxWords: v.number(),
    criteria: v.array(v.string()),
    sampleResponse: v.string(),
  }),
);
export const resultValidator = v.object({
  taskId: v.string(),
  section: sectionValidator,
  level: v.number(),
  score: v.union(v.number(), v.null()),
  feedback: v.string(),
  evidence: v.string(),
  pronunciationAssessed: v.literal(false),
});
export const reviewValidator = v.object({
  results: v.array(resultValidator),
  feedback: v.string(),
  strengths: v.array(v.string()),
  priorities: v.array(v.string()),
});
export const reportValidator = v.object({
  id: v.string(),
  completedAt: v.number(),
  startingLevel: v.number(),
  assessedLevel: v.number(),
  score: v.union(v.number(), v.null()),
  complete: v.boolean(),
  feedback: v.string(),
  strengths: v.array(v.string()),
  priorities: v.array(v.string()),
  tasks: v.array(resultValidator),
  sections: v.array(
    v.object({
      section: sectionValidator,
      score: v.union(v.number(), v.null()),
      assessedTasks: v.number(),
      totalTasks: v.number(),
    }),
  ),
  progression: v.object({
    decision: v.union(
      v.literal("advance"),
      v.literal("stay"),
      v.literal("offer_lower"),
      v.literal("incomplete"),
    ),
    previousProgress: v.number(),
    proposedProgress: v.number(),
    progressDelta: v.number(),
    proposedLevel: v.number(),
    decreaseCap: v.number(),
    nextAvailableAt: v.number(),
  }),
});
export const applicationValidator = v.object({
  applied: v.boolean(),
  level: v.number(),
  progress: v.number(),
  reason: v.union(
    v.literal("completed"),
    v.literal("incomplete"),
    v.literal("profile_changed"),
  ),
  lowerChoice: v.union(
    v.literal("pending"),
    v.literal("kept"),
    v.literal("lowered"),
    v.null(),
  ),
});
