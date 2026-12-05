/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { expect, it, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { ActionCtx } from "./_generated/server";
import schema from "./schema";
import { structuredOutput, textOutput } from "./platform/ai/service";
import { buildHarnessTools, l2TurnActor, recoverHarnessTurn } from "./domains/coaching/harness_tools";

vi.mock("./platform/ai/service", () => ({
  structuredOutput: vi.fn(),
  textOutput: vi.fn(),
  generateSpeechFile: vi.fn(),
}));

const modules = import.meta.glob("/convex/**/*.*s");

const scenario = {
  title: "Coffee at the bar",
  setting: "A bar in Rome at eight",
  participantRole: "Customer",
  worldContext: "The bar is busy.",
  participantContext: "You want a coffee before work.",
  relationshipContext: "You are strangers.",
  stakes: "You are late for work.",
  objective: "Order a coffee",
  pressure: "realistic" as const,
  castMode: "one" as const,
  characters: [{
    id: "barista", name: "Marta", role: "Barista", personality: "Quick", privateContext: "Busy morning",
    motivation: "Serve the queue", relationshipToParticipant: "Customer", conversationalHabits: "Short replies",
    bigFive: { openness: 3, conscientiousness: 4, extraversion: 4, agreeableness: 3, neuroticism: 2 },
    speakingStyle: "Brief",
  }],
  scenes: [0, 1].map((index) => ({
    index, title: `Scene ${index}`, objective: "Continue", setup: "At the counter",
    setupTranslation: "At the counter", successCriteria: ["Respond"],
  })),
  keyPhrases: ["Buongiorno", "Un caffè, per favore", "Grazie"],
  opener: { speakerName: "Marta", content: "Buongiorno, dica!", translation: "Morning, go ahead!" },
  maxTurns: 8,
  turnTimeLimitSeconds: 45,
  briefGoals: ["Greet the barista", "Order a coffee", "Pay"],
};

it("runs the learner's core path with no UI", async () => {
  const t = convexTest(schema, modules);
  const learner = t.withIdentity({ subject: "headless", tokenIdentifier: "test|headless", email: "headless@example.com" });

  await learner.mutation(api.domains.identity.interface.ensureCurrentUser, {});
  const created = await learner.mutation(api.domains.learning_profile.interface.create, { learningLanguage: "it" });
  const learningProfileId = created!.learningProfileId as Id<"learningProfiles">;
  await learner.mutation(api.domains.learning_profile.interface.completeSetup, {
    learningProfileId, proficiencyLevel: 2, interestAreas: ["food_drink"], interests: [], coachStyle: 2,
    desiredLanguageSelf: { contexts: ["independence"], qualities: ["curious"] },
    trainingRhythm: "flow", exposureChannels: ["l2_only"], budgetTimeZone: "Europe/Rome",
  });

  await learner.mutation(api.domains.learning_plan.interface.ensureToday, { learningProfileId });
  const home = await learner.query(api.domains.coaching.chat_home_interface.get, { learningProfileId });
  expect(home.learningPlan.plan?.activities.length).toBeGreaterThan(0);

  const chat = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
  const coachSessionId = chat.id as Id<"coachSessions">;
  const generalConversationId = (await t.run(async (ctx) => (await ctx.db.get(coachSessionId))!.generalConversationId))!;
  const turnCount = (await t.run(async (ctx) => (await ctx.db.get(generalConversationId))!.turnCount));
  const turn = { generalConversationId, clientTurnId: "headless-turn", requestFingerprint: "headless", expectedTurnCount: turnCount };
  const l2Ctx = { runQuery: t.query, runMutation: t.mutation } as unknown as Pick<ActionCtx, "runQuery" | "runMutation">;
  const [, offer] = buildHarnessTools({
    ctx: l2Ctx, learningProfile: { _id: learningProfileId, language: "it" }, activeFocus: null, focusChunks: [],
    history: [], learnerMessage: "Can I practise ordering a coffee?", turn, recovered: null, onOffer: () => {},
    generatePack: async () => { throw new Error("No pack in this path"); },
    draftChallenge: async () => { throw new Error("No custom Challenge in this path"); },
  });
  expect(await offer.execute({ kind: "roleplay", channel: "in_person", situation: "Order a coffee at a busy bar" }))
    .toMatchObject({ offered: "session_launch" });
  const staged = await recoverHarnessTurn(l2Ctx, l2TurnActor(learningProfileId, turn), turn);
  if (staged?.kind !== "offer") throw new Error("L2 did not stage its offer");
  await learner.mutation(internal.domains.coaching.interface.appendTurn, {
    coachSessionId, clientTurnId: turn.clientTurnId, expectedTurnCount: turnCount,
    learnerContent: "Can I practise ordering a coffee?", coachContent: "Let's try it at the bar.", coachUi: staged.card,
  });

  const [card] = await learner.query(api.domains.coaching.interface.getConversationCards, { learningProfileId, generalConversationId });
  const accepted = await learner.mutation(api.domains.coaching.interface.applyCardAction, {
    learningProfileId, messageId: card.messageId, expectedCardRevision: card.card.cardRevision, action: "primary",
    submissionId: "headless-accept",
  });
  if (accepted.status !== "applied") throw new Error(`Offer was ${accepted.status}`);
  const receipt = JSON.parse(accepted.resultJson) as {
    launch: { kind: "roleplay"; channel: "in_person"; situation: string }; clientRequestId: string; coachSessionId: Id<"coachSessions">;
  };

  vi.mocked(structuredOutput).mockResolvedValueOnce(scenario);
  vi.mocked(textOutput).mockResolvedValueOnce("You are Marta, a quick barista.");
  const prepared = await learner.action(api.domains.roleplay.actions_interface.generateScenario, {
    coachSessionId: receipt.coachSessionId, situation: receipt.launch.situation, channel: receipt.launch.channel,
    pressure: "realistic", difficulty: "adaptive", castMode: "one", clientRequestId: receipt.clientRequestId,
  });
  expect(prepared?.status).toBe("ready");
  const started = await learner.mutation(api.domains.roleplay.interface.start, { roleplaySessionId: prepared!._id });
  expect(started?.status).toBe("active");

  const [challenge] = await learner.query(api.domains.learning_plan.challenges_interface.listChallenges, { learningProfileId });
  const lockIn = await learner.mutation(api.domains.learning_plan.challenges_interface.start, {
    learningProfileId, challengeKey: challenge.challengeKey,
  });
  expect(lockIn.endsOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(await learner.query(api.domains.learning_plan.challenges_interface.getLockIn, { learningProfileId }))
    .toMatchObject({ challengeKey: challenge.challengeKey, status: "active" });
});
