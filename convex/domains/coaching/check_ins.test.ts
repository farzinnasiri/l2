import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import * as aiService from "../../platform/ai/service";
import { createTestAccount } from "../../platform/testing/account.fixture";
import type { ChallengeStanding } from "../learning_plan/standing";
import { checkInDecision, sendFromMinute, type CheckInGate } from "./check_ins";

const standing: ChallengeStanding = {
  title: "Bar & Restaurant Italian", day: 3, days: 7, daysLeft: 5, dailyMinutes: 45,
  finalTestMet: false, startedBeforeToday: true, practisedYesterday: false, practisedToday: false,
};
const gate: CheckInGate = {
  enabled: true, localDate: "2027-03-26", localMinute: 10 * 60 + 15, sendFromMinute: 10 * 60, checkedInToday: false,
  ignoredInARow: 0, talkedToday: false, standing, daysAway: null, daysSinceCheckIn: null, zoneWaiting: null,
};

describe("the check-in gate", () => {
  it.each([
    ["no Challenge", { standing: null }, { skip: "no_challenge" }],
    ["quiet hours before usual time", { sendFromMinute: 18 * 60, localMinute: 17 * 60 + 59 }, { skip: "quiet_hours" }],
    ["quiet hours after eight", { localMinute: 20 * 60 }, { skip: "quiet_hours" }],
    ["active today", { talkedToday: true }, { skip: "active_today" }],
    ["two check-ins ignored", { ignoredInARow: 2 }, { skip: "ignored" }],
    ["final test done", { standing: { ...standing, daysLeft: 1, finalTestMet: true, practisedYesterday: true } }, { skip: "nothing_to_say" }],
    ["zone waiting, no Challenge", { standing: null, zoneWaiting: { line: "Ancora in piedi?" } }, { reason: "zone" }],
    ["zone yields to deadline", { standing: { ...standing, daysLeft: 1 }, zoneWaiting: { line: "Ancora in piedi?" } }, { reason: "deadline_near" }],
    ["zone respects cooldown", { standing: null, zoneWaiting: { line: "Ancora in piedi?" }, daysSinceCheckIn: 1 }, { skip: "no_challenge" }],
  ] as const)("%s", (_name, change, expected) => {
    expect(checkInDecision({ ...gate, ...change } as CheckInGate)).toEqual(expected);
  });

  it("writes around the learner's usual time inside waking hours, defaulting to early evening", () => {
    expect(sendFromMinute([])).toBe(18 * 60);
    expect(sendFromMinute([13 * 60, 9 * 60, 8 * 60])).toBe(10 * 60);
    expect(sendFromMinute([12 * 60 + 30, 13 * 60, 21 * 60])).toBe(13 * 60);
    expect(sendFromMinute([21 * 60, 22 * 60, 23 * 60])).toBe(19 * 60 + 45);
  });
});

