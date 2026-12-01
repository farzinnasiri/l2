/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import type { Doc } from "../../_generated/dataModel";
import type { ActionCtx } from "../../_generated/server";
import schema from "../../schema";
import { authoredChallengeByKey } from "../../../src/domains/challenges/packs";
import type { ChatMessageCardV2, PhrasePack } from "../../../src/domains/vocabulary/phrase-pack";
import { coordinatedPlan, planningReply } from "../learning_plan/planning.fixture";
import {
  buildAttemptReceiptCard,
  buildChallengeCard,
  buildPhrasePackCard,
  buildPlanProposalCard,
  buildSessionLaunchCard,
} from "./cards";
import { buildHarnessTools, recoverHarnessTurn } from "./harness_tools";
import { generateCoachReply } from "./reply";

const modules = import.meta.glob("/convex/**/*.*s");

async function fixture() {
  const t = convexTest(schema, modules);
  const identity = { subject: "harness-learner", tokenIdentifier: "test|harness-learner" };
  const { learningProfileId, generalConversationId, coachSessionId } = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier, clerkUserId: identity.subject, role: "learner", createdAt: 1, updatedAt: 1,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId, language: "it", setupStatus: "completed", proficiency: 2,
      desiredLanguageSelf: { contexts: ["independence"], qualities: ["curious"] },
      trainingRhythm: "flow", exposureChannels: ["media"], createdAt: 1, updatedAt: 1,
    });
    const generalConversationId = await ctx.db.insert("chatSessions", {
      learningProfileId, turnCount: 1, createdAt: 1, updatedAt: 1,
    });
    const coachSessionId = await ctx.db.insert("coachSessions", {
      learningProfileId, generalConversationId, mode: "general", origin: "chat", status: "active",
      historyVisible: true, turnCount: 1, createdAt: 1, updatedAt: 1,
    });
    await ctx.db.patch(generalConversationId, { coachSessionId });
    return { learningProfileId, generalConversationId, coachSessionId };
  });
  const learner = t.withIdentity(identity);
  // convex-test exposes additional local-function overloads on these methods.
  const actionCtx = { runQuery: learner.query, runMutation: learner.mutation } as unknown as Pick<ActionCtx, "runQuery" | "runMutation">;
  const addCard = (card: ChatMessageCardV2) => t.run(async (ctx) => {
    const id = await ctx.db.insert("chatMessages", {
      sessionId: generalConversationId, role: "assistant", content: "Want to go ahead?", sequence: 1, createdAt: 1, ui: card,
    });
    return (await ctx.db.get(id))!;
  });
  return { t, learner, actionCtx, learningProfileId, generalConversationId, coachSessionId, addCard };
}

const challenge = authoredChallengeByKey("it_bar_restaurant")!;
const market: PhrasePack = {
  place: "Produce stall", label: "Market",
  phrases: [
    { term: "un etto", translation: "a hundred grams", kind: "chunk", meanings: [{ translation: "a hundred grams", examples: [], grammaticalContext: "Quantity" }] },
    { term: "Quanto costa?", translation: "How much is it?", kind: "sentence", meanings: [{ translation: "How much is it?", examples: [], grammaticalContext: "Question" }] },
  ],
};

test("two devices join a pinned Challenge once and replay the original successful action", async () => {
  const { t, learner, learningProfileId, generalConversationId, addCard } = await fixture();
  const card = await addCard(buildChallengeCard(challenge));
  const action = { learningProfileId, messageId: card._id, expectedCardRevision: 1, action: "primary" as const };
  const apply = (submissionId: string) => learner.mutation(api.domains.coaching.interface.applyCardAction, { ...action, submissionId });
  const [first, second] = await Promise.all([apply("device-a"), apply("device-b")]);
  expect(first).toMatchObject({ status: "applied", cardRevision: 2 });
  expect(second).toEqual(first);
  expect(await apply("device-a")).toEqual(first);
  const another = await addCard(buildChallengeCard(challenge));
  await learner.mutation(api.domains.coaching.interface.applyCardAction, {
    ...action, messageId: another._id, submissionId: "another-card",
  });
  const enrollments = await t.run((ctx) => ctx.db.query("challengeEnrollments").collect());
  expect(enrollments).toMatchObject([{
    challengeKey: challenge.challengeKey, edition: challenge.edition, currentStepKey: challenge.steps[0].stepKey,
  }]);
  const cards = await learner.query(api.domains.coaching.interface.getConversationCards, { learningProfileId, generalConversationId });
  expect(cards.find(({ messageId }) => messageId === card._id)?.card).toMatchObject({
    phase: "applied", cardRevision: 2, snapshotJson: card.ui?.kind === "card_v2" ? card.ui.snapshotJson : "",
  });
  const outsider = t.withIdentity({ subject: "other", tokenIdentifier: "test|other" });
  await expect(outsider.query(api.domains.coaching.interface.getConversationCards, {
    learningProfileId, generalConversationId,
  })).rejects.toThrow();
  await expect(outsider.mutation(api.domains.coaching.interface.applyCardAction, { ...action, submissionId: "device-a" })).rejects.toThrow();
});

