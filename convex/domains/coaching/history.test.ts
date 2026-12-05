import { convexTest } from "convex-test";
import { expect, it } from "vitest";
import { api } from "../../_generated/api";
import schema from "../../schema";
import { installDeterministicTestClock } from "../../platform/testing/test_clock.fixture";

const modules = import.meta.glob("/convex/**/*.*s");

installDeterministicTestClock();

it("shows a plain conversation in Session history by the learner's first message", async () => {
  const t = convexTest(schema, modules);
  const { learningProfileId, coachSessionId } = await t.run(async (ctx) => {
    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      role: "learner", tokenIdentifier: "test|history", clerkUserId: "history", createdAt: now, updatedAt: now,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId, language: "it", setupStatus: "completed", proficiency: 3, domains: [], interests: [], persona: 1,
      desiredLanguageSelf: { contexts: ["culture"], qualities: ["curious"] }, createdAt: now, updatedAt: now,
    });
    const sessionId = await ctx.db.insert("chatSessions", { learningProfileId, turnCount: 1, createdAt: now, updatedAt: now });
    await ctx.db.insert("chatMessages", { sessionId, role: "assistant", content: "Ciao! Che fai stasera?", sequence: 0, createdAt: now });
    await ctx.db.insert("chatMessages", { sessionId, role: "user", content: "Come  chiedo a qualcuno di ballare con me?", sequence: 1, createdAt: now });
    const coachSessionId = await ctx.db.insert("coachSessions", {
      learningProfileId, mode: "general", origin: "chat", historyVisible: true, generalConversationId: sessionId,
      turnCount: 1, createdAt: now, updatedAt: now,
    });
    return { learningProfileId, coachSessionId };
  });

  const history = await t.withIdentity({ tokenIdentifier: "test|history" }).query(api.domains.coaching.interface.listHistory, {
    learningProfileId, paginationOpts: { numItems: 10, cursor: null },
  });
  const entry = history.page.find((item) => item?.coachSession.id === coachSessionId);
  expect(entry?.learnerOpening).toBe("Come chiedo a qualcuno di ballare con me?");
});
