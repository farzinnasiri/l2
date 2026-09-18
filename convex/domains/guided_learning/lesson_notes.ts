import { z } from "zod";
import { structuredOutput } from "../../platform/ai/service";
import { GUIDED_LEARNING_LESSON_NOTES_PROMPT } from "./prompts/lesson-notes.prompt";

const lessonNotesSchema = z.object({
  status: z.enum(["ready", "partial", "needs_check"]),
  title: z.string().min(1).max(120),
  summary: z.string().min(1).max(400),
  takeaways: z.array(z.object({
    requirementId: z.string(),
    heading: z.string(),
    explanation: z.string(),
    examples: z.array(z.object({ target: z.string(), english: z.string(), adapted: z.boolean() })).min(1).max(2),
    sourceMessageIds: z.array(z.string()).min(1),
  })),
  corrections: z.array(z.object({
    learnerAttempt: z.string(),
    corrected: z.string(),
    explanation: z.string(),
    sourceMessageIds: z.array(z.string()).min(1),
  })).max(4),
  reminder: z.array(z.object({
    requirementId: z.string(),
    rule: z.string().min(1).max(240),
    example: z.string().min(1).max(240),
    english: z.string().min(1).max(240),
  })).max(4),
  remainingRequirementIds: z.array(z.string()),
  remainingDifficulties: z.array(z.string().max(240)).max(5),
  unsupportedRequirementIds: z.array(z.string()),
});

export const GUIDED_LEARNING_NOTES_PROMPT_VERSION = "2026-09-16.1";

export async function generateGuidedLearningLessonNotes(input: {
  topic: { requirements: Array<{ id: string }> };
  lessonStatus: "completed" | "ended_incomplete";
  reviewCoverage: unknown[];
  transcript: Array<{
    id: string;
    role: "user" | "assistant";
    content: string;
    assistance?: Array<{ kind: string; depth: string; source: string }>;
  }>;
  accessPlanKey?: string;
}) {
  const notes = await structuredOutput(lessonNotesSchema, [
    { role: "system", content: GUIDED_LEARNING_LESSON_NOTES_PROMPT },
    { role: "user", content: `LESSON NOTES INPUT — evidence only\n${JSON.stringify({ topic: input.topic, lessonStatus: input.lessonStatus, reviewCoverage: input.reviewCoverage, transcript: input.transcript, omission: { omittedEarlierMessages: false } })}` },
  ], {
    name: "guided_learning_lesson_notes",
    model: "guidedLearningLessonNotes",
    temperature: 0.15,
    accessPlanKey: input.accessPlanKey,
  });
  const requirementIds = new Set(input.topic.requirements.map((item) => item.id));
  const sourceMessageIds = new Set(input.transcript.map((message) => message.id));
  const referencedRequirementIds = [
    ...notes.takeaways.map((item) => item.requirementId),
    ...notes.reminder.map((item) => item.requirementId),
    ...notes.remainingRequirementIds,
    ...notes.unsupportedRequirementIds,
  ];
  if (referencedRequirementIds.some((id) => !requirementIds.has(id))) {
    throw new Error("Lesson notes referenced a requirement outside the selected chapter.");
  }
  if ([
    ...notes.takeaways.flatMap((item) => item.sourceMessageIds),
    ...notes.corrections.flatMap((item) => item.sourceMessageIds),
  ].some((id) => !sourceMessageIds.has(id))) {
    throw new Error("Lesson notes cited a message outside the lesson transcript.");
  }
  if (input.lessonStatus === "completed") {
    const takeawayIds = notes.takeaways.map((item) => item.requirementId);
    if (
      notes.status !== "ready"
      || takeawayIds.length !== requirementIds.size
      || new Set(takeawayIds).size !== requirementIds.size
      || takeawayIds.some((id) => !requirementIds.has(id))
      || notes.remainingRequirementIds.length > 0
      || notes.unsupportedRequirementIds.length > 0
    ) {
      throw new Error("Completed lesson notes did not cover the validated chapter scope.");
    }
  } else if (notes.status !== "partial") {
    throw new Error("An incomplete lesson must produce a partial lesson log.");
  }
  return notes;
}
