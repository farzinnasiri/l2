import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "../../_generated/api";
import schema from "../../schema";
import { localDateAt } from "../../platform/time/local_calendar";

const modules = import.meta.glob("/convex/**/*.*s");
const DAY_MS = 86_400_000;

async function completedProfile() {
  const t = convexTest(schema, modules);
  const identity = { subject: "daily-mood", tokenIdentifier: "test|daily-mood" };
  const learningProfileId = await t.run(async (ctx) => {
    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      clerkUserId: identity.subject,
      role: "learner",
      createdAt: now,
      updatedAt: now,
    });
    return await ctx.db.insert("learningProfiles", {
      userId,
      language: "it",
      setupStatus: "completed",
      createdAt: now,
      updatedAt: now,
    });
  });
  return { t, learner: t.withIdentity(identity), learningProfileId };
}

describe("daily mood persistence", () => {
  it("keeps one response for the local day and expires it from prompt context", async () => {
    const { t, learner, learningProfileId } = await completedProfile();
    const now = Date.now();
    const localDate = localDateAt(now, "UTC");

    await learner.mutation(api.domains.learner_state.mood_interface.respond, {
      learningProfileId,
      localDate,
      timeZone: "UTC",
      response: "very_good",
    });

    await expect(learner.query(api.domains.learner_state.mood_interface.getForToday, {
      learningProfileId,
      localDate,
      timeZone: "UTC",
    })).resolves.toMatchObject({ response: "very_good", localDate });
    await expect(t.query(internal.domains.learner_state.mood_interface.getCurrentForPrompt, {
      learningProfileId,
      presentationNow: now,
    })).resolves.toEqual({ mood: "very_good", localDate });
    await expect(t.query(internal.domains.learner_state.mood_interface.getCurrentForPrompt, {
      learningProfileId,
      presentationNow: now + DAY_MS,
    })).resolves.toBeNull();

    await learner.mutation(api.domains.learner_state.mood_interface.respond, {
      learningProfileId,
      localDate,
      timeZone: "UTC",
      response: "dismissed",
    });
    await expect(t.query(internal.domains.learner_state.mood_interface.getCurrentForPrompt, {
      learningProfileId,
      presentationNow: now,
    })).resolves.toBeNull();

    const rows = await t.run(async (ctx) => ctx.db.query("dailyMoodCheckIns").collect());
    expect(rows).toHaveLength(1);
  });
});