describe("the holiday story on a fake clock", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(aiService, "structuredOutput").mockResolvedValue({ message: "Ieri ci è sfuggito. Iniziamo piano oggi?" });
  });
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

  it("checks in once on the right days, inside waking hours across a DST change, and respects a mid-run opt-out", async () => {
    const { t, learner, learningProfileId } = await createTestAccount({ profilePatch: { budgetTimeZone: "Europe/Rome" } });
    const at = (iso: string) => vi.setSystemTime(new Date(iso));
    const sweep = async (iso: string) => {
      at(iso);
      await t.mutation(internal.domains.coaching.check_ins_interface.sweep, {});
      await t.finishAllScheduledFunctions(vi.runAllTimers);
    };
    const checkIns = () => t.run(async (ctx) => (await ctx.db.query("l2Runs").collect())
      .filter((r) => r.trigger.kind === "check_in").map((r) => ({ status: r.status, trigger: r.trigger, move: r.decision?.move })));
    const today = () => learner.query(api.domains.coaching.check_ins_interface.getToday, { learningProfileId });
    const reply = async () => {
      const { coachSessionId } = (await today())!;
      await t.run(async (ctx) => {
        await ctx.db.patch(coachSessionId, { turnCount: 1 });
        await ctx.db.patch((await ctx.db.get(coachSessionId))!.generalConversationId!, { turnCount: 1, updatedAt: Date.now() });
      });
    };

    at("2027-03-24T08:00:00Z");
    await learner.mutation(api.domains.learning_plan.challenges_interface.start, { learningProfileId, challengeKey: "it_bar_restaurant" });
    await learner.mutation(api.domains.learning_plan.interface.ensureToday, { learningProfileId });
    await t.run(async (ctx) => {
      const pending = (await ctx.db.query("masteryMissions").collect()).find((row) => row.status === "pending")!;
      await ctx.db.patch(pending._id, { status: "completed", completedAt: Date.parse("2027-03-24T08:30:00Z"), updatedAt: Date.parse("2027-03-24T08:30:00Z") });
    });
    for (const iso of ["2027-03-24T17:15:00Z", "2027-03-25T17:15:00Z", "2027-03-26T16:30:00Z"]) await sweep(iso);
    expect(await checkIns()).toEqual([]);

    for (const iso of ["2027-03-26T17:15:00Z", "2027-03-26T17:30:00Z"]) await sweep(iso);
    expect(await checkIns()).toEqual([{ status: "done", trigger: { kind: "check_in", localDate: "2027-03-26", reason: "missed_day" }, move: "check_in" }]);
    expect(await today()).toMatchObject({ text: "Ieri ci è sfuggito. Iniziamo piano oggi?", reason: "missed_day" });
    await reply();
    expect(await today()).toBeNull();

    await sweep("2027-03-27T17:30:00Z");
    await sweep("2027-03-28T15:30:00Z");
    expect((await checkIns()).map(({ trigger }) => trigger.kind === "check_in" && trigger.localDate)).toEqual(["2027-03-26", "2027-03-27"]);
    await sweep("2027-03-28T16:30:00Z");
    expect((await checkIns()).map(({ trigger }) => trigger.kind === "check_in" && trigger.localDate)).toEqual(["2027-03-26", "2027-03-27", "2027-03-28"]);
    await reply();
    await sweep("2027-03-29T16:30:00Z");
    expect((await checkIns()).at(-1)).toMatchObject({ trigger: { localDate: "2027-03-29", reason: "deadline_near" }, move: "check_in" });

    at("2027-03-30T16:30:00Z");
    expect(await t.mutation(internal.domains.coaching.check_ins_interface.consider, { learningProfileId })).toBeTruthy();
    await learner.mutation(api.domains.learning_profile.interface.update, { learningProfileId, l2CheckIns: false });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect((await checkIns()).at(-1)).toMatchObject({ status: "done", move: "skipped" });
    expect(await today()).toBeNull();
    await sweep("2027-03-30T17:15:00Z");
    expect(await checkIns()).toHaveLength(5);
  });

  it("spaces away check-ins, pauses after two go unanswered until the learner opens L2 again, and falls back to plain text on model error", async () => {
    const { t, learner } = await createTestAccount();
    vi.mocked(aiService.structuredOutput).mockRejectedValue(new Error("provider down"));
    vi.setSystemTime(new Date("2027-06-01T09:00:00Z"));
    const open = () => learner.mutation(api.domains.notifications.interface.registerDevice, { token: "ExponentPushToken[away]", platform: "ios" });
    await open();
    for (let day = 2; day <= 24; day += 1) {
      vi.setSystemTime(new Date(`2027-06-${String(day).padStart(2, "0")}T18:30:00Z`));
      if (day === 17) await open();
      await t.mutation(internal.domains.coaching.check_ins_interface.sweep, {});
      await t.finishAllScheduledFunctions(vi.runAllTimers);
    }
    const runs = await t.run((ctx) => ctx.db.query("l2Runs").collect());
    expect(runs.map((run) => run.trigger.kind === "check_in" && run.trigger.localDate)).toEqual(["2027-06-04", "2027-06-08", "2027-06-20", "2027-06-24"]);
    expect(runs[0]?.decision?.text?.length).toBeGreaterThan(0);
  });
});
