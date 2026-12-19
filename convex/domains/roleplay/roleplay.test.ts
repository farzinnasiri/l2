import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import { createTestAccount, seedTestAccount } from "../../platform/testing/account.fixture";
import { calculateRoleplayReviewScore, canTransitionRoleplay } from "./policy";
import { roleplayScenarioSchema } from "./prompts/scenario.prompt";
import { structuredOutput } from "../../platform/ai/service";
import type { RoleplayReview } from "../../../shared/roleplay/model";

vi.mock("../../platform/ai/service", () => ({ structuredOutput: vi.fn(), textOutput: vi.fn() }));
vi.mock("../../platform/ai/speech", () => ({ generateSpeechWav: vi.fn() }));
beforeEach(() => vi.clearAllMocks());

const request = { situation: "Buy a ticket", pressure: "realistic", castMode: "one", language: "Italian" } as const;
const exerciseRef = { outcomeKey: "it:buy-a-ticket", criterionKey: "ask-for-a-ticket", variantKey: "station-ticket-desk", rubricVersion: 1 };
const briefGoals = ["Ask for one ticket", "Confirm the destination", "Check the price"];

const validScenario = {
  title: "A real scene", setting: "A shop at noon", participantRole: "Customer",
  worldContext: "The shop is closing soon.", participantContext: "You need one item.",
  relationshipContext: "You are strangers.", stakes: "You leave without it.", objective: "Buy the item",
  pressure: "realistic" as const, castMode: "one" as const,
  characters: [{
    id: "clerk", name: "Marta", role: "Clerk", personality: "Direct", privateContext: "Busy",
    motivation: "Close the sale", relationshipToParticipant: "Customer", conversationalHabits: "Short replies",
    bigFive: { openness: 3, conscientiousness: 4, extraversion: 3, agreeableness: 4, neuroticism: 2 }, speakingStyle: "Brief",
  }],
  scenes: [0, 1].map((index) => ({
    index, title: `Scene ${index}`, objective: "Continue", setup: "At the counter", setupTranslation: "At the counter", successCriteria: ["Respond"],
  })),
  keyPhrases: ["Buongiorno", "Vorrei questo", "Grazie"],
  opener: { speakerName: "Marta", content: "Buongiorno", translation: "Hello" },
  maxTurns: 8, turnTimeLimitSeconds: 45,
};

async function activeRoleplay() {
  const primary = await createTestAccount({ subject: "roleplay", seedEntitlement: false });
  const other = await seedTestAccount(primary.t, { subject: "other-roleplay", seedEntitlement: false });
  const ids = await primary.t.run(async (ctx) => {
    const now = Date.now();
    const generalConversationId = await ctx.db.insert("chatSessions", {
      learningProfileId: primary.learningProfileId, turnCount: 0, createdAt: now, updatedAt: now,
    });
    const roleplaySessionId = await ctx.db.insert("roleplaySessions", {
      learningProfileId: primary.learningProfileId, chatSessionId: generalConversationId, status: "active",
      request, scenario: validScenario, currentSceneIndex: 0, turnCount: 0, maxTurns: 8,
      createdAt: now, updatedAt: now, startedAt: now, completedAt: null,
    });
    const coachSessionId = await ctx.db.insert("coachSessions", {
      learningProfileId: primary.learningProfileId, mode: "roleplay", historyVisible: true,
      generalConversationId, roleplaySessionId, status: "active", turnCount: 0, createdAt: now, updatedAt: now,
    });
    await ctx.db.patch(roleplaySessionId, { coachSessionId });
    return { roleplaySessionId, coachSessionId };
  });
  return { ...primary, other: other.learner, ...ids };
}

function turn(roleplaySessionId: Id<"roleplaySessions">, clientTurnId: string, expectedTurnCount: number) {
  return {
    id: roleplaySessionId, clientTurnId, expectedTurnCount,
    userContent: "Un biglietto, per favore.",
    npcMessages: [{ speakerName: "Clerk", content: "Certo.", translation: "Certainly." }],
    nextSceneIndex: 0, completed: false,
  };
}

