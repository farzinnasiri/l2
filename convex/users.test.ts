import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.*s");

async function userFixture() {
  const t = convexTest(schema, modules);
  await t.run(async (ctx) => {
    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      role: "learner",
      tokenIdentifier: "test|interests",
      clerkUserId: "interests",
      createdAt: now,
      updatedAt: now,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId,
      language: "it",
      setupStatus: "completed",
      proficiency: 5,
      domains: ["news_events", "science"],
      persona: 2,
      learningGoals: [4],
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(userId, { activeLearningProfileId: learningProfileId });
  });
  return t.withIdentity({ tokenIdentifier: "test|interests" });
}

describe("digest interests", () => {
  it("updates precise interests without changing practice domains", async () => {
    const asUser = await userFixture();

    const profile = await asUser.query(api.learningProfiles.getActive, {});
    await asUser.mutation(api.learningProfiles.update, {
      learningProfileId: profile!._id,
      interests: ["formula_one", "physics", "geopolitics", "formula_one"],
    });

    const updated = await asUser.query(api.learningProfiles.getActive, {});
    expect(updated?.interests).toEqual(["formula_one", "physics", "geopolitics"]);
    expect(updated?.domains).toEqual(["news_events", "science"]);
  });

  it("rejects interest IDs outside the catalogue", async () => {
    const asUser = await userFixture();

    const profile = await asUser.query(api.learningProfiles.getActive, {});
    await expect(asUser.mutation(api.learningProfiles.update, {
      learningProfileId: profile!._id,
      interests: ["formula_one", "invented_topic"],
    })).rejects.toThrow("Choose interests from the available list");
  });
});

describe("profile section updates", () => {
  it("patches only the requested onboarding-backed fields", async () => {
    const asUser = await userFixture();

    await asUser.mutation(api.users.updateProfile, {
      displayName: "Farzin",
    });

    const profile = await asUser.query(api.users.getCurrentProfile, {});
    expect(profile?.displayName).toBe("Farzin");
    expect(profile).not.toHaveProperty("domains");
    expect(profile).not.toHaveProperty("learningGoals");
    expect(profile).not.toHaveProperty("onboardingStatus");
  });

  it("keeps learning fields out of account updates", async () => {
    const asUser = await userFixture();
    const learningProfile = await asUser.query(api.learningProfiles.getActive, {});
    await asUser.mutation(api.users.updateProfile, { birthYear: 1990 });
    const updated = await asUser.query(api.learningProfiles.getActive, {});
    expect(updated?.learningGoals).toEqual(learningProfile?.learningGoals);
  });
});
