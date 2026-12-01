import { z } from "zod";
import { structuredOutput } from "../../platform/ai/service";
import { GUIDED_LEARNING_SESSION_REVIEW_PROMPT } from "./prompts/session-review.prompt";
import type {
  GuidedLearningRequirementAssessment,
  GuidedLearningTask,
  GuidedLearningTopic,
} from "../../../src/domains/guided-learning/topic";

type ReviewTranscriptMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  evidence?: string;
  assessments?: GuidedLearningRequirementAssessment[];
  nextTask?: GuidedLearningTask | null;
  substantiveAttempt?: boolean;
  respondingToTaskMessageId?: string;
  inputMode?: "text" | "audio" | "mixed";
  assistance?: Array<{ kind: string; depth: string; source: string }>;
  audioEvidence?: Array<{ kind: string; audioId: string; script: string | null }>;
};

export const GUIDED_LEARNING_REVIEW_PROMPT_VERSION = "2026-11-30.1";

export function computePracticeReviewDecision(input: {
  assessable: boolean;
  components: {
    targetControl: number;
    communicativeOutcome: number;
    independentUse: number;
    transfer: number;
  } | null;
  minimumAttemptsMet: boolean;
  scopeAttempted: boolean;
  endedEarly: boolean;
  evidenceSufficient: boolean;
  everyRequirementIndependent: boolean;
  distinctTransferTurns: boolean;
  requiredModalitiesAvailable: boolean;
}) {
  if (!input.assessable || !input.components) {
    return { score: null, passed: false };
  }
  const raw = Math.max(1, input.components.targetControl
    + input.components.communicativeOutcome
    + input.components.independentUse
    + input.components.transfer);
  const eligible = input.minimumAttemptsMet && input.scopeAttempted && !input.endedEarly;
  const passEvidence = input.evidenceSufficient
    && input.everyRequirementIndependent
    && input.distinctTransferTurns
    && input.requiredModalitiesAvailable;
  const score = eligible && passEvidence ? raw : Math.min(raw, 6);
  return { score, passed: score >= 7 };
}

const scopedReviewSchema = z.object({
  assessable: z.boolean(),
  lessonReady: z.boolean().nullable(),
  evidenceSufficient: z.boolean(),
  coverage: z.array(z.object({
    requirementId: z.string(),
    taught: z.boolean(),
    attempted: z.boolean(),
    understoodWithSupport: z.boolean(),
    independentSuccess: z.boolean(),
    unresolvedError: z.string().nullable(),
    modelMessageIds: z.array(z.string()),
    evidence: z.array(z.object({
      learnerMessageId: z.string(),
      taskMessageId: z.string(),
      excerpt: z.string(),
      result: z.enum(["struggling", "supported", "independent"]),
      modalityObserved: z.enum(["text", "listening", "speech"]),
    })),
  })),
  transferEvidence: z.array(z.object({ learnerMessageId: z.string(), taskMessageId: z.string() })),
  components: z.object({
    targetControl: z.number().int().min(0).max(4),
    communicativeOutcome: z.number().int().min(0).max(3),
    independentUse: z.number().int().min(0).max(2),
    transfer: z.number().int().min(0).max(1),
  }).nullable(),
  missingRequirementIds: z.array(z.string()),
  repairRequirementIds: z.array(z.string()),
  verdict: z.string(),
  verdictEnglish: z.string(),
  nextStep: z.string(),
  nextStepEnglish: z.string(),
});

