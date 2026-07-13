import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.*s");

async function userFixture() {
  const t = convexTest(schema, modules);
  await t.run(async (ctx) => {
    const now = Date.now();
    await ctx.db.insert("users", {
      tokenIdentifier: "test|interests",
      clerkUserId: "interests",
      targetLanguage: "it",
      proficiency: 5,
      domains: ["news_events", "science"],
      persona: 2,
      learningGoals: [4],
      onboardingStatus: "completed",
      createdAt: now,
      updatedAt: now,
    });
  });
  return t.withIdentity({ tokenIdentifier: "test|interests" });
}

describe("digest interests", () => {
  it("updates precise interests without changing practice domains", async () => {
    const asUser = await userFixture();

    await asUser.mutation(api.users.updateDigestInterests, {
      interests: ["formula_one", "physics", "geopolitics", "formula_one"],
    });

    const profile = await asUser.query(api.users.getCurrentProfile, {});
    expect(profile?.interests).toEqual(["formula_one", "physics", "geopolitics"]);
    expect(profile?.domains).toEqual(["news_events", "science"]);
  });

  it("rejects interest IDs outside the catalogue", async () => {
    const asUser = await userFixture();

    await expect(asUser.mutation(api.users.updateDigestInterests, {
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
    expect(profile?.domains).toEqual(["news_events", "science"]);
    expect(profile?.learningGoals).toEqual([4]);
    expect(profile?.onboardingStatus).toBe("completed");
  });

  it("keeps the legacy missions mirror in sync with learning goals", async () => {
    const asUser = await userFixture();

    await asUser.mutation(api.users.updateProfile, {
      learningGoals: [1, 3],
    });

    const profile = await asUser.query(api.users.getCurrentProfile, {});
    expect(profile?.learningGoals).toEqual([1, 3]);
    expect(profile?.missions).toEqual([1, 3]);
  });
});
