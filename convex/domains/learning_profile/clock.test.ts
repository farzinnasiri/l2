/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { expect, it } from "vitest";
import { api } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import schema from "../../schema";
import { learnerTimeZone, timeZoneFromLegacyClocks } from "./clock";

const modules = import.meta.glob("/convex/**/*.*s");

async function profileWithoutTimeZone() {
  const t = convexTest(schema, modules);
  const asUser = t.withIdentity({ tokenIdentifier: "test|clock", subject: "test|clock", email: "clock@example.com" });
  const created = await asUser.mutation(api.domains.learning_profile.interface.create, { learningLanguage: "it" });
  const learningProfileId = created!.learningProfileId as Id<"learningProfiles">;
  await t.run(async (ctx) => { await ctx.db.patch(learningProfileId, { budgetTimeZone: undefined }); });
  return { t, learningProfileId };
}

it("backfills a missing learner time zone from the Coach Schedule", async () => {
  const { t, learningProfileId } = await profileWithoutTimeZone();
  const zone = await t.run(async (ctx) => {
    const now = Date.now();
    await ctx.db.insert("coachSchedules", { learningProfileId, timeZone: "Asia/Dubai", weeklySlots: [], status: "active",
      policyVersion: 1, revision: 1, notificationsEnabled: false, reminderOffsetMinutes: 30, recentPatternEdits: [],
      recentReschedules: [], createdAt: now, updatedAt: now });
    return await timeZoneFromLegacyClocks(ctx, (await ctx.db.get(learningProfileId))!);
  });
  expect(zone).toBe("Asia/Dubai");
});

it("leaves a learner without any clock on UTC and keeps a zone the learner already has", async () => {
  const { t, learningProfileId } = await profileWithoutTimeZone();
  await t.run(async (ctx) => {
    const profile = (await ctx.db.get(learningProfileId))!;
    expect(await timeZoneFromLegacyClocks(ctx, profile)).toBeUndefined();
    expect(learnerTimeZone(profile)).toBe("UTC");
    await ctx.db.patch(learningProfileId, { budgetTimeZone: "Europe/Rome" });
    const pinned = (await ctx.db.get(learningProfileId))!;
    expect(await timeZoneFromLegacyClocks(ctx, pinned)).toBeUndefined();
    expect(learnerTimeZone(pinned)).toBe("Europe/Rome");
  });
});
