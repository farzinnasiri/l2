/// <reference types="vite/client" />

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import * as aiService from "../../platform/ai/service";
import { learningPlanAccount } from "../learning_plan/plan_account.fixture";
import type { ChallengeStanding } from "../learning_plan/standing";
import { checkInDecision, type CheckInGate } from "./check_ins";

const standing: ChallengeStanding = {
  title: "Bar & Restaurant Italian", day: 3, days: 7, daysLeft: 5, dailyMinutes: 45,
  finalTestMet: false, startedBeforeToday: true, practisedYesterday: false, practisedToday: false,
};
const gate: CheckInGate = {
  enabled: true, localDate: "2027-03-26", localMinute: 10 * 60 + 15, checkedInToday: false,
  ignoredInARow: 0, talkedToday: false, standing,
};

describe("the check-in gate", () => {
  it.each([
    ["turned off", { enabled: false }, { skip: "turned_off" }],
    ["no Challenge", { standing: null }, { skip: "no_challenge" }],
    ["already checked in", { checkedInToday: true }, { skip: "already_checked_in" }],
    ["before ten", { localMinute: 9 * 60 + 59 }, { skip: "quiet_hours" }],
    ["from eight in the evening", { localMinute: 20 * 60 }, { skip: "quiet_hours" }],
    ["talked today", { talkedToday: true }, { skip: "active_today" }],
    ["practised today", { standing: { ...standing, practisedToday: true } }, { skip: "active_today" }],
    ["two check-ins ignored", { ignoredInARow: 2 }, { skip: "ignored" }],
    ["missed yesterday", {}, { reason: "missed_day" }],
    ["practised yesterday", { standing: { ...standing, practisedYesterday: true } }, { skip: "nothing_to_say" }],
    ["first day", { standing: { ...standing, startedBeforeToday: false } }, { skip: "nothing_to_say" }],
    ["two days left", { standing: { ...standing, daysLeft: 2, practisedYesterday: true } }, { reason: "deadline_near" }],
    ["final test done", { standing: { ...standing, daysLeft: 1, finalTestMet: true, practisedYesterday: true } }, { skip: "nothing_to_say" }],
  ] as const)("%s", (_name, change, expected) => {
    expect(checkInDecision({ ...gate, ...change } as CheckInGate)).toEqual(expected);
  });
});