describe("roleplay", () => {
  it("enforces lifecycle, review scoring, and scenario bounds", () => {
    expect(canTransitionRoleplay("draft", "ready")).toBe(true);
    expect(canTransitionRoleplay("active", "completed")).toBe(true);
    expect(canTransitionRoleplay("completed", "active")).toBe(false);
    expect(calculateRoleplayReviewScore([{ score: 6 }, { score: 7 }, { score: 8 }])).toBe(7);
    expect(() => calculateRoleplayReviewScore([{ score: 6 }])).toThrow();
    const generated = { ...validScenario, briefGoals };
    expect(roleplayScenarioSchema.safeParse(generated).success).toBe(true);
    expect(roleplayScenarioSchema.safeParse({ ...generated, maxTurns: 40 }).success).toBe(false);
    expect(roleplayScenarioSchema.safeParse({
      ...generated,
      scenes: validScenario.scenes.map((scene, index) => ({ ...scene, index: index + 1 })),
    }).success).toBe(false);
  });

  it("deduplicates turns preserving input metadata, rejects stale turns, and completes parent coach at hard cap", async () => {
    const { t, learner, other, learningProfileId, roleplaySessionId, coachSessionId } = await activeRoleplay();
    const rpInternal = internal.domains.roleplay.interface;
    const args = {
      ...turn(roleplaySessionId, "turn-1", 0),
      actualInput: "transcribed" as const,
      supportFlags: { replayed: true, transcriptVisible: true, editedTranscript: false },
      heardThroughMs: 900,
    };
    const first = await learner.mutation(rpInternal.appendTurn, args);
    const replay = await learner.mutation(rpInternal.appendTurn, { ...args, actualInput: "typed", supportFlags: {} });
    expect(replay.messages[0]).toMatchObject({
      _id: first.messages[0]?._id, actualInput: "transcribed", supportFlags: args.supportFlags, heardThroughMs: 900,
    });
    expect(await learner.query(api.domains.roleplay.interface.listMessages, { roleplaySessionId })).toHaveLength(2);
    expect(await learner.query(api.domains.coaching.interface.get, { coachSessionId, learningProfileId }))
      .toMatchObject({ mode: "roleplay", turnCount: 1, status: "active" });

    await expect(other.action(api.domains.roleplay.actions_interface.sendRoleplayTurn, {
      roleplaySessionId, clientTurnId: args.clientTurnId, expectedTurnCount: 0, content: args.userContent,
    })).rejects.toThrow("Roleplay not found");
    await expect(learner.mutation(rpInternal.appendTurn, turn(roleplaySessionId, "turn-2", 0)))
      .rejects.toThrow("ROLEPLAY_TURN_CONFLICT");

    await t.run((ctx) => ctx.db.patch(roleplaySessionId, { turnCount: 7 }));
    const completed = await learner.mutation(rpInternal.appendTurn, { ...turn(roleplaySessionId, "final", 7), completed: true });
    expect(completed.session).toMatchObject({ status: "completed", turnCount: 8 });
    expect(await learner.query(api.domains.coaching.interface.get, { coachSessionId, learningProfileId }))
      .toMatchObject({ status: "completed", turnCount: 8 });
  });

  it("enforces ownership, idempotent creation, and one active review lease", async () => {
    const { learner, other, roleplaySessionId, coachSessionId } = await activeRoleplay();
    const rpInternal = internal.domains.roleplay.interface;
    const createArgs = {
      coachSessionId,
      request: { situation: "Ask for a refund", pressure: "realistic" as const, castMode: "one" as const, language: "Italian" },
      clientRequestId: "stable-roleplay-request",
    };
    const created = await learner.mutation(rpInternal.createPending, createArgs);
    const repeated = await learner.mutation(rpInternal.createPending, createArgs);
    expect(repeated.item?._id).toBe(created.item?._id);
    expect(created.item?.coachSessionId).toBeTruthy();

    await expect(other.query(api.domains.roleplay.interface.get, { roleplaySessionId })).resolves.toBeNull();
    await expect(other.query(api.domains.roleplay.interface.listMessages, { roleplaySessionId })).rejects.toThrow("Roleplay not found");

    await learner.mutation(rpInternal.appendTurn, { ...turn(roleplaySessionId, "reviewed-reply", 0), completed: true });
    const first = await learner.mutation(rpInternal.beginReview, { id: roleplaySessionId });
    const second = await learner.mutation(rpInternal.beginReview, { id: roleplaySessionId });
    expect([first.shouldGenerate, second.shouldGenerate]).toEqual([true, false]);
  });

  it("rejects ungrounded annotations and records one outcome from the reviewed learner turn", async () => {
    const { t, learner, roleplaySessionId, coachSessionId } = await activeRoleplay();
    const rpInternal = internal.domains.roleplay.interface;
    await t.run((ctx) => ctx.db.patch(roleplaySessionId, { channel: "call", exerciseRef }));
    await learner.mutation(rpInternal.appendTurn, { ...turn(roleplaySessionId, "first", 0), actualInput: "typed", supportFlags: { usedSuggestion: true } });
    const finalTurn = await learner.mutation(rpInternal.appendTurn, {
      ...turn(roleplaySessionId, "second", 1), completed: true, actualInput: "transcribed", supportFlags: { replayed: true },
    });
    const [learnerMessage, counterpartMessage] = finalTurn.messages;
    const otherSession = await learner.mutation(rpInternal.createPending, { coachSessionId, request, clientRequestId: "different-session" });
    const otherMessageId = await t.run((ctx) => ctx.db.insert("roleplayMessages", {
      roleplaySessionId: otherSession.item!._id, role: "user", content: learnerMessage!.content, sceneIndex: 0, turnIndex: 1, createdAt: Date.now(),
    }));
    const review: RoleplayReview = {
      summary: "Hai chiesto il biglietto.", survived: true, score: 8, criteria: [], strengths: [], weakPoints: [], suggestedDrills: [],
    };
    const args = { id: roleplaySessionId, review, observation: null };
    const annotation = {
      messageId: learnerMessage!._id, criterionKey: exerciseRef.criterionKey,
      judgment: "worked" as const, explanation: "Hai chiesto un biglietto con cortesia.", excerpt: "Un biglietto",
    };
    for (const messageId of [otherMessageId, counterpartMessage!._id]) {
      await expect(learner.mutation(rpInternal.finalizeReview, { ...args, turnAnnotations: [annotation, { ...annotation, messageId }] }))
        .rejects.toThrow("must cite a learner message from this roleplay");
    }
    await expect(learner.mutation(rpInternal.finalizeReview, { ...args, turnAnnotations: [{ ...annotation, excerpt: "due biglietti" }] }))
      .rejects.toThrow("excerpt does not match");
    await expect(learner.mutation(rpInternal.finalizeReview, { ...args, turnAnnotations: [annotation, annotation, annotation] }))
      .rejects.toThrow("at most two");
    expect(await t.run((ctx) => ctx.db.get(learnerMessage!._id))).not.toHaveProperty("annotations");

    await learner.mutation(rpInternal.finalizeReview, { ...args, turnAnnotations: [annotation] });
    await learner.mutation(rpInternal.finalizeReview, { ...args, turnAnnotations: [annotation] });
    const { messageId, ...persistedAnnotation } = annotation;
    const snapshot = await t.run(async (ctx) => ({
      message: await ctx.db.get(messageId),
      outcomes: await ctx.db.query("learnerOutcomes").take(2),
    }));
    expect(snapshot.message?.annotations).toEqual([{ ...persistedAnnotation, reviewerVersion: 1 }]);
    expect(snapshot.outcomes).toMatchObject([{
      evidenceKey: `roleplay:${roleplaySessionId}:${exerciseRef.criterionKey}`, sourceTurnId: learnerMessage!._id,
      outcomeKey: exerciseRef.outcomeKey, result: "met", support: "model", promptModality: "audio", responseModality: "spoken",
    }]);
  });

  it("leaves a zero-reply call unassessed without AI, outcomes, or a Learning Focus", async () => {
    const { t, learner, roleplaySessionId } = await activeRoleplay();
    await t.run(async (ctx) => {
      await ctx.db.patch(roleplaySessionId, { channel: "call", exerciseRef });
      await ctx.db.insert("roleplayMessages", {
        roleplaySessionId, role: "npc", content: "Pronto, dimmi pure.", sceneIndex: 0, turnIndex: 0, createdAt: Date.now(),
      });
    });
    await learner.mutation(api.domains.roleplay.interface.finish, { roleplaySessionId });
    const completed = await learner.action(api.domains.roleplay.actions_interface.generateReview, { roleplaySessionId });
    expect(completed).toMatchObject({ status: "completed", reviewStatus: "ready", turnCount: 0 });
    expect(completed?.review).toBeUndefined();
    expect(structuredOutput).not.toHaveBeenCalled();

    await learner.mutation(internal.domains.roleplay.interface.finalizeReview, {
      id: roleplaySessionId,
      review: { summary: "Failed", survived: false, score: 0, criteria: [], strengths: [], weakPoints: [], suggestedDrills: [] },
      observation: { canonicalIssue: "clarification", title: "Repair", detail: "Ask again", evidence: "No reply" },
    });
    const snapshot = await t.run(async (ctx) => ({
      session: await ctx.db.get(roleplaySessionId),
      outcomes: await ctx.db.query("learnerOutcomes").take(1),
      focuses: await ctx.db.query("learningActions").take(1),
      credits: await ctx.db.query("activityEvidence").take(1),
    }));
    expect(snapshot.session?.review).toBeUndefined();
    expect(snapshot.outcomes).toEqual([]);
    expect(snapshot.focuses).toEqual([]);
    expect(snapshot.credits).toEqual([]);
  });
});