test("phrase selections stay readable across partial saves, stale taps and dismissal", async () => {
  const { t, learner, learningProfileId, addCard } = await fixture();
  const card = await addCard(buildPhrasePackCard(market));
  const apply = (action: "save_selection" | "dismiss", expectedCardRevision: number, submissionId: string, itemKeys?: string[]) =>
    learner.mutation(api.domains.coaching.interface.applyCardAction, { learningProfileId, messageId: card._id, action, expectedCardRevision, submissionId, itemKeys });

  await expect(apply("save_selection", 1, "invalid", ["not-an-item"])).rejects.toThrow("Select phrases from this card");
  const first = await apply("save_selection", 1, "first", ["1", "1"]);
  expect(first).toMatchObject({ status: "applied", cardRevision: 2 });
  expect(await apply("save_selection", 1, "first", ["1"])).toEqual(first);
  expect(await apply("save_selection", 1, "stale", ["2"])).toEqual({ status: "stale", currentRevision: 2 });
  const second = await apply("save_selection", 2, "second", ["1", "2"]);
  expect(second.status === "applied" && JSON.parse(second.resultJson)).toMatchObject({ saved: 1, savedItemKeys: ["1", "2"] });
  expect(await apply("dismiss", 3, "dismiss")).toMatchObject({ status: "applied", cardRevision: 4 });
  expect(await apply("save_selection", 4, "withdrawn", ["2"])).toEqual({ status: "unavailable" });
  const state = await t.run(async (ctx) => ({
    terms: await ctx.db.query("terms").collect(),
    ui: (await ctx.db.get(card._id))?.ui,
  }));
  expect(state.terms.map(({ term }) => term).sort()).toEqual(["Quanto costa?", "un etto"]);
  expect(state.ui).toMatchObject({ phase: "withdrawn", snapshotJson: card.ui?.kind === "card_v2" ? card.ui.snapshotJson : "" });
});

test("launch opens an owned Activity through the owner mutation and persists its route", async () => {
  const { t, learner, learningProfileId, addCard } = await fixture();
  const activityId = await t.run(async (ctx) => {
    const planId = await ctx.db.insert("masteryPlans", {
      learningProfileId, language: "it", localDate: "2026-11-30", timeZone: "Europe/Rome", status: "active",
      policyVersion: "test", cycle: 0, swapUsed: false, supplementalAdded: false, createdAt: 1, updatedAt: 1,
    });
    return ctx.db.insert("masteryMissions", {
      planId, learningProfileId, language: "it", ordinal: 0, cycle: 0, activityId: "smart-practice", family: "retrieval",
      title: "Practice", detail: "", reasonCode: "", status: "pending", availability: "anytime", selectionScore: 1,
      launch: { kind: "practice", mode: "smart", size: 5, sessionPurpose: "Recall" }, createdAt: 1, updatedAt: 1,
    });
  });
  const { _id: messageId } = await addCard(buildSessionLaunchCard("Practice", { kind: "activity", activityId }));
  const result = await learner.mutation(api.domains.coaching.interface.applyCardAction, {
    learningProfileId, messageId, expectedCardRevision: 1, action: "primary", submissionId: "start",
  });
  expect(result.status === "applied" && JSON.parse(result.resultJson)).toMatchObject({ route: `/practice?activity=${activityId}` });
  expect(await t.run((ctx) => ctx.db.get(activityId))).toMatchObject({ status: "in_progress" });
});

test("Plan activation and real-world attempt recording respect the agreed revision", async () => {
  const { t, learner, learningProfileId, addCard } = await fixture();
  const plan = coordinatedPlan();
  const planMessage = await addCard(buildPlanProposalCard(planningReply(plan), 0));
  const accept = (message: Doc<"chatMessages">, submissionId: string) => learner.mutation(api.domains.coaching.interface.applyCardAction, {
    learningProfileId, messageId: message._id, expectedCardRevision: 1, action: "primary", submissionId,
  });
  expect(await t.run((ctx) => ctx.db.query("learningPlanAgreements").collect())).toEqual([]);
  expect(await accept(planMessage, "agree")).toMatchObject({ status: "applied" });
  const report = "I answered two questions from my colleagues.";
  const stale = await addCard(buildAttemptReceiptCard(plan.goals[0], report, 0));
  expect(await accept(stale, "outdated-attempt")).toEqual({ status: "owner_changed" });
  const current = await addCard(buildAttemptReceiptCard(plan.goals[0], report, 1));
  expect(await accept(current, "attempt")).toMatchObject({ status: "applied" });
  expect(await t.run((ctx) => ctx.db.query("learningGoalAttempts").collect())).toMatchObject([{ goalId: "work", report }]);
  expect(await t.run((ctx) => ctx.db.query("learningPlanVersions").collect())).toHaveLength(1);
});

