import { convexTest } from "convex-test";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import schema from "../../schema";
import { calculateRoleplayReviewScore, canTransitionRoleplay } from "../../../src/domains/roleplay/policy";
import { generateRoleplayScenario, roleplayScenarioSchema } from "./prompts/scenario.prompt";
import { compileRoleplaySimulationPrompt } from "./prompts/character.prompt";
import { generateRoleplayTurn } from "./prompts/turn.prompt";
import { generateRoleplayReview } from "./prompts/review.prompt";
import { generateRoleplaySituationReading } from "./prompts/coach.prompt";
import { structuredOutput, textOutput } from "../../platform/ai/service";
import type { CoachProfile } from "../../../src/domains/coaching/model-runtime";
import type { RoleplayReview } from "../../../src/domains/roleplay/model";

const modules = import.meta.glob("/convex/**/*.*s");

vi.mock("../../platform/ai/service", () => ({
  structuredOutput: vi.fn(),
  textOutput: vi.fn(),
  generateSpeechFile: vi.fn(),
}));

beforeEach(() => vi.clearAllMocks());

const request = {
  situation: "Buy a ticket",
  pressure: "realistic",
  castMode: "one",
  language: "Italian",
} as const;

const exerciseRef = {
  outcomeKey: "it:buy-a-ticket",
  criterionKey: "ask-for-a-ticket",
  variantKey: "station-ticket-desk",
  rubricVersion: 1,
};

const briefGoals = ["Ask for one ticket", "Confirm the destination", "Check the price"];

const validScenario = {
  title: "A real scene",
  setting: "A shop at noon",
  participantRole: "Customer",
  worldContext: "The shop is closing soon.",
  participantContext: "You need one item.",
  relationshipContext: "You are strangers.",
  stakes: "You leave without it.",
  objective: "Buy the item",
  pressure: "realistic" as const,
  castMode: "one" as const,
  characters: [{
    id: "clerk",
    name: "Marta",
    role: "Clerk",
    personality: "Direct",
    privateContext: "Busy",
    motivation: "Close the sale",
    relationshipToParticipant: "Customer",
    conversationalHabits: "Short replies",
    bigFive: { openness: 3, conscientiousness: 4, extraversion: 3, agreeableness: 4, neuroticism: 2 },
    speakingStyle: "Brief",
  }],
  scenes: [0, 1].map((index) => ({
    index,
    title: `Scene ${index}`,
    objective: "Continue",
    setup: "At the counter",
    setupTranslation: "At the counter",
    successCriteria: ["Respond"],
  })),
  keyPhrases: ["Buongiorno", "Vorrei questo", "Grazie"],
  opener: { speakerName: "Marta", content: "Buongiorno", translation: "Hello" },
  maxTurns: 8,
  turnTimeLimitSeconds: 45,
};

