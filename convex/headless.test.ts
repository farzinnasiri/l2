/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { afterEach, expect, it, vi } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";
import * as aiService from "./platform/ai/service";
import * as recall from "./domains/coaching/recall/retrieval";

afterEach(() => { vi.restoreAllMocks(); });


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
  const home = await learner.query(api.domains.learning_plan.today_interface.get, { learningProfileId });
  expect(home.learningPlan.plan?.activities.length).toBeGreaterThan(0);

  const chat = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
  const coachSessionId = chat.id as Id<"coachSessions">;
  const generalConversationId = chat.generalConversationId as Id<"chatSessions">;
  vi.spyOn(recall, "retrieveConversationRecall").mockResolvedValue({
    excerpts: [],
    diagnostics: { status: "skipped", retrieval: "none", lexicalCandidates: 0, vectorCandidates: 0, excerptCount: 0, characters: 0, embeddingFailed: false },
  });
  vi.spyOn(aiService, "conversationToolOutput").mockImplementation(async (_schema, _prompt, tools) => {
    const offer = tools.find((tool) => tool.name === "offer");
    if (!offer) throw new Error("L2 has no offer tool in this turn");
    expect(await learner.query(api.domains.coaching.runs_interface.getCurrentWork, { learningProfileId }))
      .toMatchObject({ activity: "replying", clientTurnId: "headless-turn" });
    expect(await offer.execute({ request: { kind: "roleplay", channel: "in_person", situation: "Order a coffee at a busy bar" } }))
      .toMatchObject({ offered: "session_launch" });
    return { move: { kind: "react", note: "Offer the bar roleplay" }, bubbles: ["Let's try it at the bar."], expression: null, reaction: "🔥", suggestions: null };
  });
  await learner.action(api.domains.coaching.actions_interface.sendTurn, {
    coachSessionId, clientTurnId: "headless-turn", expectedTurnCount: 0, content: "Can I practise ordering a coffee?",
  });

  expect(await learner.query(api.domains.coaching.runs_interface.getCurrentWork, { learningProfileId })).toBeNull();
  expect(await t.run((ctx) => ctx.db.query("l2Runs").collect())).toMatchObject([{
    status: "done", trigger: { kind: "learner_message", clientTurnId: "headless-turn" }, decision: { card: "session_launch", reaction: "🔥" },
  }]);
  expect(await t.run((ctx) => ctx.db.query("chatMessages").filter((q) => q.eq(q.field("role"), "user")).unique()))
    .toMatchObject({ content: "Can I practise ordering a coffee?", reaction: "🔥" });

  const [card] = await learner.query(api.domains.coaching.interface.getConversationCards, { learningProfileId, generalConversationId });
  const accepted = await learner.mutation(api.domains.coaching.interface.applyCardAction, {
    learningProfileId, messageId: card.messageId, expectedCardRevision: card.card.cardRevision, action: "primary",
    submissionId: "headless-accept",
  });
  if (accepted.status !== "applied") throw new Error(`Offer was ${accepted.status}`);
  const receipt = JSON.parse(accepted.resultJson) as {
    launch: { kind: "roleplay"; channel: "in_person"; situation: string }; clientRequestId: string; coachSessionId: Id<"coachSessions">;
  };

  vi.spyOn(aiService, "structuredOutput").mockResolvedValueOnce(scenario);
  vi.spyOn(aiService, "textOutput").mockResolvedValueOnce("You are Marta, a quick barista.");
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
  expect(lockIn.endsOn).toBe(challenge.endsOnIfStartedToday);
  const today = await learner.query(api.domains.learning_plan.today_interface.get, { learningProfileId });
  expect(today.lockIn).toMatchObject({ challengeKey: challenge.challengeKey, status: "active", endsOn: lockIn.endsOn });
  expect(today.learningPlan.plan?.activities.filter((activity) => activity.lockIn).length).toBeGreaterThan(0);
});
