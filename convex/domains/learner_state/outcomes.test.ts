import { makeFunctionReference } from "convex/server";
import { convexTest } from "convex-test";
import { expect, it } from "vitest";
import { api, internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import schema from "../../schema";
import { communicationTopic } from "../guided_learning/communication_topic";
import {
  buildActiveOutcomeFocusPrompt,
  DELAYED_TRANSFER_WINDOW_MS,
  deriveOutcomeStatus,
  recordLearnerOutcome,
  type ActiveOutcomeFocus,
  type OutcomeSummary,
  type RecordLearnerOutcomeInput,
} from "./outcomes";

const modules = import.meta.glob("/convex/**/*.*s");
const baselineAt = 1_000_000;
const transferAt = baselineAt + DELAYED_TRANSFER_WINDOW_MS;
const independent = {
  attemptedAt: baselineAt,
  variantKey: "cafe_counter",
  responseModality: "typed",
  support: "none",
  result: "met",
} as const;
const independentSummary = {
  outcomeKey: "it:cafe_water_choice",
  ...deriveOutcomeStatus([independent]),
};

type ProfileArgs = { learningProfileId: Id<"learningProfiles"> };
const getOutcomeSummary = makeFunctionReference<"query", ProfileArgs, OutcomeSummary[]>(
  "domains/learner_state/outcomes_interface:getOutcomeSummary",
);
const getActiveFocus = makeFunctionReference<"query", ProfileArgs, ActiveOutcomeFocus>(
  "domains/learner_state/outcomes_interface:getActiveFocusForPrompt",
);

async function fixture() {
  const t = convexTest(schema, modules);
  const identity = { subject: "learner-outcomes", tokenIdentifier: "test|learner-outcomes" };
  const learningProfileId = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      clerkUserId: identity.subject,
      tokenIdentifier: identity.tokenIdentifier,
      role: "learner",
      createdAt: baselineAt,
      updatedAt: baselineAt,
    });
    return ctx.db.insert("learningProfiles", {
      userId,
      language: "it",
      setupStatus: "completed",
      createdAt: baselineAt,
      updatedAt: baselineAt,
    });
  });
  return { t, learner: t.withIdentity(identity), learningProfileId };
}

it("corrects a review under the same evidence key and keeps the original attempt date", async () => {
  const { t, learner, learningProfileId } = await fixture();
  const input: RecordLearnerOutcomeInput = {
    ...independent,
    learningProfileId,
    outcomeKey: independentSummary.outcomeKey,
    source: "roleplay",
    sourceSessionId: "session",
    sourceTurnId: "turn",
    criterionKey: "choose_water",
    rubricVersion: 1,
    promptModality: "written",
    support: "unknown",
    result: "missed",
    blocker: "heard_choice",
    recordedAt: baselineAt + 5,
  };
  const firstId = await t.run((ctx) => recordLearnerOutcome(ctx, input));
  const evidenceKey = "roleplay:session:turn:choose_water";
  const correctedId = await t.run((ctx) => recordLearnerOutcome(ctx, {
    ...input,
    evidenceKey,
    attemptedAt: transferAt,
    recordedAt: transferAt + 10,
    support: "none",
    result: "met",
    blocker: undefined,
    rubricVersion: 2,
  }));
  const rows = await t.run((ctx) => ctx.db.query("learnerOutcomes").collect());

  expect(correctedId).toBe(firstId);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({
    evidenceKey,
    attemptedAt: baselineAt,
    recordedAt: transferAt + 10,
    support: "none",
    result: "met",
    rubricVersion: 2,
  });
  expect(rows[0].blocker).toBeUndefined();
  await expect(learner.query(getOutcomeSummary, { learningProfileId })).resolves.toEqual([independentSummary]);
  await expect(t.query(getOutcomeSummary, { learningProfileId })).rejects.toThrow();
  await expect(t.query(getActiveFocus, { learningProfileId })).resolves.toMatchObject({
    dueOutcomeKey: independentSummary.outcomeKey,
  });
});

it("requires an unassisted, changed variant at least 48 hours after the earliest independent attempt", () => {
  expect(deriveOutcomeStatus([]).stage).toBe("none");
  expect(deriveOutcomeStatus([{ ...independent, result: "missed" }]).stage).toBe("modeled");
  expect(deriveOutcomeStatus([{ ...independent, support: "unknown" }]).stage).toBe("modeled");
  expect(deriveOutcomeStatus([{ ...independent, support: "hint" }]).stage).toBe("assisted");
  expect(deriveOutcomeStatus([{ ...independent, result: "partial" }]).stage).toBe("assisted");

  const changed = { ...independent, variantKey: "restaurant_table", attemptedAt: transferAt };
  const candidates = [
    { ...changed, attemptedAt: transferAt - 1 },
    { ...changed, variantKey: independent.variantKey },
    { ...changed, support: "hint" as const },
  ];
  expect(deriveOutcomeStatus([...candidates, independent])).toMatchObject({
    stage: "independent",
    dueForTransferAt: transferAt,
    latestAttemptedAt: transferAt,
  });
  expect(deriveOutcomeStatus([changed, ...candidates, independent])).toMatchObject({
    stage: "transferred",
    dueForTransferAt: null,
    writtenTransferred: true,
    spokenTransferred: false,
  });
  expect(deriveOutcomeStatus([independent, { ...changed, responseModality: "spoken" }])).toMatchObject({
    stage: "transferred",
    writtenTransferred: false,
    spokenTransferred: true,
  });
});

