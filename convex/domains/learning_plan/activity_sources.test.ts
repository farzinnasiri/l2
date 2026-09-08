/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "../../_generated/api";
import schema from "../../schema";

const modules = import.meta.glob("/convex/**/*.*s");

async function learnerAccount() {
  const t = convexTest(schema, modules);
  const identity = {
    subject: "activity-source-test",
    tokenIdentifier: "test|activity-source",
  };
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
      proficiency: 2,
      desiredLanguageSelf: { contexts: ["independence"], qualities: ["curious"] },
      trainingRhythm: "flow",
      exposureChannels: ["media"],
      createdAt: now,
      updatedAt: now,
    });
  });
  return { t, learner: t.withIdentity(identity), learningProfileId };
}

describe("Activity Evidence sources", () => {
  it("records voluntary Term capture and removes deleted exposure credit", async () => {
    const { t, learner, learningProfileId } = await learnerAccount();
    await learner.mutation(api.domains.vocabulary.interface.create, {
      learningProfileId,
      term: "magari",
      meanings: [{ translation: "perhaps", examples: [] }],
      status: 0,
    });
    await learner.mutation(api.domains.vocabulary.interface.addOrAppendMeaning, {
      learningProfileId,
      term: "figurati",
      meaning: { translation: "don’t mention it", examples: [] },
    });
    const localDate = new Date().toISOString().slice(0, 10);
    const entryId = await learner.mutation(
      api.domains.learning_plan.exposure_interface.log,
      {
        learningProfileId,
        localDate,
        timeZone: "UTC",
        durationMinutes: 20,
        comprehensionLevel: 2,
        source: "podcast",
        topics: ["Everyday life"],
      },
    );

    const beforeRemoval = await t.run(async (ctx) =>
      ctx.db.query("activityEvidence").collect()
    );
    expect(beforeRemoval).toHaveLength(3);
    expect(beforeRemoval.map((item) => item.sourceKind).sort()).toEqual([
      "exposure_entry",
      "term",
      "term",
    ]);

    await learner.mutation(api.domains.learning_plan.exposure_interface.remove, {
      learningProfileId,
      entryId,
    });

    const afterRemoval = await t.run(async (ctx) => ({
      evidence: await ctx.db.query("activityEvidence").collect(),
      exposure: await ctx.db.get(entryId),
    }));
    expect(afterRemoval.exposure).toBeNull();
    expect(afterRemoval.evidence).toHaveLength(2);
    expect(afterRemoval.evidence.every((item) => item.sourceKind === "term")).toBe(true);
  });
});
