import { beforeEach, expect, test, vi } from "vitest";
import { findLanguageEssentialTopic } from "../../../src/domains/guided-learning/essentials-catalog";
import { structuredOutput } from "../../platform/ai/service";
import { generateScopedGuidedLearningReview } from "./scoped_review";
import type { CoachPromptMessage } from "../../../src/domains/coaching/prompts/stack";

vi.mock("../../platform/ai/service", () => ({ structuredOutput: vi.fn() }));
const generate = vi.mocked(structuredOutput);
beforeEach(() => vi.clearAllMocks());

test.each([
  { mode: "lesson" as const, learnerLevelId: 0 },
  { mode: "practice" as const, learnerLevelId: 1 },
  { mode: "practice" as const, learnerLevelId: 2 },
])("$mode review at learner level $learnerLevelId exposes the appropriate feedback language", async ({ mode, learnerLevelId }) => {
  // The selected topic is A1; feedback follows the learner's level, not the topic.
  const topic = findLanguageEssentialTopic("it.a1.nouns-and-articles")!;
  const requirementId = topic.requirements[0].id;
  generate.mockResolvedValue({
    assessable: false, lessonReady: false, evidenceSufficient: false,
    coverage: [{
      requirementId, taught: false, attempted: false, understoodWithSupport: false,
      independentSuccess: false, unresolvedError: null, modelMessageIds: [], evidence: [],
    }],
    transferEvidence: [], components: null,
    missingRequirementIds: [requirementId], repairRequirementIds: [requirementId],
    // Deliberately simulate a reviewer that still returns Italian in the primary fields.
    verdict: "Serve ancora pratica.", verdictEnglish: "We need another example.",
    nextStep: "Prova con un biglietto.", nextStepEnglish: "Try asking for a ticket.",
  });
  const result = await generateScopedGuidedLearningReview({
    mode, learnerLevelId, topic, requiredRequirementIds: [requirementId],
    minimumAttemptsMet: false, endedEarly: true, requiredModalitiesAvailable: true,
    independentSuccesses: 0, transcript: [],
  });
  expect(result).toMatchObject({
    verdict: learnerLevelId <= 1 ? "We need another example." : "Serve ancora pratica.",
    nextStep: learnerLevelId <= 1 ? "Try asking for a ticket." : "Prova con un biglietto.",
    score: null, passed: false,
  });
  const messages = generate.mock.calls[0][1] as CoachPromptMessage[];
  const evidence = JSON.parse(String(messages[1].content).split("\n").slice(1).join("\n"));
  expect(evidence.learnerLevelId).toBe(learnerLevelId);
});
