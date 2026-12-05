/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { afterEach, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import schema from "../../schema";
import { advanceLearnerDay, learnerDay, learnerTimeZone } from "./clock";

const modules = import.meta.glob("/convex/**/*.*s");

afterEach(() => { vi.useRealTimers(); });

async function romeProfile() {
  const t = convexTest(schema, modules);
  const asUser = t.withIdentity({ tokenIdentifier: "test|clock", subject: "test|clock", email: "clock@example.com" });
  const created = await asUser.mutation(api.domains.learning_profile.interface.create, { learningLanguage: "it" });
  const learningProfileId = created!.learningProfileId as Id<"learningProfiles">;
  await t.run(async (ctx) => { await ctx.db.patch(learningProfileId, { budgetTimeZone: "Europe/Rome", learnerDay: undefined }); });
  return { t, asUser, learningProfileId };
}

it("reads the learner's time zone and falls back to UTC when the profile has none", () => {
  expect(learnerTimeZone({ budgetTimeZone: "Europe/Rome" })).toBe("Europe/Rome");
  expect(learnerTimeZone({ budgetTimeZone: undefined })).toBe("UTC");
});

it("starts the learner's day at local midnight, not UTC midnight", async () => {
  const { t, learningProfileId } = await romeProfile();
  const lateUtcSaturday = Date.UTC(2026, 11, 5, 23, 30);
  const day = await t.run(async (ctx) => advanceLearnerDay(ctx, (await ctx.db.get(learningProfileId))!, lateUtcSaturday));
  expect(day).toEqual({ localDate: "2026-12-06", timeZone: "Europe/Rome", endsAt: Date.UTC(2026, 11, 6, 23, 0) });
  const stored = await t.run(async (ctx) => (await ctx.db.get(learningProfileId))!);
  expect(learnerDay(stored, lateUtcSaturday + 60_000)).toEqual(day);
  // Before the cron catches up, an ended day already reads as the next one.
  expect(learnerDay(stored, Date.UTC(2026, 11, 6, 23, 1)).localDate).toBe("2026-12-07");
});

it("advances ended days in the background so queries roll over at midnight", async () => {
  const { t, learningProfileId } = await romeProfile();
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 11, 5, 12));
  await t.run(async (ctx) => { await advanceLearnerDay(ctx, (await ctx.db.get(learningProfileId))!); });
  vi.setSystemTime(Date.UTC(2026, 11, 5, 22, 59));
  expect(await t.mutation(internal.domains.learning_profile.clock_interface.advanceEndedDays, {})).toBe(0);
  vi.setSystemTime(Date.UTC(2026, 11, 5, 23, 1));
  expect(await t.mutation(internal.domains.learning_profile.clock_interface.advanceEndedDays, {})).toBe(1);
  const profile = await t.run(async (ctx) => (await ctx.db.get(learningProfileId))!);
  expect(profile.learnerDay?.localDate).toBe("2026-12-06");
});

it("uses the learner day and ignores the device date installed apps still send", async () => {
  const { t, asUser, learningProfileId } = await romeProfile();
  await t.run(async (ctx) => { await ctx.db.patch(learningProfileId, { setupStatus: "completed" }); });
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 11, 5, 23, 30));
  const deviceClock = { localDate: "2026-12-05", timeZone: "America/New_York" };
  const saved = await asUser.mutation(api.domains.learner_state.mood_interface.respond, {
    learningProfileId, ...deviceClock, response: "dismissed",
  });
  expect(saved.localDate).toBe("2026-12-06");
  const today = await asUser.query(api.domains.learner_state.mood_interface.getForToday, { learningProfileId, ...deviceClock });
  expect(today?.localDate).toBe("2026-12-06");
});
