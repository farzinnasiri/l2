/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import type { Doc } from "../../_generated/dataModel";
import type { ActionCtx } from "../../_generated/server";
import schema from "../../schema";
import { authoredChallengeByKey } from "../../../shared/challenges/packs";
import type { ChatMessageCardV2, PhrasePack } from "../../../shared/vocabulary/phrase_pack";
import type { AuthoredChallenge } from "../../../shared/challenges/model";
import { buildChallengeCard, buildPhrasePackCard, buildSessionLaunchCard, proposeChallengeCard } from "./cards";
import { buildHarnessTools, l2TurnActor, recoverHarnessTurn } from "./harness_tools";
import { generateCoachReply } from "./reply";
import { learningPlanAccount } from "../learning_plan/plan_account.fixture";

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
  const actionCtx = { runQuery: learner.query, runMutation: learner.mutation } as unknown as Pick<ActionCtx, "runQuery" | "runMutation">;
  const addCard = (card: ChatMessageCardV2) => t.run(async (ctx) => {
    const published = await proposeChallengeCard(ctx, (await ctx.db.get(learningProfileId))!, card);
    const id = await ctx.db.insert("chatMessages", {
      sessionId: generalConversationId, role: "assistant", content: "Want to go ahead?", sequence: 1, createdAt: 1, ui: published,
    });
    return (await ctx.db.get(id))!;
  });
  return { t, learner, actionCtx, learningProfileId, generalConversationId, coachSessionId, addCard };
}