test("inspect has no durable effect and the single offer survives retry before turn commit", async () => {
  const { t, learner, actionCtx: ctx, learningProfileId, generalConversationId, coachSessionId } = await fixture();
  const turn = { generalConversationId, clientTurnId: "offer-turn", requestFingerprint: "learner-request", expectedTurnCount: 1 };
  const onOffer = vi.fn();
  const makeTools = (recovered: Awaited<ReturnType<typeof recoverHarnessTurn>> = null) =>
    buildHarnessTools({
      ctx, learningProfile: { _id: learningProfileId, language: "it" }, activeFocus: null, focusChunks: [],
      history: [], learnerMessage: "I want to practice at restaurants", turn, recovered,
      onOffer, generatePack: async () => market, draftPlan: async () => planningReply(),
    });
  const [inspect, offer, apply] = makeTools();
  const inspected = await inspect.execute({ view: "challenge" });
  expect(inspected).toMatchObject({ candidates: expect.arrayContaining([expect.objectContaining({ challengeKey: challenge.challengeKey })]) });
  await inspect.execute({ view: "plan" });
  expect(await inspect.execute({ view: "focus" })).toEqual({ error: "Inspection limit reached" });
  expect(await recoverHarnessTurn(ctx, turn)).toBeNull();
  expect(onOffer).not.toHaveBeenCalled();
  expect(await apply.execute({ cardMessageId: "invented", choice: "primary" })).toHaveProperty("error");
  expect(await offer.execute({ kind: "challenge", key: challenge.challengeKey })).toMatchObject({ offered: "challenge_card" });
  expect(await offer.execute({ kind: "activity", candidate: "practice" })).toHaveProperty("error");
  expect(onOffer).toHaveBeenCalledTimes(1);
  const recovered = await recoverHarnessTurn(ctx, turn);
  expect(recovered).toMatchObject({ kind: "offer", card: { phase: "offered" } });
  expect(await makeTools(recovered)[1].execute({ kind: "challenge", key: challenge.challengeKey })).toHaveProperty("error");
  if (recovered?.kind !== "offer") throw new Error("Expected a recovered offer");
  const committed = await learner.mutation(internal.domains.coaching.interface.appendTurn, {
    coachSessionId, clientTurnId: turn.clientTurnId, expectedTurnCount: turn.expectedTurnCount,
    learnerContent: "I want to practice at restaurants", coachContent: "Want to try this Challenge?",
    coachUi: recovered.card,
  });
  const cards = await learner.query(api.domains.coaching.interface.getConversationCards, { learningProfileId, generalConversationId });
  expect(cards).toEqual([{ messageId: committed.assistantMessage?._id, card: recovered.card }]);
  expect(await t.run((ctx) => ctx.db.query("challengeEnrollments").collect())).toEqual([]);
});

test("conversational apply rejects uncertain or ambiguous assent and recovers an authorized action", async () => {
  const { t, learner, actionCtx: ctx, learningProfileId, generalConversationId, addCard } = await fixture();
  const card = await addCard(buildChallengeCard(challenge));
  const other = await addCard(buildSessionLaunchCard("Practice", { kind: "practice" }));
  const turn = { generalConversationId, clientTurnId: "apply-turn", requestFingerprint: "learner-assent", expectedTurnCount: 1 };
  const makeTools = (learnerMessage: string, history: Doc<"chatMessages">[]) => buildHarnessTools({
    ctx, learningProfile: { _id: learningProfileId, language: "it" }, activeFocus: null, focusChunks: [],
    history, learnerMessage, turn, recovered: null, onOffer: vi.fn(),
    draftPlan: async () => planningReply(), generatePack: async () => market,
  });
  const input = { cardMessageId: card._id, choice: "primary" };
  expect(await makeTools("Maybe later", [card])[2].execute(input)).toHaveProperty("error");
  expect(await makeTools("Yes", [card, other])[2].execute(input)).toHaveProperty("error");
  expect(await t.run((db) => db.db.query("chatActionReceipts").collect())).toEqual([]);
  const [, offer, apply] = makeTools("Yes", [card]);
  const result = await apply.execute(input);
  expect(result).toMatchObject({ status: "applied" });
  expect(await offer.execute({ kind: "activity", candidate: "practice" })).toHaveProperty("error");
  expect(await learner.query(internal.domains.coaching.interface.getHarnessTurnEffect, {
    generalConversationId, clientTurnId: turn.clientTurnId, requestFingerprint: turn.requestFingerprint,
  })).toEqual({ kind: "apply", result });
});