it("offers one bounded prompt for a blocker or due outcome and omits premature retests", () => {
  expect(buildActiveOutcomeFocusPrompt([], transferAt).promptLine).toBeNull();
  expect(buildActiveOutcomeFocusPrompt([independentSummary], transferAt - 1).promptLine).toBeNull();
  expect(buildActiveOutcomeFocusPrompt([independentSummary], transferAt)).toMatchObject({
    dueOutcomeKey: independentSummary.outcomeKey,
    allowRepeatOutcomeKey: independentSummary.outcomeKey,
  });

  const blocked = {
    outcomeKey: `it:${"clarification_".repeat(150)}`,
    ...deriveOutcomeStatus([{ ...independent, result: "missed", blocker: "repair" }]),
  };
  const focus = buildActiveOutcomeFocusPrompt([independentSummary, blocked], transferAt);
  expect(focus).toMatchObject({
    dueOutcomeKey: null,
    latestBlocker: "repair",
    allowRepeatOutcomeKey: blocked.outcomeKey,
  });
  expect(focus.promptLine).toContain("ask for clarification");
  expect(new TextEncoder().encode(focus.promptLine ?? "").length).toBeLessThanOrEqual(100);
  const unstructuredKey = "it:Learner said maybe";
  expect(buildActiveOutcomeFocusPrompt(
    [{ ...blocked, outcomeKey: unstructuredKey }],
    transferAt,
  ).promptLine).toBe(focus.promptLine);
});

it("records cited Communication attempts once with the assistance and modality stored on each turn", async () => {
  const { t, learner, learningProfileId } = await fixture();
  const topic = communicationTopic({ languageCode: "it", levelId: 1, familyId: "repair", targetId: "repeat" });
  if (!topic) throw new Error("Missing Communication topic");
  const requirementId = topic.requirements[0].id;
  const base = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
  const { session } = await learner.mutation(internal.domains.guided_learning.interface.create, {
    coachSessionId: base.id,
    clientRequestId: "communication-review",
    request: {
      target: { id: topic.id, categoryId: "repair", label: topic.title, outcome: topic.outcome, strategy: "communication" },
      topic,
      difficulty: "adaptive",
      language: "Italian",
      mode: "practice",
    },
  });
  if (!session) throw new Error("Missing guided session");
  const evidence = await t.run(async (ctx) => {
    const attempts = [];
    for (const [index, answerRevealing] of [true, false].entries()) {
      const taskMessageId = await ctx.db.insert("guidedLearningMessages", {
        guidedLearningSessionId: session._id,
        sequence: index * 2,
        role: "assistant",
        content: "Non hai capito.",
        nextTask: {
          id: `task-${index}`,
          instruction: "Ask for repetition",
          requirementIds: [requirementId],
          contextKey: answerRevealing ? "shop counter" : "bus stop",
          contextFamily: "travel",
          answerRevealing,
        },
        createdAt: baselineAt + index,
      });
      const learnerMessageId = await ctx.db.insert("guidedLearningMessages", {
        guidedLearningSessionId: session._id,
        sequence: index * 2 + 1,
        role: "user",
        content: "Può ripetere?",
        respondingToTaskMessageId: taskMessageId,
        assistance: [],
        audioEvidence: answerRevealing ? [] : [{ kind: "learner_speech", audioId: "speech-1", script: null }],
        createdAt: baselineAt + index,
      });
      attempts.push({
        learnerMessageId,
        taskMessageId,
        excerpt: "Può ripetere?",
        result: answerRevealing ? "supported" as const : "independent" as const,
        modalityObserved: "text" as const,
      });
    }
    await ctx.db.patch(session._id, { status: "reviewing" });
    return attempts;
  });

  const reviewArgs = {
    sessionId: session._id,
    review: {
      score: 6,
      verdict: "Hai chiesto di ripetere.",
      nextStep: "Prova in un altro posto.",
      passed: false,
      coverage: [{
        requirementId,
        taught: true,
        attempted: true,
        understoodWithSupport: true,
        independentSuccess: true,
        unresolvedError: null,
        modelMessageIds: [],
        evidence,
      }],
    },
    memoryUpdate: { coverageGain: 0, confidenceAdjustment: 0, evidence: [] },
  };
  await learner.mutation(internal.domains.guided_learning.interface.finalizeReview, reviewArgs);
  await learner.mutation(internal.domains.guided_learning.interface.finalizeReview, reviewArgs);
  const rows = await t.run((ctx) => ctx.db.query("learnerOutcomes").order("asc").collect());
  expect(rows).toHaveLength(2);
  expect(rows).toMatchObject([
    {
      outcomeKey: "it:repair_repeat",
      criterionKey: requirementId,
      sourceTurnId: evidence[0].learnerMessageId,
      attemptedAt: baselineAt,
      variantKey: "shop counter",
      support: "hint",
      responseModality: "typed",
      result: "met",
    },
    {
      outcomeKey: "it:repair_repeat",
      criterionKey: requirementId,
      sourceTurnId: evidence[1].learnerMessageId,
      attemptedAt: baselineAt + 1,
      variantKey: "bus stop",
      support: "none",
      responseModality: "spoken",
      result: "met",
    },
  ]);
});
