import { expect, test, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import type { ActionCtx } from "../../_generated/server";
import type { AuthoredChallenge } from "../../../shared/challenges/model";
import { authoredChallengeByKey } from "../../../shared/challenges/packs";
import type { ChatMessageCardV2, PhrasePack } from "../../../shared/vocabulary/phrase_pack";
import { createTestAccount } from "../../platform/testing/account.fixture";
import { buildChallengeCard, buildPhrasePackCard, buildSessionLaunchCard, proposeChallengeCard } from "./cards";
import { buildHarnessTools, l2TurnActor, recoverHarnessTurn } from "./harness_tools";
import { generateCoachReply } from "./reply";

const challenge = authoredChallengeByKey("it_bar_restaurant")!;
const interview: AuthoredChallenge = {
  challengeKey: "custom_interview", edition: 1, language: "it", title: "Job interview in Italian", libraryLabel: "Work",
  outcome: "Answer interview questions without English.", summary: "Introduce yourself and explain your work.", days: 5, dailyMinutes: 25,
  finale: { title: "Mock interview", detail: "Ten minutes, Italian only." },
  steps: [1, 2, 3].map((order) => ({
    stepKey: `s${order}`, order, title: `Step ${order}`, summary: "Practice.", outcomeKey: `custom_interview:s${order}`,
    criterionKey: "answer_questions", variantKey: `s${order}_main`, alternateVariantKey: `s${order}_changed`, rubricVersion: 1,
    preferredChannel: "in_person" as const,
    roleplaySeed: { situation: "Interviewer asks about work.", pressure: order === 3 ? "realistic" as const : "gentle" as const, briefGoals: ["Answer."], requiredFollowUp: "Ask back.", targetChunks: ["Mi occupo di software."], acceptableShortReplies: ["Sì."] },
    phrases: order === 3 ? [] : [{ term: `Frase ${order}`, translation: `Phrase ${order}` }], ...(order === 3 ? { finalTest: true } : {}),
  })),
};
const market: PhrasePack = {
  place: "Produce stall", label: "Market",
  phrases: [
    { term: "un etto", translation: "a hundred grams", kind: "chunk", meanings: [{ translation: "a hundred grams", examples: [], grammaticalContext: "Quantity" }] },
    { term: "Quanto costa?", translation: "How much is it?", kind: "sentence", meanings: [{ translation: "How much is it?", examples: [], grammaticalContext: "Question" }] },
  ],
};

async function fixture(turnCount = 1) {
  const { t, learner, learningProfileId } = await createTestAccount({ subject: "harness-learner", now: 1, profilePatch: { exposureChannels: ["media"] } });
  const { generalConversationId, coachSessionId } = await t.run(async (ctx) => {
    const generalConversationId = await ctx.db.insert("chatSessions", { learningProfileId, turnCount, createdAt: 1, updatedAt: 1 });
    const coachSessionId = await ctx.db.insert("coachSessions", { learningProfileId, generalConversationId, mode: "general", origin: "chat", status: "active", historyVisible: true, turnCount, createdAt: 1, updatedAt: 1 });
    await ctx.db.patch(generalConversationId, { coachSessionId });
    return { generalConversationId, coachSessionId };
  });
  const actionCtx = { runQuery: learner.query, runMutation: learner.mutation } as unknown as Pick<ActionCtx, "runQuery" | "runMutation">;
  const addCard = (card: ChatMessageCardV2) => t.run(async (ctx) => {
    const published = await proposeChallengeCard(ctx, (await ctx.db.get(learningProfileId))!, card);
    return (await ctx.db.get(await ctx.db.insert("chatMessages", { sessionId: generalConversationId, role: "assistant", content: "Go ahead?", sequence: 1, createdAt: 1, ui: published })))!;
  });
  const apply = (messageId: Doc<"chatMessages">["_id"], action: "primary" | "dismiss" | "save_selection", expectedCardRevision: number, submissionId: string, itemKeys?: string[]) =>
    learner.mutation(api.domains.coaching.interface.applyCardAction, { learningProfileId, messageId, action, expectedCardRevision, submissionId, itemKeys });
  const makeTools = (opts: {
    turn: { generalConversationId: typeof generalConversationId; clientTurnId: string; requestFingerprint: string; expectedTurnCount: number };
    learnerMessage: string; history?: Doc<"chatMessages">[]; recovered?: Awaited<ReturnType<typeof recoverHarnessTurn>>;
    onOffer?: (card: ChatMessageCardV2) => void; onPlanChange?: (change: { changeId: Id<"planChanges"> }) => void; draftChallenge?: () => Promise<AuthoredChallenge>;
  }) => buildHarnessTools({
    ctx: actionCtx, learningProfile: { _id: learningProfileId, language: "it" }, activeFocus: null, focusChunks: [],
    history: opts.history ?? [], learnerMessage: opts.learnerMessage, turn: opts.turn, recovered: opts.recovered ?? null,
    onOffer: opts.onOffer ?? (() => {}), onPlanChange: opts.onPlanChange ?? (() => {}), generatePack: async () => market, draftChallenge: opts.draftChallenge ?? (async () => interview),
  });
  return { t, learner, actionCtx, learningProfileId, generalConversationId, coachSessionId, addCard, apply, makeTools };
}

test("two devices join a pinned Challenge once, replay the result, and block outsiders", async () => {
  const { t, learningProfileId, generalConversationId, addCard, apply } = await fixture();
  const card = await addCard(buildChallengeCard(challenge));
  const [first, second] = await Promise.all([apply(card._id, "primary", 1, "device-a"), apply(card._id, "primary", 1, "device-b")]);
  expect(first).toMatchObject({ status: "applied", cardRevision: 2 });
  expect(second).toEqual(first);
  expect(await apply(card._id, "primary", 1, "device-a")).toEqual(first);
  const another = await addCard(buildChallengeCard(challenge));
  await apply(another._id, "primary", 1, "another");
  expect(await t.run((ctx) => ctx.db.query("planAgreements").withIndex("by_learningProfileId_and_status", (q) => q.eq("learningProfileId", learningProfileId).eq("status", "active")).collect()))
    .toMatchObject([{ challengeKey: challenge.challengeKey, edition: challenge.edition, currentStepKey: challenge.steps[0].stepKey }]);
  const outsider = t.withIdentity({ subject: "other", tokenIdentifier: "test|other" });
  await expect(outsider.query(api.domains.coaching.interface.getConversationCards, { learningProfileId, generalConversationId })).rejects.toThrow();
  await expect(outsider.mutation(api.domains.coaching.interface.applyCardAction, { learningProfileId, messageId: card._id, expectedCardRevision: 1, action: "primary", submissionId: "device-a" })).rejects.toThrow();
});

test("phrase selections handle partial saves, stale taps, and dismissal; launch cards open owned activities", async () => {
  const { t, learningProfileId, addCard, apply } = await fixture();
  const packCard = await addCard(buildPhrasePackCard(market));
  await expect(apply(packCard._id, "save_selection", 1, "bad", ["not-an-item"])).rejects.toThrow("Select phrases from this card");
  const first = await apply(packCard._id, "save_selection", 1, "first", ["1", "1"]);
  expect(first).toMatchObject({ status: "applied", cardRevision: 2 });
  expect(await apply(packCard._id, "save_selection", 1, "first", ["1"])).toEqual(first);
  expect(await apply(packCard._id, "save_selection", 1, "stale", ["2"])).toEqual({ status: "stale", currentRevision: 2 });
  const second = await apply(packCard._id, "save_selection", 2, "second", ["1", "2"]);
  expect(second.status === "applied" && JSON.parse(second.resultJson)).toMatchObject({ saved: 1, savedItemKeys: ["1", "2"] });
  expect(await apply(packCard._id, "dismiss", 3, "dismiss")).toMatchObject({ status: "applied", cardRevision: 4 });
  expect(await apply(packCard._id, "save_selection", 4, "withdrawn", ["2"])).toEqual({ status: "unavailable" });
  expect((await t.run((ctx) => ctx.db.query("terms").collect())).map(({ term }) => term).sort()).toEqual(["Quanto costa?", "un etto"]);

  const activityId = await t.run(async (ctx) => {
    const planId = await ctx.db.insert("masteryPlans", { learningProfileId, language: "it", localDate: "2026-11-30", timeZone: "Europe/Rome", status: "active", policyVersion: "test", cycle: 0, swapUsed: false, supplementalAdded: false, createdAt: 1, updatedAt: 1 });
    return ctx.db.insert("masteryMissions", { planId, learningProfileId, language: "it", ordinal: 0, cycle: 0, activityId: "smart-practice", family: "retrieval", title: "Practice", detail: "", reasonCode: "", status: "pending", availability: "anytime", selectionScore: 1, launch: { kind: "practice", mode: "smart", size: 5, sessionPurpose: "Recall" }, createdAt: 1, updatedAt: 1 });
  });
  const launch = await addCard(buildSessionLaunchCard("Practice", { kind: "activity", activityId }));
  const opened = await apply(launch._id, "primary", 1, "start");
  expect(opened.status === "applied" && JSON.parse(opened.resultJson)).toMatchObject({ route: `/practice?activity=${activityId}` });
  expect(await t.run((ctx) => ctx.db.get(activityId))).toMatchObject({ status: "in_progress" });
});

test("inspect has no durable effect and a single staged offer survives retry and idempotent commit", async () => {
  const { t, learner, actionCtx: ctx, learningProfileId, generalConversationId, coachSessionId, makeTools } = await fixture();
  const turn = { generalConversationId, clientTurnId: "offer-turn", requestFingerprint: "learner-request", expectedTurnCount: 1 };
  const onOffer = vi.fn();
  const [inspect, offer, applyTool] = makeTools({ turn, learnerMessage: "Restaurants", onOffer });
  expect(await inspect.execute({ view: "challenge" })).toMatchObject({ candidates: expect.arrayContaining([expect.objectContaining({ challengeKey: challenge.challengeKey })]) });
  await inspect.execute({ view: "plan" });
  expect(await inspect.execute({ view: "focus" })).toEqual({ error: "Inspection limit reached" });
  expect(await recoverHarnessTurn(ctx, l2TurnActor(learningProfileId, turn), turn)).toBeNull();
  expect(await applyTool.execute({ cardMessageId: "invented", choice: "primary" })).toHaveProperty("error");

  expect(await offer.execute({ kind: "challenge", key: challenge.challengeKey })).toMatchObject({ offered: "challenge_card", days: challenge.days });
  expect(await offer.execute({ kind: "activity", candidate: "practice" })).toHaveProperty("error");
  expect(onOffer).toHaveBeenCalledTimes(1);
  const recovered = await recoverHarnessTurn(ctx, l2TurnActor(learningProfileId, turn), turn);
  if (recovered?.kind !== "offer") throw new Error("Expected recovered offer");
  expect(await makeTools({ turn, learnerMessage: "retry", recovered })[1].execute({ kind: "challenge", key: challenge.challengeKey })).toHaveProperty("error");

  const commitArgs = { coachSessionId, clientTurnId: turn.clientTurnId, expectedTurnCount: 1, learnerContent: "Restaurants", coachContent: "Try this?", coachUi: recovered.card };
  const committed = await learner.mutation(internal.domains.coaching.interface.appendTurn, commitArgs);
  expect((await learner.mutation(internal.domains.coaching.interface.appendTurn, commitArgs)).assistantMessage?._id).toBe(committed.assistantMessage?._id);
  expect(await t.run((db) => db.db.query("planAgreementRevisions").collect())).toMatchObject([{ status: "proposed", proposedBy: "l2" }]);
  expect(await t.run((db) => db.db.query("planAgreements").collect())).toEqual([]);
});

test("staged Challenge proposals decline cleanly, reject legacy cards, republish withdrawn offers, and survive losing turns", async () => {
  const { t, learner, generalConversationId, coachSessionId, addCard, apply, makeTools } = await fixture();
  const declined = await addCard(buildChallengeCard(challenge));
  expect(await apply(declined._id, "dismiss", 1, "not-now")).toMatchObject({ status: "applied" });
  expect(await apply(declined._id, "primary", 2, "after-decline")).toEqual({ status: "unavailable" });
  expect(await t.run((ctx) => ctx.db.query("planAgreementRevisions").collect())).toMatchObject([{ status: "declined" }]);

  const legacyId = await t.run((ctx) => ctx.db.insert("chatMessages", { sessionId: generalConversationId, role: "assistant", content: "Start?", sequence: 2, createdAt: 1, ui: buildChallengeCard(challenge) }));
  expect(await apply(legacyId, "primary", 1, "legacy")).toEqual({ status: "owner_changed" });
  expect(await t.run((ctx) => ctx.db.query("planAgreements").collect())).toEqual([]);

  const visible = await addCard(buildChallengeCard(challenge));
  await t.run((ctx) => ctx.db.patch(visible.ui?.kind === "card_v2" ? JSON.parse(visible.ui.ownerRefJson).revisionId : undefined, { status: "withdrawn", decidedAt: Date.now() }));
  const republished = await addCard(visible.ui?.kind === "card_v2" ? visible.ui : buildChallengeCard(challenge));

  const losingTurn = { generalConversationId, clientTurnId: "losing-turn", requestFingerprint: "losing", expectedTurnCount: 1 };
  expect(await makeTools({ turn: losingTurn, learnerMessage: "Else?" })[1].execute({ kind: "challenge", key: challenge.challengeKey })).toMatchObject({ offered: "challenge_card" });
  await t.run((ctx) => ctx.db.patch(generalConversationId, { turnCount: 2 }));
  await expect(learner.mutation(internal.domains.coaching.interface.appendTurn, {
    coachSessionId, clientTurnId: losingTurn.clientTurnId, expectedTurnCount: 1, learnerContent: "Else?", coachContent: "Try", coachUi: buildChallengeCard(challenge),
  })).rejects.toThrow("COACH_TURN_CONFLICT");
  expect(await apply(republished._id, "primary", 1, "fresh")).toMatchObject({ status: "applied" });
});

test("OpenRouter parallel respond and offer drafts a custom Challenge without starting it, and locking it in saves it", async () => {
  const { t, actionCtx: ctx, learningProfileId, generalConversationId, addCard, apply, makeTools } = await fixture();
  const turn = { generalConversationId, clientTurnId: "openrouter-challenge", requestFingerprint: "req", expectedTurnCount: 1 };
  const draftChallenge = vi.fn(async () => {
    await t.run((db) => db.db.insert("customChallenges", { learningProfileId, challengeKey: interview.challengeKey, status: "draft", request: "interview", challenge: interview, createdAt: 1, updatedAt: 1 }));
    return interview;
  });
  const call = (name: string, args: unknown) => ({ id: `call-${name}`, type: "function", function: { name, arguments: JSON.stringify(args) } });
  const calls = [
    [call("inspect", { request: { view: "challenge" } })],
    [call("respond", { move: { kind: "help", note: "Review" }, bubbles: ["Here's your challenge. Start it?"], expression: null, reaction: null, suggestions: ["Start it", "Change it"] }), call("offer", { request: { kind: "make_challenge", goal: "A job interview in Italian", days: 5 } })],
  ];
  vi.stubEnv("OPENROUTER_API_KEY", "test-key");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ id: "g", model: "google/gemini-4-neon", object: "chat.completion", created: 0, choices: [{ index: 0, finish_reason: "tool_calls", message: { role: "assistant", content: null, tool_calls: calls.shift() } }] }), { headers: { "content-type": "application/json" } })));
  try {
    const profile = await t.run(async (db) => {
      const lp = (await db.db.get(learningProfileId))!;
      return { ...(await db.db.get(lp.userId))!, learningProfileId, learningLanguage: lp.language, proficiencyLevel: 0 as const, coachStyle: 1 as const, interestAreas: [], interests: [], desiredLanguageSelf: { contexts: ["independence" as const], qualities: ["curious" as const] }, trainingRhythm: "flow" as const, exposureChannels: [], accessPlanKey: "base" };
    });
    await expect(generateCoachReply({ profile, learningLanguage: "it", flow: { kind: "general" }, history: [], userMessage: "Make a challenge" }, makeTools({ turn, learnerMessage: "Make a challenge", draftChallenge }))).resolves.toMatchObject({ content: "Here's your challenge. Start it?" });
  } finally { vi.unstubAllEnvs(); vi.unstubAllGlobals(); }
  const recovered = await recoverHarnessTurn(ctx, l2TurnActor(learningProfileId, turn), turn);
  if (recovered?.kind !== "offer") throw new Error("Expected staged custom challenge");
  expect(await t.run((db) => db.db.query("planAgreements").collect())).toEqual([]);
  const card = await addCard(recovered.card);
  expect(await apply(card._id, "primary", 1, "lock-in")).toMatchObject({ status: "applied" });
  expect(await t.run((db) => db.db.query("planAgreements").collect())).toMatchObject([{ challengeKey: interview.challengeKey, status: "active", currentStepKey: "s1" }]);
  expect(await t.run((db) => db.db.query("customChallenges").collect())).toMatchObject([{ status: "saved" }]);
});