test("OpenRouter inspect then parallel respond and offer stages one reviewable Plan without applying it", async () => {
  const { t, actionCtx: ctx, learningProfileId, generalConversationId } = await fixture();
  const turn = { generalConversationId, clientTurnId: "openrouter-plan", requestFingerprint: "plan-request", expectedTurnCount: 1 };
  const onOffer = vi.fn();
  const draftPlan = vi.fn(async () => planningReply());
  const tools = buildHarnessTools({
    ctx, learningProfile: { _id: learningProfileId, language: "it" }, activeFocus: null, focusChunks: [],
    history: [], learnerMessage: "Help me plan my week", turn, recovered: null,
    onOffer, draftPlan, generatePack: async () => market,
  });
  const reply = {
    move: { kind: "help", note: "Review the proposal" }, bubbles: ["How does this plan look?"],
    expression: null, catchUpProgress: null, suggestions: ["Use this plan", "Change it"],
  };
  const call = (name: string, args: unknown) => ({
    id: `call-${name}`, type: "function", function: { name, arguments: JSON.stringify(args) },
  });
  const calls = [
    [call("inspect", { request: { view: "plan" } })],
    // Gemini can put respond before the consequential tool in the same step.
    [call("respond", reply), call("offer", { request: { kind: "plan", change: "Plan a lighter week" } })],
  ];
  const fetch = vi.fn<(input: unknown, init?: RequestInit) => Promise<Response>>(async () => new Response(JSON.stringify({
    id: "gen-plan", model: "google/gemini-4-neon", object: "chat.completion", created: 0,
    choices: [{ index: 0, finish_reason: "tool_calls", message: { role: "assistant", content: null, tool_calls: calls.shift() } }],
  }), { headers: { "content-type": "application/json" } }));
  vi.stubEnv("OPENROUTER_API_KEY", "test-key");
  vi.stubGlobal("fetch", fetch);
  try {
    const profile = await t.run(async (ctx) => {
      const learningProfile = (await ctx.db.get(learningProfileId))!;
      const user = (await ctx.db.get(learningProfile.userId))!;
      return {
        ...user, learningProfileId, learningLanguage: learningProfile.language,
        proficiencyLevel: 0 as const, coachStyle: 1 as const, interestAreas: [], interests: [],
        desiredLanguageSelf: { contexts: ["independence" as const], qualities: ["curious" as const] },
        trainingRhythm: "flow" as const, exposureChannels: [], accessPlanKey: "base",
      };
    });
    await expect(generateCoachReply({
      profile, learningLanguage: "it", flow: { kind: "general" }, history: [],
      userMessage: "Help me plan my week",
    }, tools))
      .resolves.toMatchObject({ content: "How does this plan look?" });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(draftPlan).toHaveBeenCalledTimes(1);
    expect(onOffer).toHaveBeenCalledTimes(1);
    expect(await recoverHarnessTurn(ctx, turn)).toMatchObject({ kind: "offer", card: { template: "plan_proposal", phase: "offered" } });
    expect(await t.run((db) => db.db.query("learningPlanAgreements").collect())).toEqual([]);
    const body = JSON.parse(String(fetch.mock.calls[0][1]?.body));
    const system = body.messages.filter((message: { role: string }) => message.role === "system")
      .map((message: { content: string }) => message.content).join("\n");
    // These are behavioral prompt contracts at the actual provider boundary.
    expect(system).toContain("never ask permission to create or gather it again");
    for (const template of ["phrase_pack", "session_launch", "plan_proposal", "challenge_card", "attempt_receipt"]) {
      expect(system).toContain(template);
    }
    expect(system).toContain("An attached card is not proof of saving, starting, accepting or recording");
    expect(system).toContain("If they show embarrassment, self-doubt, confusion, anxiety or panic");
    expect(system).toContain("This rule overrides every playful example and reaction below");
    expect(system).toContain("Avoid absolute claims");
    expect(body.tools.find((tool: { function: { name: string } }) => tool.function.name === "offer"))
      .toMatchObject({ function: { parameters: { type: "object", required: ["request"] } } });
  } finally {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  }
});