const challenge = authoredChallengeByKey("it_bar_restaurant")!;
const interview: AuthoredChallenge = {
  challengeKey: "custom_interview", edition: 1, language: "it", title: "Job interview in Italian",
  libraryLabel: "Work", outcome: "Answer interview questions about your work without English.",
  summary: "Introduce yourself, explain your work, and ask a question back.", days: 5, dailyMinutes: 25,
  finale: { title: "Do a mock interview with a friend", detail: "Ten minutes, Italian only." },
  steps: [1, 2, 3].map((order) => ({
    stepKey: `s${order}`, order, title: `Step ${order}`, summary: "Practice.", outcomeKey: `custom_interview:s${order}`,
    criterionKey: "answer_questions", variantKey: `s${order}_main`, alternateVariantKey: `s${order}_changed`, rubricVersion: 1,
    preferredChannel: "in_person" as const,
    roleplaySeed: {
      situation: "An interviewer asks about your work.", pressure: order === 3 ? "realistic" as const : "gentle" as const,
      briefGoals: ["Answer the question."], requiredFollowUp: "Ask “Di cosa si occupa?”.",
      targetChunks: ["Mi occupo di software."], acceptableShortReplies: ["Sì."],
    },
    phrases: order === 3 ? [] : [{ term: `Frase ${order}`, translation: `Phrase ${order}` }],
    ...(order === 3 ? { finalTest: true } : {}),
  })),
};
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
  const agreements = await t.run((ctx) => ctx.db.query("planAgreements").withIndex("by_learningProfileId_and_status", (q) =>
    q.eq("learningProfileId", learningProfileId).eq("status", "active")).collect());
  expect(agreements).toMatchObject([{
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

test("a Challenge made with L2 locks in from its chat card and stays in the list", async () => {
  const { t, learner, learningProfileId, addCard } = await fixture();
  await t.run((ctx) => ctx.db.insert("customChallenges", {
    learningProfileId, challengeKey: interview.challengeKey, status: "draft", request: "job interview",
    challenge: interview, createdAt: 1, updatedAt: 1,
  }));
  const card = await addCard(buildChallengeCard(interview));
  expect(await learner.mutation(api.domains.coaching.interface.applyCardAction, {
    learningProfileId, messageId: card._id, expectedCardRevision: 1, action: "primary", submissionId: "lock-in",
  })).toMatchObject({ status: "applied" });
  const state = await t.run(async (ctx) => ({
    agreements: await ctx.db.query("planAgreements").collect(),
    rows: await ctx.db.query("customChallenges").collect(),
  }));
  expect(state.agreements).toMatchObject([{ challengeKey: interview.challengeKey, status: "active", currentStepKey: "s1" }]);
  expect(state.rows).toMatchObject([{ status: "saved" }]);
});

test("inspect has no durable effect and the single offer survives retry before turn commit", async () => {
  const { t, learner, actionCtx: ctx, learningProfileId, generalConversationId, coachSessionId } = await fixture();
  const turn = { generalConversationId, clientTurnId: "offer-turn", requestFingerprint: "learner-request", expectedTurnCount: 1 };
  const onOffer = vi.fn();
  const makeTools = (recovered: Awaited<ReturnType<typeof recoverHarnessTurn>> = null) =>
    buildHarnessTools({
      ctx, learningProfile: { _id: learningProfileId, language: "it" }, activeFocus: null, focusChunks: [],
      history: [], learnerMessage: "I want to practice at restaurants", turn, recovered,
      onOffer, onPlanChange: vi.fn(), generatePack: async () => market, draftChallenge: async () => interview,
    });
  const [inspect, offer, apply] = makeTools();
  const inspected = await inspect.execute({ view: "challenge" });
  expect(inspected).toMatchObject({ candidates: expect.arrayContaining([expect.objectContaining({ challengeKey: challenge.challengeKey })]) });
  await inspect.execute({ view: "plan" });
  expect(await inspect.execute({ view: "focus" })).toEqual({ error: "Inspection limit reached" });
  expect(await recoverHarnessTurn(ctx, l2TurnActor(learningProfileId, turn), turn)).toBeNull();
  expect(onOffer).not.toHaveBeenCalled();
  expect(await apply.execute({ cardMessageId: "invented", choice: "primary" })).toHaveProperty("error");
  expect(await offer.execute({ kind: "challenge", key: challenge.challengeKey }))
    .toMatchObject({ offered: "challenge_card", days: challenge.days, lastDay: expect.stringMatching(/^[A-Z][a-z]+day, [A-Z][a-z]+ \d+$/) });
  expect(await offer.execute({ kind: "activity", candidate: "practice" })).toHaveProperty("error");
  expect(onOffer).toHaveBeenCalledTimes(1);
  const recovered = await recoverHarnessTurn(ctx, l2TurnActor(learningProfileId, turn), turn);
  expect(recovered).toMatchObject({ kind: "offer", card: { phase: "offered" } });
  expect(await makeTools(recovered)[1].execute({ kind: "challenge", key: challenge.challengeKey })).toHaveProperty("error");
  if (recovered?.kind !== "offer") throw new Error("Expected a recovered offer");
  const committed = await learner.mutation(internal.domains.coaching.interface.appendTurn, {
    coachSessionId, clientTurnId: turn.clientTurnId, expectedTurnCount: turn.expectedTurnCount,
    learnerContent: "I want to practice at restaurants", coachContent: "Want to try this Challenge?",
    coachUi: recovered.card,
  });
  const cards = await learner.query(api.domains.coaching.interface.getConversationCards, { learningProfileId, generalConversationId });
  const revisions = await t.run((ctx) => ctx.db.query("planAgreementRevisions").collect());
  expect(revisions).toMatchObject([{ status: "proposed", proposedBy: "l2" }]);
  expect(cards).toEqual([{
    messageId: committed.assistantMessage?._id,
    card: { ...recovered.card, ownerRefJson: JSON.stringify({ challengeKey: challenge.challengeKey, edition: challenge.edition, revisionId: revisions[0]._id }) },
  }]);
  expect(await t.run((ctx) => ctx.db.query("planAgreements").collect())).toEqual([]);
  const replayed = await learner.mutation(internal.domains.coaching.interface.appendTurn, {
    coachSessionId, clientTurnId: turn.clientTurnId, expectedTurnCount: turn.expectedTurnCount,
    learnerContent: "I want to practice at restaurants", coachContent: "Want to try this Challenge?",
    coachUi: recovered.card,
  });
  expect(replayed.assistantMessage?._id).toBe(committed.assistantMessage?._id);
  expect(await t.run((ctx) => ctx.db.query("planAgreementRevisions").collect())).toHaveLength(1);
});

test("an offer recovered with a proposal that is no longer open is proposed again when it publishes", async () => {
  const { t, learner, learningProfileId, addCard } = await fixture();
  const stale = await addCard(buildChallengeCard(challenge));
  const staleRevisionId = stale.ui?.kind === "card_v2" ? JSON.parse(stale.ui.ownerRefJson).revisionId : undefined;
  await t.run((ctx) => ctx.db.patch(staleRevisionId, { status: "withdrawn", decidedAt: Date.now() }));
  const republished = await addCard(stale.ui?.kind === "card_v2" ? stale.ui : buildChallengeCard(challenge));
  expect(await learner.mutation(api.domains.coaching.interface.applyCardAction, {
    learningProfileId, messageId: republished._id, expectedCardRevision: 1, action: "primary", submissionId: "fresh",
  })).toMatchObject({ status: "applied" });
});

test("a staged Challenge offer whose turn loses leaves the visible card working", async () => {
  const { t, learner, actionCtx: ctx, learningProfileId, generalConversationId, coachSessionId, addCard } = await fixture();
  const visible = await addCard(buildChallengeCard(challenge));
  const turn = { generalConversationId, clientTurnId: "losing-turn", requestFingerprint: "losing-request", expectedTurnCount: 1 };
  const [, offer] = buildHarnessTools({
    ctx, learningProfile: { _id: learningProfileId, language: "it" }, activeFocus: null, focusChunks: [],
    history: [], learnerMessage: "Something else?", turn, recovered: null,
    onOffer: vi.fn(), onPlanChange: vi.fn(), generatePack: async () => market, draftChallenge: async () => interview,
  });
  expect(await offer.execute({ kind: "challenge", key: challenge.challengeKey })).toMatchObject({ offered: "challenge_card" });
  await t.run((db) => db.db.patch(generalConversationId, { turnCount: 2 }));
  await expect(learner.mutation(internal.domains.coaching.interface.appendTurn, {
    coachSessionId, clientTurnId: turn.clientTurnId, expectedTurnCount: turn.expectedTurnCount,
    learnerContent: "Something else?", coachContent: "Try this one", coachUi: buildChallengeCard(challenge),
  })).rejects.toThrow("COACH_TURN_CONFLICT");
  expect(await learner.mutation(api.domains.coaching.interface.applyCardAction, {
    learningProfileId, messageId: visible._id, expectedCardRevision: 1, action: "primary", submissionId: "still-works",
  })).toMatchObject({ status: "applied" });
});

test("a Challenge card from before proposals asks for a fresh offer instead of starting", async () => {
  const { t, learner, learningProfileId, generalConversationId } = await fixture();
  const messageId = await t.run((ctx) => ctx.db.insert("chatMessages", {
    sessionId: generalConversationId, role: "assistant", content: "Start it?", sequence: 1, createdAt: 1, ui: buildChallengeCard(challenge),
  }));
  expect(await learner.mutation(api.domains.coaching.interface.applyCardAction, {
    learningProfileId, messageId, expectedCardRevision: 1, action: "primary", submissionId: "legacy",
  })).toEqual({ status: "owner_changed" });
  expect(await t.run((ctx) => ctx.db.query("planAgreements").collect())).toEqual([]);
});

test("conversational apply rejects uncertain or ambiguous assent and recovers an authorized action", async () => {
  const { t, learner, actionCtx: ctx, learningProfileId, generalConversationId, addCard } = await fixture();
  const card = await addCard(buildChallengeCard(challenge));
  const other = await addCard(buildSessionLaunchCard("Practice", { kind: "practice" }));
  const turn = { generalConversationId, clientTurnId: "apply-turn", requestFingerprint: "learner-assent", expectedTurnCount: 1 };
  const makeTools = (learnerMessage: string, history: Doc<"chatMessages">[]) => buildHarnessTools({
    ctx, learningProfile: { _id: learningProfileId, language: "it" }, activeFocus: null, focusChunks: [],
    history, learnerMessage, turn, recovered: null, onOffer: vi.fn(), onPlanChange: vi.fn(),
    draftChallenge: async () => interview, generatePack: async () => market,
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
    actor: l2TurnActor(learningProfileId, turn), generalConversationId, clientTurnId: turn.clientTurnId, requestFingerprint: turn.requestFingerprint,
  })).toEqual({ kind: "apply", result });
});

test("OpenRouter inspect then parallel respond and offer stages one Challenge made with L2 without starting it", async () => {
  const { t, actionCtx: ctx, learningProfileId, generalConversationId } = await fixture();
  const turn = { generalConversationId, clientTurnId: "openrouter-challenge", requestFingerprint: "challenge-request", expectedTurnCount: 1 };
  const onOffer = vi.fn();
  const draftChallenge = vi.fn(async () => {
    await t.run((db) => db.db.insert("customChallenges", {
      learningProfileId, challengeKey: interview.challengeKey, status: "draft", request: "job interview",
      challenge: interview, createdAt: 1, updatedAt: 1,
    }));
    return interview;
  });
  const tools = buildHarnessTools({
    ctx, learningProfile: { _id: learningProfileId, language: "it" }, activeFocus: null, focusChunks: [],
    history: [], learnerMessage: "Make me a challenge for a job interview", turn, recovered: null,
    onOffer, onPlanChange: vi.fn(), draftChallenge, generatePack: async () => market,
  });
  const reply = {
    move: { kind: "help", note: "Review the challenge" }, bubbles: ["Here's your challenge. Start it?"],
    expression: null, reaction: null, suggestions: ["Start it", "Change it"],
  };
  const call = (name: string, args: unknown) => ({
    id: `call-${name}`, type: "function", function: { name, arguments: JSON.stringify(args) },
  });
  const calls = [
    [call("inspect", { request: { view: "challenge" } })],
    [call("respond", reply), call("offer", { request: { kind: "make_challenge", goal: "A job interview in Italian", days: 5 } })],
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
      userMessage: "Make me a challenge for a job interview",
    }, tools))
      .resolves.toMatchObject({ content: "Here's your challenge. Start it?" });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(draftChallenge).toHaveBeenCalledWith({ goal: "A job interview in Italian", days: 5, depth: "full" });
    expect(onOffer).toHaveBeenCalledTimes(1);
    expect(await recoverHarnessTurn(ctx, l2TurnActor(learningProfileId, turn), turn)).toMatchObject({ kind: "offer", card: { template: "challenge_card", phase: "offered" } });
    expect(await t.run((db) => db.db.query("planAgreements").collect())).toEqual([]);
    const body = JSON.parse(String(fetch.mock.calls[0][1]?.body));
    const system = body.messages.filter((message: { role: string }) => message.role === "system")
      .map((message: { content: string }) => message.content).join("\n");
    expect(system).toContain("never ask whether to create, gather or prepare it");
    for (const template of ["phrase_pack", "session_launch", "challenge_card"]) {
      expect(system).toContain(template);
    }
    expect(system).toContain("A visible card isn't proof of saving, starting or accepting");
    expect(system).toContain("If they show embarrassment, self-doubt, confusion, anxiety or panic");
    expect(system).toContain("The tone rules in TONE AND ACCURACY override every example below");
    expect(system).toContain("avoid absolutes like \"always polite\"");
    expect(body.tools.find((tool: { function: { name: string } }) => tool.function.name === "offer"))
      .toMatchObject({ function: { parameters: { type: "object", required: ["request"] } } });
  } finally {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  }
});