export async function generateScopedGuidedLearningReview(input: {
  mode: "lesson" | "practice";
  topic: GuidedLearningTopic;
  requiredRequirementIds: string[];
  learnerLevelId: number;
  minimumAttemptsMet: boolean;
  endedEarly: boolean;
  requiredModalitiesAvailable: boolean;
  independentSuccesses: number;
  transcript: ReviewTranscriptMessage[];
  accessPlanKey?: string;
}) {
  const extracted = await structuredOutput(scopedReviewSchema, [
    { role: "system", content: GUIDED_LEARNING_SESSION_REVIEW_PROMPT },
    { role: "user", content: `SESSION REVIEW INPUT — evidence only\n${JSON.stringify({
      mode: input.mode,
      topic: input.topic,
      requiredRequirementIds: input.requiredRequirementIds,
      reason: "completion_check",
      learnerLevelId: input.learnerLevelId,
      eligibility: {
        minimumAttemptsMet: input.minimumAttemptsMet,
        scopeAttempted: input.transcript.some((message) =>
          message.role === "assistant"
          && message.assessments?.some((assessment) => assessment.result !== "not_assessed"),
        ),
        requiredModalitiesAvailable: input.requiredModalitiesAvailable,
        endedEarly: input.endedEarly,
      },
      transcript: input.transcript.map((message) => ({
        ...message,
        task: message.nextTask ?? null,
        observedModality: message.inputMode ?? "text",
      })),
      independentSuccesses: input.independentSuccesses,
    })}` },
  ], { name: "guided_learning_scoped_review", model: "guidedLearningReviewer", temperature: 0.15, accessPlanKey: input.accessPlanKey });

  // English feedback is the visible default for A0–A1, even if the model puts
  // target-language copy in the primary fields despite the review instructions.
  const review = input.learnerLevelId <= 1
    ? { ...extracted, verdict: extracted.verdictEnglish, nextStep: extracted.nextStepEnglish }
    : extracted;

  const required = new Set(input.requiredRequirementIds);
  const coverageIds = review.coverage.map((item) => item.requirementId);
  if (coverageIds.length !== required.size || new Set(coverageIds).size !== required.size
    || coverageIds.some((id) => !required.has(id))
    || review.missingRequirementIds.some((id) => !required.has(id))
    || review.repairRequirementIds.some((id) => !required.has(id))) {
    throw new Error("Guided learning review did not audit the complete selected scope.");
  }

  const messages = new Map(input.transcript.map((message) => [message.id, message]));
  for (const item of review.coverage) {
    if (item.modelMessageIds.some((id) => messages.get(id)?.role !== "assistant")) {
      throw new Error("Guided learning review cited an invalid teacher message.");
    }
    for (const evidence of item.evidence) {
      const learnerMessage = messages.get(evidence.learnerMessageId);
      const taskMessage = messages.get(evidence.taskMessageId);
      if (
        learnerMessage?.role !== "user"
        || taskMessage?.role !== "assistant"
        || learnerMessage.respondingToTaskMessageId !== evidence.taskMessageId
        || !learnerMessage.content.includes(evidence.excerpt)
      ) {
        throw new Error("Guided learning review cited evidence that is not in the transcript.");
      }
      if (
        evidence.result === "independent"
        && ((learnerMessage.assistance?.length ?? 0) > 0 || taskMessage.nextTask?.answerRevealing)
      ) {
        throw new Error("Guided learning review treated assisted work as independent.");
      }
    }
  }
  for (const evidence of review.transferEvidence) {
    if (
      messages.get(evidence.learnerMessageId)?.role !== "user"
      || messages.get(evidence.taskMessageId)?.role !== "assistant"
    ) {
      throw new Error("Guided learning review cited invalid transfer evidence.");
    }
  }

  const everyRequirementIndependent = review.coverage.every((item) =>
    item.independentSuccess
    && item.evidence.some((evidence) => evidence.result === "independent"),
  );
  const distinctTransferTurns = new Set(
    review.transferEvidence.map((item) => item.learnerMessageId),
  ).size >= 2;
  const scopeAttempted = review.coverage.every((item) => item.attempted);
  const eligible = input.minimumAttemptsMet && scopeAttempted && !input.endedEarly;

  if (input.mode === "lesson") {
    const passed = Boolean(
      review.lessonReady
      && eligible
      && input.requiredModalitiesAvailable
      && everyRequirementIndependent
      && distinctTransferTurns,
    );
    return { ...review, score: null, passed };
  }
  const decision = computePracticeReviewDecision({
    assessable: review.assessable,
    components: review.components,
    minimumAttemptsMet: input.minimumAttemptsMet,
    scopeAttempted,
    endedEarly: input.endedEarly,
    evidenceSufficient: review.evidenceSufficient,
    everyRequirementIndependent,
    distinctTransferTurns,
    requiredModalitiesAvailable: input.requiredModalitiesAvailable,
  });
  return { ...review, ...decision };
}
