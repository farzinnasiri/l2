/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { defaultCoachSchedule } from "../src/domains/coach-access/policy";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.*s");

function asLearner(tokenIdentifier = "test|learning-profile") {
  const t = convexTest(schema, modules);
  return {
    t,
    asUser: t.withIdentity({
      tokenIdentifier,
      subject: tokenIdentifier,
      email: "learner@example.com",
    }),
  };
}

async function completedProfile() {
  const fixture = asLearner();
  const created = await fixture.asUser.mutation(api.learningProfiles.create, {
    learningLanguage: "it",
  });
  await fixture.asUser.mutation(api.learningProfiles.completeSetup, {
    learningProfileId: created!.learningProfileId,
    proficiencyLevel: 5,
    interestAreas: ["news_events", "science"],
    interests: [],
    coachStyle: 2,
    learningGoals: [4],
    trainingRhythm: "flow",
    exposureChannels: ["l2_only"],
    coachSchedule: defaultCoachSchedule("flow", false),
  });
  return { ...fixture, learningProfileId: created!.learningProfileId };
}

describe("learning profile", () => {
  it("moves a new language profile through its setup lifecycle", async () => {
    const { asUser } = asLearner("test|setup");
    const created = await asUser.mutation(api.learningProfiles.create, { learningLanguage: "it" });
    expect(created).toMatchObject({
      setupStatus: "pending_setup",
      commitmentCompleted: false,
    });

    await asUser.mutation(api.learningProfiles.completeSetup, {
      learningProfileId: created!.learningProfileId,
      proficiencyLevel: 2,
      interestAreas: [],
      interests: [],
      coachStyle: 1,
      learningGoals: [1],
      trainingRhythm: "flow",
      exposureChannels: ["l2_only"],
      coachSchedule: defaultCoachSchedule("flow", false),
    });

    await expect(asUser.query(api.learningProfiles.get, {
      learningProfileId: created!.learningProfileId,
    })).resolves.toMatchObject({
      setupStatus: "completed",
      commitmentCompleted: true,
    });
  });

  it("keeps learner-account and language-profile updates separate", async () => {
    const { asUser, learningProfileId } = await completedProfile();

    await asUser.mutation(api.users.updateProfile, { displayName: "Farzin" });
    await asUser.mutation(api.learningProfiles.update, {
      learningProfileId,
      interests: ["formula_one", "physics", "formula_one"],
    });

    const [learner, profile] = await Promise.all([
      asUser.query(api.users.getCurrentProfile, {}),
      asUser.query(api.learningProfiles.getActive, {}),
    ]);
    expect(learner).toMatchObject({ displayName: "Farzin" });
    expect(learner).not.toHaveProperty("domains");
    expect(profile).toMatchObject({
      interestAreas: ["news_events", "science"],
      interests: ["formula_one", "physics"],
    });
  });

  it("rejects interests outside the accepted catalogue", async () => {
    const { asUser, learningProfileId } = await completedProfile();
    await expect(asUser.mutation(api.learningProfiles.update, {
      learningProfileId,
      interests: ["formula_one", "invented_topic"],
    })).rejects.toThrow("Choose interests from the available list");
  });
});