test("conversational apply rejects uncertain or ambiguous assent and recovers an authorized action", async () => {
  const { t, learner, learningProfileId, generalConversationId, addCard, makeTools } = await fixture();
  const card = await addCard(buildChallengeCard(challenge));
  const other = await addCard(buildSessionLaunchCard("Practice", { kind: "practice" }));
  const turn = { generalConversationId, clientTurnId: "apply-turn", requestFingerprint: "assent", expectedTurnCount: 1 };
  const input = { cardMessageId: card._id, choice: "primary" };

  expect(await makeTools({ turn, learnerMessage: "Maybe later", history: [card] })[2].execute(input)).toHaveProperty("error");
  expect(await makeTools({ turn, learnerMessage: "Yes", history: [card, other] })[2].execute(input)).toHaveProperty("error");
  expect(await t.run((db) => db.db.query("chatActionReceipts").collect())).toEqual([]);
  const [, offer, applyTool] = makeTools({ turn, learnerMessage: "Yes", history: [card] });
  const result = await applyTool.execute(input);
  expect(result).toMatchObject({ status: "applied" });
  expect(await offer.execute({ kind: "activity", candidate: "practice" })).toHaveProperty("error");
  expect(await learner.query(internal.domains.coaching.interface.getHarnessTurnEffect, {
    actor: l2TurnActor(learningProfileId, turn), generalConversationId, clientTurnId: turn.clientTurnId, requestFingerprint: turn.requestFingerprint,
  })).toEqual({ kind: "apply", result });
});