async function activeRoleplay() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      role: "learner",
      tokenIdentifier: "test|roleplay",
      clerkUserId: "roleplay",
      createdAt: now,
      updatedAt: now,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId,
      language: "it",
      setupStatus: "completed",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(userId, { activeLearningProfileId: learningProfileId });
    const otherUserId = await ctx.db.insert("users", {
      role: "learner",
      tokenIdentifier: "test|other-roleplay",
      clerkUserId: "other-roleplay",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("learningProfiles", {
      userId: otherUserId,
      language: "it",
      setupStatus: "completed",
      createdAt: now,
      updatedAt: now,
    });
    const generalConversationId = await ctx.db.insert("chatSessions", {
      learningProfileId,
      turnCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    const roleplaySessionId = await ctx.db.insert("roleplaySessions", {
      learningProfileId,
      chatSessionId: generalConversationId,
      status: "active",
      request,
      scenario: validScenario,
      currentSceneIndex: 0,
      turnCount: 0,
      maxTurns: 8,
      createdAt: now,
      updatedAt: now,
      startedAt: now,
      completedAt: null,
    });
    const coachSessionId = await ctx.db.insert("coachSessions", {
      learningProfileId,
      mode: "roleplay",
      historyVisible: true,
      generalConversationId: generalConversationId,
      roleplaySessionId,
      status: "active",
      turnCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(roleplaySessionId, { coachSessionId });
    return { learningProfileId, roleplaySessionId, coachSessionId };
  });
  return {
    t,
    learner: t.withIdentity({ tokenIdentifier: "test|roleplay" }),
    other: t.withIdentity({ tokenIdentifier: "test|other-roleplay" }),
    ...ids,
  };
}

async function roleplayProfile(displayName?: string): Promise<CoachProfile> {
  const { t, learningProfileId } = await activeRoleplay();
  const user = await t.run(async (ctx) => {
    const profile = (await ctx.db.get(learningProfileId))!;
    return (await ctx.db.get(profile.userId))!;
  });
  return {
    ...user, displayName, learningProfileId, learningLanguage: "it", proficiencyLevel: 1,
    interestAreas: [], interests: [], coachStyle: 1,
    desiredLanguageSelf: { contexts: ["independence"], qualities: ["direct"] },
    trainingRhythm: "flow", exposureChannels: ["l2_only"], accessPlanKey: "free",
  };
}

function turn(roleplaySessionId: Id<"roleplaySessions">, clientTurnId: string, expectedTurnCount: number) {
  return {
    id: roleplaySessionId,
    clientTurnId,
    expectedTurnCount,
    userContent: "Un biglietto, per favore.",
    npcMessages: [{ speakerName: "Clerk", content: "Certo.", translation: "Certainly." }],
    nextSceneIndex: 0,
    completed: false,
  };
}

describe("roleplay", () => {
  it("enforces lifecycle, review scoring, and scenario bounds", () => {
    expect(canTransitionRoleplay("draft", "ready")).toBe(true);
    expect(canTransitionRoleplay("active", "completed")).toBe(true);
    expect(canTransitionRoleplay("completed", "active")).toBe(false);
    expect(calculateRoleplayReviewScore([{ score: 6 }, { score: 7 }, { score: 8 }])).toBe(7);
    expect(() => calculateRoleplayReviewScore([{ score: 6 }])).toThrow();
    const generatedScenario = { ...validScenario, briefGoals };
    expect(roleplayScenarioSchema.safeParse(generatedScenario).success).toBe(true);
    expect(roleplayScenarioSchema.safeParse({ ...generatedScenario, maxTurns: 40 }).success).toBe(false);
    expect(roleplayScenarioSchema.safeParse({
      ...generatedScenario,
      scenes: validScenario.scenes.map((scene, index) => ({ ...scene, index: index + 1 })),
    }).success).toBe(false);
  });

  it("defaults legacy sessions to in-person and prepares linked calls and texts within one learning profile", async () => {
    const { t, learner, other, learningProfileId, roleplaySessionId, coachSessionId } = await activeRoleplay();
    const get = api.domains.roleplay.interface.get;
    const createPending = internal.domains.roleplay.interface.createPending;
    await expect(learner.query(get, { roleplaySessionId })).resolves.toMatchObject({
      channel: "in_person",
      greetingAudioUrl: null,
    });
    const text = await learner.mutation(createPending, {
      coachSessionId,
      request,
      channel: "text_messages",
      exerciseRef,
      briefGoals: [...briefGoals, "Say goodbye"],
      retryOfSessionId: roleplaySessionId,
      clientRequestId: "retry-as-text",
    });
    expect(text.item).toMatchObject({
      channel: "text_messages",
      briefGoals,
      exerciseRef,
      retryOfSessionId: roleplaySessionId,
    });

    const call = await learner.mutation(createPending, {
      coachSessionId,
      request,
      channel: "call",
      exerciseRef,
      retryOfSessionId: roleplaySessionId,
      clientRequestId: "retry-as-call",
    });
    const callId = call.item!._id;
    const greetingAudioStorageId = await t.run((ctx) =>
      ctx.storage.store(new Blob(["greeting"], { type: "audio/mpeg" })));
    await learner.mutation(internal.domains.roleplay.interface.completeScenario, {
      id: callId,
      scenario: validScenario,
      briefGoals,
      greetingAudioStorageId,
      greetingAudioVoice: "female-1",
      prompt: { model: "test", promptCompilerInput: "test", simulationPrompt: "test" },
    });
    await expect(learner.query(get, { roleplaySessionId: callId })).resolves.toMatchObject({
      channel: "call",
      briefGoals,
      exerciseRef,
      retryOfSessionId: roleplaySessionId,
      greetingAudioVoice: "female-1",
      greetingAudioUrl: expect.any(String),
    });
    await expect(other.query(get, { roleplaySessionId: callId })).resolves.toBeNull();

    const otherProfileSession = await t.run(async (ctx) => {
      const profile = (await ctx.db.get(learningProfileId))!;
      const original = (await ctx.db.get(roleplaySessionId))!;
      const now = original.createdAt;
      const profileId = await ctx.db.insert("learningProfiles", {
        userId: profile.userId, language: "fr", setupStatus: "completed", createdAt: now, updatedAt: now,
      });
      const chatSessionId = await ctx.db.insert("chatSessions", {
        learningProfileId: profileId, turnCount: 0, createdAt: now, updatedAt: now,
      });
      return await ctx.db.insert("roleplaySessions", {
        learningProfileId: profileId, chatSessionId, request, status: "completed",
        currentSceneIndex: 0, turnCount: 0, maxTurns: 8, createdAt: now, updatedAt: now,
        startedAt: now, completedAt: now,
      });
    });
    await expect(learner.mutation(createPending, {
      coachSessionId,
      request,
      clientRequestId: "retry-as-call",
      retryOfSessionId: otherProfileSession,
    })).rejects.toThrow("Roleplay retry source not found");
  });

  it("persists learner input and support on the original turn and checks ownership before replay", async () => {
    const { learner, other, roleplaySessionId } = await activeRoleplay();
    const args = {
      ...turn(roleplaySessionId, "call-turn", 0),
      completed: true,
      actualInput: "transcribed" as const,
      supportFlags: { replayed: true, transcriptVisible: true, editedTranscript: false },
      heardThroughMs: 900,
    };
    const first = await learner.mutation(internal.domains.roleplay.interface.appendTurn, args);
    const replay = await learner.mutation(internal.domains.roleplay.interface.appendTurn, {
      ...args,
      actualInput: "typed",
      supportFlags: {},
    });
    expect(replay.messages[0]).toMatchObject({
      _id: first.messages[0]?._id,
      actualInput: "transcribed",
      supportFlags: args.supportFlags,
      heardThroughMs: 900,
    });
    await expect(other.action(api.domains.roleplay.actions_interface.sendRoleplayTurn, {
      roleplaySessionId, clientTurnId: args.clientTurnId, expectedTurnCount: 0, content: args.userContent,
    })).rejects.toThrow("Roleplay not found");
  });

  it("rejects ungrounded annotations and records one outcome from the reviewed learner turn", async () => {
    const { t, learner, roleplaySessionId, coachSessionId } = await activeRoleplay();
    const functions = internal.domains.roleplay.interface;
    await t.run((ctx) => ctx.db.patch(roleplaySessionId, { channel: "call", exerciseRef }));
    await learner.mutation(functions.appendTurn, {
      ...turn(roleplaySessionId, "first", 0),
      actualInput: "typed",
      supportFlags: { usedSuggestion: true },
    });
    const finalTurn = await learner.mutation(functions.appendTurn, {
      ...turn(roleplaySessionId, "second", 1),
      completed: true,
      actualInput: "transcribed",
      supportFlags: { replayed: true },
    });
    const learnerMessage = finalTurn.messages[0]!;
    const counterpartMessage = finalTurn.messages[1]!;
    const otherSession = await learner.mutation(functions.createPending, {
      coachSessionId, request, clientRequestId: "different-session",
    });
    const otherMessageId = await t.run((ctx) => ctx.db.insert("roleplayMessages", {
      roleplaySessionId: otherSession.item!._id,
      role: "user", content: learnerMessage.content, sceneIndex: 0, turnIndex: 1, createdAt: Date.now(),
    }));
    const review: RoleplayReview = {
      summary: "Hai chiesto il biglietto.", survived: true, score: 8,
      criteria: [], strengths: [], weakPoints: [], suggestedDrills: [],
    };
    const args = { id: roleplaySessionId, review, observation: null };
    const annotation = {
      messageId: learnerMessage._id,
      criterionKey: exerciseRef.criterionKey,
      judgment: "worked" as const,
      explanation: "Hai chiesto un biglietto con cortesia.",
      excerpt: "Un biglietto",
    };
    for (const messageId of [otherMessageId, counterpartMessage._id]) {
      await expect(learner.mutation(functions.finalizeReview, {
        ...args, turnAnnotations: [annotation, { ...annotation, messageId }],
      })).rejects.toThrow("must cite a learner message from this roleplay");
    }
    await expect(learner.mutation(functions.finalizeReview, {
      ...args, turnAnnotations: [{ ...annotation, excerpt: "due biglietti" }],
    })).rejects.toThrow("excerpt does not match");
    await expect(learner.mutation(functions.finalizeReview, {
      ...args, turnAnnotations: [annotation, annotation, annotation],
    })).rejects.toThrow("at most two");
    expect(await t.run((ctx) => ctx.db.get(learnerMessage._id))).not.toHaveProperty("annotations");

    const validReview = { ...args, turnAnnotations: [annotation] };
    await learner.mutation(functions.finalizeReview, validReview);
    await learner.mutation(functions.finalizeReview, validReview);
    const { messageId, ...persistedAnnotation } = annotation;
    const snapshot = await t.run(async (ctx) => ({
      message: await ctx.db.get(messageId),
      outcomes: await ctx.db.query("learnerOutcomes").take(2),
    }));
    expect(snapshot.message?.annotations).toEqual([{ ...persistedAnnotation, reviewerVersion: 1 }]);
    expect(snapshot.outcomes).toMatchObject([{
      evidenceKey: `roleplay:${roleplaySessionId}:${exerciseRef.criterionKey}`,
      sourceTurnId: learnerMessage._id,
      outcomeKey: exerciseRef.outcomeKey,
      result: "met",
      support: "model",
      promptModality: "audio",
      responseModality: "spoken",
    }]);
  });

  it("deduplicates a client turn and rejects a different stale turn", async () => {
    const { learner, learningProfileId, roleplaySessionId, coachSessionId } = await activeRoleplay();
    const args = turn(roleplaySessionId, "turn-1", 0);
    const first = await learner.mutation(internal.domains.roleplay.interface.appendTurn, args);
    const second = await learner.mutation(internal.domains.roleplay.interface.appendTurn, args);
    const messages = await learner.query(api.domains.roleplay.interface.listMessages, { roleplaySessionId });
    const coachSession = await learner.query(api.domains.coaching.interface.get, { coachSessionId, learningProfileId });

    expect(second.messages[0]?._id).toBe(first.messages[0]?._id);
    expect(messages).toHaveLength(2);
    expect(coachSession).toMatchObject({ mode: "roleplay", turnCount: 1, status: "active" });
    await expect(learner.mutation(internal.domains.roleplay.interface.appendTurn, turn(roleplaySessionId, "turn-2", 0)))
      .rejects.toThrow("ROLEPLAY_TURN_CONFLICT");
  });

  it("completes the parent coach session at the roleplay hard cap", async () => {
    const { t, learner, learningProfileId, roleplaySessionId, coachSessionId } = await activeRoleplay();
    await t.run(async (ctx) => ctx.db.patch(roleplaySessionId, { turnCount: 7 }));
    const completed = await learner.mutation(internal.domains.roleplay.interface.appendTurn, {
      ...turn(roleplaySessionId, "final", 7),
      completed: true,
    });
    const coachSession = await learner.query(api.domains.coaching.interface.get, { coachSessionId, learningProfileId });
    expect(completed.session).toMatchObject({ status: "completed", turnCount: 8 });
    expect(coachSession).toMatchObject({ status: "completed", turnCount: 8 });
  });

  it("enforces ownership and gives review generation one active lease", async () => {
    const { learner, other, roleplaySessionId, coachSessionId } = await activeRoleplay();
    const createArgs = {
      coachSessionId,
      request: {
        situation: "Ask for a refund",
        pressure: "realistic" as const,
        castMode: "one" as const,
        language: "Italian",
      },
      clientRequestId: "stable-roleplay-request",
    };
    const created = await learner.mutation(internal.domains.roleplay.interface.createPending, createArgs);
    const repeated = await learner.mutation(internal.domains.roleplay.interface.createPending, createArgs);
    expect(repeated.item?._id).toBe(created.item?._id);
    expect(created.item?.coachSessionId).toBeTruthy();
    await expect(other.query(api.domains.roleplay.interface.get, { roleplaySessionId })).resolves.toBeNull();
    await expect(other.query(api.domains.roleplay.interface.listMessages, { roleplaySessionId })).rejects.toThrow("Roleplay not found");
    await learner.mutation(internal.domains.roleplay.interface.appendTurn, {
      ...turn(roleplaySessionId, "reviewed-reply", 0), completed: true,
    });
    const first = await learner.mutation(internal.domains.roleplay.interface.beginReview, { id: roleplaySessionId });
    const second = await learner.mutation(internal.domains.roleplay.interface.beginReview, { id: roleplaySessionId });
    expect(first.shouldGenerate).toBe(true);
    expect(second.shouldGenerate).toBe(false);
  });

  it("leaves a zero-reply call unassessed without AI, outcomes, or a Learning Focus", async () => {
    const { t, learner, roleplaySessionId } = await activeRoleplay();
    await t.run(async (ctx) => {
      await ctx.db.patch(roleplaySessionId, { channel: "call", exerciseRef });
      await ctx.db.insert("roleplayMessages", {
        roleplaySessionId, role: "npc", content: "Pronto, dimmi pure.",
        sceneIndex: 0, turnIndex: 0, createdAt: Date.now(),
      });
    });
    await learner.mutation(api.domains.roleplay.interface.finish, { roleplaySessionId });
    const completed = await learner.action(api.domains.roleplay.actions_interface.generateReview, { roleplaySessionId });
    expect(completed).toMatchObject({ status: "completed", reviewStatus: "ready", turnCount: 0 });
    expect(completed?.review).toBeUndefined();
    expect(structuredOutput).not.toHaveBeenCalled();

    // A late/stale reviewer must not turn missing evidence into a failing grade.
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

  it.each(["Elena", undefined])("grounds the participant through scenario, character memory, and live turns (%s)", async displayName => {
    const profile = await roleplayProfile(displayName);
    vi.mocked(structuredOutput).mockResolvedValueOnce({ ...validScenario, briefGoals });
    await generateRoleplayScenario(profile, request);
    const scenarioPrompt = vi.mocked(structuredOutput).mock.calls[0][1] as string;
    vi.mocked(textOutput).mockResolvedValueOnce("You are Marta, a busy clerk.");
    const compiled = await compileRoleplaySimulationPrompt(profile, validScenario, request);
    vi.mocked(structuredOutput).mockResolvedValueOnce({
      npcMessages: [{ speakerName: "Marta", content: "Certo.", translation: "Certainly." }],
      nextSceneIndex: 0, completed: false, objectiveProgress: "Started", sceneEvent: null, sceneEventTranslation: null, voiceStyleCue: null,
    });
    await generateRoleplayTurn({
      scenario: validScenario, proficiencyLevel: 1, participantName: displayName,
      simulationPrompt: compiled.simulationPrompt,
      currentSceneIndex: 0, turnCount: 0, graceTurns: 2, userMessage: "Buongiorno", history: [],
    });
    const livePrompt = vi.mocked(structuredOutput).mock.calls[1][1] as string;
    for (const prompt of [scenarioPrompt, compiled.promptCompilerInput, compiled.simulationPrompt, livePrompt]) {
      expect(prompt).toContain(displayName ? 'profile name is "Elena"' : "name is not known");
      expect(prompt).toContain("not invent");
      expect(prompt).toContain("Never infer them from the name");
      expect(prompt).not.toContain("Andre");
    }
  });

  it.each([0, 1, 2])("calibrates review explanations and preserves typed and spoken evidence at level %i", async proficiencyLevel => {
    const transcript = [
      { role: "user", messageId: "typed-1", content: "Un biglietto.", actualInput: "typed" },
      { role: "user", messageId: "spoken-2", content: "Per Roma.", actualInput: "transcribed", supportFlags: { transcriptVisible: true } },
    ].map(message => JSON.stringify(message)).join("\n");
    await generateRoleplayReview({
      promptFoundation: [], learningLanguageName: "Italian", proficiencyLevel, channel: "call",
      scenario: validScenario, pace: null, transcript, existingLearningFocuses: [],
    });
    const messages = vi.mocked(structuredOutput).mock.calls[0][1];
    if (typeof messages === "string") throw new Error("Review must keep transcript separate from policy");
    for (const rule of [
      proficiencyLevel <= 1 ? "rationale must be in clear, simple English" : "rationale must be in Italian",
      "For typed replies, assess written comprehension and written expression only",
      "not pronunciation, accent, acoustic fluency, or listening speed",
    ]) expect(messages[0]).toMatchObject({ role: "system", content: expect.stringContaining(rule) });
    expect(messages.at(-1)).toMatchObject({ role: "user", content: expect.stringContaining(transcript) });
  });

  it("requests a bounded situation reading with a user turn and rejects an empty answer", async () => {
    const context = {
      profile: await roleplayProfile(), learningLanguage: "Italian", scenario: validScenario,
      roleplayHistory: [], coachHistory: [], userMessage: "",
    };
    vi.mocked(textOutput).mockResolvedValueOnce("The clerk needs your destination.");
    await expect(generateRoleplaySituationReading(context)).resolves.toBe("The clerk needs your destination.");
    const [messages, options] = vi.mocked(textOutput).mock.calls[0];
    expect(messages.at(-1)?.role).toBe("user");
    expect(options.maxTokens).toBeGreaterThan(500);
    vi.mocked(textOutput).mockResolvedValueOnce("  ");
    await expect(generateRoleplaySituationReading(context)).rejects.toThrow("empty response");
  });
});