test("L2 changes one unstarted activity in a turn and the turn shows the change with Undo", async () => {
  const { t, learner, learningProfileId } = await learningPlanAccount();
  await learner.mutation(api.domains.learning_plan.interface.ensureToday, { learningProfileId });
  const { generalConversationId, coachSessionId } = await t.run(async (ctx) => {
    const generalConversationId = await ctx.db.insert("chatSessions", { learningProfileId, turnCount: 0, createdAt: 1, updatedAt: 1 });
    const coachSessionId = await ctx.db.insert("coachSessions", {
      learningProfileId, generalConversationId, mode: "general", origin: "chat", status: "active",
      historyVisible: true, turnCount: 0, createdAt: 1, updatedAt: 1,
    });
    await ctx.db.patch(generalConversationId, { coachSessionId });
    return { generalConversationId, coachSessionId };
  });
  const turn = { generalConversationId, clientTurnId: "tired-turn", requestFingerprint: "tired", expectedTurnCount: 0 };
  await t.mutation(internal.domains.coaching.runs_interface.start, {
    runId: l2TurnActor(learningProfileId, turn).runId, learningProfileId, trigger: { kind: "learner_message", clientTurnId: turn.clientTurnId, generalConversationId }, activity: "replying",
  });
  const onPlanChange = vi.fn();
  const ctx = { runQuery: learner.query, runMutation: learner.mutation } as unknown as Pick<ActionCtx, "runQuery" | "runMutation">;
  const [inspect, offer, , changePlan] = buildHarnessTools({
    ctx, learningProfile: { _id: learningProfileId, language: "it" }, activeFocus: null, focusChunks: [],
    history: [], learnerMessage: "I'm exhausted today", turn, recovered: null,
    onOffer: vi.fn(), onPlanChange, generatePack: async () => market, draftChallenge: async () => interview,
  });
  expect(changePlan.name).toBe("change_plan");
  expect(await changePlan.execute({ candidate: "candidate-1", note: "Lighter today." })).toHaveProperty("error");
  const { candidates } = await inspect.execute({ view: "plan" }) as { candidates: { handle: string; change: string | null }[] };
  const changeable = candidates.find((candidate) => candidate.change === "swap")!;
  expect(await changePlan.execute({ candidate: changeable.handle, family: null, note: "You're tired, so something lighter." }))
    .toMatchObject({ changed: true, kind: "swap" });
  expect(await changePlan.execute({ candidate: changeable.handle, note: "Again." })).toEqual({ error: "This turn already has an effect" });
  expect(await offer.execute({ kind: "activity", candidate: "practice" })).toHaveProperty("error");
  expect(onPlanChange).toHaveBeenCalledTimes(1);
  const run = await t.run((db) => db.db.query("l2Runs").unique());
  expect(run).toMatchObject({ activity: "changing_plan", operations: [{ name: "change_plan" }] });
  await learner.mutation(internal.domains.coaching.interface.appendTurn, {
    coachSessionId, clientTurnId: turn.clientTurnId, expectedTurnCount: 0,
    learnerContent: "I'm exhausted today", coachContent: "I swapped in something lighter.",
    coachPlanChangeId: onPlanChange.mock.calls[0][0].changeId,
  });
  const turns = await learner.query(api.domains.coaching.interface.listTurns, { coachSessionId });
  expect(turns.find(({ role }) => role === "assistant")).toMatchObject({
    planChange: { note: "You're tired, so something lighter.", status: "applied", canUndo: true },
  });
});

test("Not now on a Challenge proposal declines it, and the card can no longer start it", async () => {
  const { t, learner, learningProfileId, addCard } = await fixture();
  const card = await addCard(buildChallengeCard(challenge));
  expect(await learner.mutation(api.domains.coaching.interface.applyCardAction, {
    learningProfileId, messageId: card._id, expectedCardRevision: 1, action: "dismiss", submissionId: "not-now",
  })).toMatchObject({ status: "applied" });
  expect(await t.run((ctx) => ctx.db.query("planAgreementRevisions").collect())).toMatchObject([{ status: "declined" }]);
  expect(await learner.mutation(api.domains.coaching.interface.applyCardAction, {
    learningProfileId, messageId: card._id, expectedCardRevision: 2, action: "primary", submissionId: "start-anyway",
  })).toEqual({ status: "unavailable" });
  expect(await t.run((ctx) => ctx.db.query("planAgreements").collect())).toEqual([]);
});
