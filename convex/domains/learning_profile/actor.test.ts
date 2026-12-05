/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { expect, it } from "vitest";
import { api, internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import schema from "../../schema";

const modules = import.meta.glob("/convex/**/*.*s");

async function completedProfile(t: ReturnType<typeof convexTest>, name: string) {
  const learner = t.withIdentity({ tokenIdentifier: `test|${name}`, subject: name, email: `${name}@example.com` });
  const created = await learner.mutation(api.domains.learning_profile.interface.create, { learningLanguage: "it" });
  const learningProfileId = created!.learningProfileId as Id<"learningProfiles">;
  await t.run(async (ctx) => { await ctx.db.patch(learningProfileId, { setupStatus: "completed" }); });
  return { learner, learningProfileId };
}

it("gives L2 and the learner the same Challenge list, and keeps each to its own profile", async () => {
  const t = convexTest(schema, modules);
  const own = await completedProfile(t, "actor-own");
  const other = await completedProfile(t, "actor-other");
  const actor = { kind: "l2" as const, learningProfileId: own.learningProfileId, runId: "turn:test" };

  const asLearner = await own.learner.query(api.domains.learning_plan.challenges_interface.listChallenges, {
    learningProfileId: own.learningProfileId,
  });
  const asL2 = await t.query(internal.domains.learning_plan.challenges_interface.l2ListChallenges, { actor });
  expect(asL2).toEqual(asLearner);

  await expect(other.learner.query(api.domains.learning_plan.challenges_interface.listChallenges, {
    learningProfileId: own.learningProfileId,
  })).rejects.toThrow("Learning profile not found");
  const challengeKey = asL2[0]?.challengeKey ?? "it_bar_restaurant";
  expect(await t.query(internal.domains.learning_plan.challenges_interface.l2GetChallenge, { actor, challengeKey }))
    .toMatchObject({ challengeKey });
  await expect(t.query(internal.domains.coaching.interface.l2ListOpenActivities, { actor })).resolves.toEqual([]);
  await t.run(async (ctx) => { await ctx.db.patch(own.learningProfileId, { setupStatus: "pending_setup" }); });
  await expect(t.query(internal.domains.learning_plan.challenges_interface.l2ListChallenges, { actor }))
    .rejects.toThrow("Complete this language setup first");
});