test("L2 changes one unstarted activity in a turn and the turn shows the change with Undo", async () => {
  const { t, learner, learningProfileId, generalConversationId, coachSessionId, makeTools } = await fixture(0);
  await learner.mutation(api.domains.learning_plan.interface.ensureToday, { learningProfileId });
  const turn = { generalConversationId, clientTurnId: "tired-turn", requestFingerprint: "tired", expectedTurnCount: 0 };
  await t.mutation(internal.domains.coaching.runs_interface.start, { runId: l2TurnActor(learningProfileId, turn).runId, learningProfileId, trigger: { kind: "learner_message", clientTurnId: turn.clientTurnId, generalConversationId }, activity: "replying" });
  const onPlanChange = vi.fn();
  const [inspect, offer, , changePlan] = makeTools({ turn, learnerMessage: "Exhausted", onPlanChange });
  expect(await changePlan.execute({ candidate: "candidate-1", note: "Lighter." })).toHaveProperty("error");
  const { candidates } = await inspect.execute({ view: "plan" }) as { candidates: { handle: string; change: string | null }[] };
  const changeable = candidates.find((c) => c.change === "swap")!;
  expect(await changePlan.execute({ candidate: changeable.handle, family: null, note: "Something lighter." })).toMatchObject({ changed: true, kind: "swap" });
  expect(await changePlan.execute({ candidate: changeable.handle, note: "Again." })).toEqual({ error: "This turn already has an effect" });
  expect(await offer.execute({ kind: "activity", candidate: "practice" })).toHaveProperty("error");
  expect(await t.run((db) => db.db.query("l2Runs").unique())).toMatchObject({ activity: "changing_plan", operations: [{ name: "change_plan" }] });

  await learner.mutation(internal.domains.coaching.interface.appendTurn, { coachSessionId, clientTurnId: turn.clientTurnId, expectedTurnCount: 0, learnerContent: "Exhausted", coachContent: "Swapped.", coachPlanChangeId: onPlanChange.mock.calls[0][0].changeId });
  expect((await learner.query(api.domains.coaching.interface.listTurns, { coachSessionId })).find(({ role }) => role === "assistant"))
    .toMatchObject({ planChange: { note: "Something lighter.", status: "applied", canUndo: true } });
});