describe("the holiday story on a fake clock", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(aiService, "structuredOutput").mockResolvedValue({ message: "Ieri ci è sfuggito. Iniziamo piano oggi?" });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("checks in once on the right days, inside waking hours across a DST change, and respects a mid-run opt-out", async () => {
    const { t, learner, learningProfileId } = await learningPlanAccount();
    await t.run((ctx) => ctx.db.patch(learningProfileId, { budgetTimeZone: "Europe/Rome" }));
    const at = (iso: string) => vi.setSystemTime(new Date(iso));
    const sweep = async () => {
      await t.mutation(internal.domains.coaching.check_ins_interface.sweep, {});
      await t.finishAllScheduledFunctions(vi.runAllTimers);
    };
    const checkIns = () => t.run(async (ctx) => (await ctx.db.query("l2Runs").collect())
      .filter((run) => run.trigger.kind === "check_in")
      .map((run) => ({ status: run.status, trigger: run.trigger, move: run.decision?.move })));
    const today = () => learner.query(api.domains.coaching.check_ins_interface.getToday, { learningProfileId });
    const reply = async () => {
      const shown = await today();
      await t.run((ctx) => ctx.db.patch(shown!.coachSessionId, { turnCount: 1 }));
    };
    const practise = (iso: string) => t.run(async (ctx) => {
      const activity = (await ctx.db.query("masteryMissions").collect()).find((row) => row.status === "pending");
      await ctx.db.patch(activity!._id, { status: "completed", completedAt: Date.parse(iso), updatedAt: Date.parse(iso) });
    });

    at("2027-03-24T08:00:00Z");
    await learner.mutation(api.domains.learning_plan.challenges_interface.start, { learningProfileId, challengeKey: "it_bar_restaurant" });
    await learner.mutation(api.domains.learning_plan.interface.ensureToday, { learningProfileId });
    await practise("2027-03-24T08:30:00Z");
    at("2027-03-24T09:15:00Z");
    await sweep();
    at("2027-03-25T09:15:00Z");
    await sweep();
    expect(await checkIns()).toEqual([]);

    at("2027-03-26T08:30:00Z");
    await sweep();
    expect(await checkIns()).toEqual([]);
    at("2027-03-26T09:15:00Z");
    await sweep();
    at("2027-03-26T09:30:00Z");
    await sweep();
    expect(await checkIns()).toEqual([{ status: "done", trigger: { kind: "check_in", localDate: "2027-03-26", reason: "missed_day" }, move: "check_in" }]);
    expect(await today()).toMatchObject({ text: "Ieri ci è sfuggito. Iniziamo piano oggi?", reason: "missed_day" });
    const turns = await learner.query(api.domains.coaching.interface.listTurns, { coachSessionId: (await today())!.coachSessionId });
    expect(turns).toMatchObject([{ role: "assistant", sequence: 0, content: "Ieri ci è sfuggito. Iniziamo piano oggi?" }]);
    await reply();
    expect(await today()).toBeNull();

    at("2027-03-27T09:15:00Z");
    await sweep();
    at("2027-03-28T07:30:00Z");
    await sweep();
    expect((await checkIns()).map(({ trigger }) => trigger.kind === "check_in" && trigger.localDate)).toEqual(["2027-03-26", "2027-03-27"]);
    at("2027-03-28T08:15:00Z");
    await sweep();
    expect((await checkIns()).map(({ trigger }) => trigger.kind === "check_in" && trigger.localDate)).toEqual(["2027-03-26", "2027-03-27", "2027-03-28"]);
    await reply();

    at("2027-03-29T09:15:00Z");
    await sweep();
    expect((await checkIns()).at(-1)).toMatchObject({ trigger: { localDate: "2027-03-29", reason: "deadline_near" }, move: "check_in" });

    at("2027-03-30T09:15:00Z");
    const runId = await t.mutation(internal.domains.coaching.check_ins_interface.consider, { learningProfileId });
    expect(runId).toBeTruthy();
    await learner.mutation(api.domains.learning_profile.interface.update, { learningProfileId, l2CheckIns: false });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect((await checkIns()).at(-1)).toMatchObject({ status: "done", move: "skipped" });
    expect(await today()).toBeNull();
    at("2027-03-30T10:15:00Z");
    await sweep();
    expect(await checkIns()).toHaveLength(5);
  });

  it("pauses after two check-ins go unanswered, and writes a plain message when the model fails", async () => {
    const { t, learner, learningProfileId } = await learningPlanAccount();
    vi.mocked(aiService.structuredOutput).mockRejectedValue(new Error("provider down"));
    at("2027-05-03T08:00:00Z");
    await learner.mutation(api.domains.learning_plan.challenges_interface.start, { learningProfileId, challengeKey: "it_bar_restaurant" });
    for (const day of ["04", "05", "06"]) {
      at(`2027-05-${day}T11:00:00Z`);
      await t.mutation(internal.domains.coaching.check_ins_interface.sweep, {});
      await t.finishAllScheduledFunctions(vi.runAllTimers);
    }
    const runs = await t.run((ctx) => ctx.db.query("l2Runs").collect());
    expect(runs.map((run) => run.trigger.kind === "check_in" && run.trigger.localDate)).toEqual(["2027-05-04", "2027-05-05"]);
    expect(runs[0].decision?.text).toContain("Bar & Restaurant Italian");

    function at(iso: string) { vi.setSystemTime(new Date(iso)); }
  });
});
