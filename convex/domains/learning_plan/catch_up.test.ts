/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import schema from "../../schema";
import { api, internal } from "../../_generated/api";
import {
  activeCatchUpForConversation,
  catchUpForConversation,
  catchUpPromptContext,
} from "./catch_up";
import { catchUpReminderEligible } from "./catch_up_reminders_interface";
import { sendCatchUpEmail } from "../../platform/notifications/email";
import type { Id } from "../../_generated/dataModel";

vi.mock("../../platform/notifications/email", () => ({
  sendCatchUpEmail: vi.fn(async () => "email-test-id"),
}));

const modules = import.meta.glob("/convex/**/*.*s");
const journeyApi = api.domains.learning_plan.catch_up_interface;
const NOW = Date.UTC(2026, 9, 3, 7);

async function fixture(withActivity = true) {
  const t = convexTest(schema, modules);
  const learningProfileId = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: "test|catch-up",
      clerkUserId: "catch-up",
      role: "learner",
      email: "test+clerk_test@example.com",
      createdAt: NOW,
      updatedAt: NOW,
    });
    return await ctx.db.insert("learningProfiles", {
      userId,
      language: "it",
      setupStatus: "completed",
      proficiency: 2,
      persona: 1,
      desiredLanguageSelf: { contexts: ["friendships"], qualities: ["warm"] },
      createdAt: NOW,
      updatedAt: NOW,
    });
  });
  const learner = t.withIdentity({
    tokenIdentifier: "test|catch-up",
    subject: "catch-up",
  });
  if (withActivity) {
    await learner.mutation(api.domains.learning_plan.interface.ensureToday, {
      learningProfileId, localDate: "2026-10-03", timeZone: "Europe/Rome",
    });
    await t.run(async ctx => {
      const activity = await ctx.db.query("masteryMissions").withIndex("by_learningProfileId_and_status", q => q.eq("learningProfileId", learningProfileId).eq("status", "pending")).first();
      if (!activity) throw new Error("Expected an available Learning Activity");
      await ctx.db.patch(activity._id, { status: "completed", completedAt: NOW });
    });
  }
  return { t, learner, learningProfileId };
}

async function enroll(
  f: Awaited<ReturnType<typeof fixture>>,
  targetDays: 30 | 60 | 90 = 30,
) {
  return await f.learner.mutation(journeyApi.enroll, {
    learningProfileId: f.learningProfileId,
    targetDays,
    timeZone: "Europe/Rome",
  });
}
async function turn(
  f: Awaited<ReturnType<typeof fixture>>,
  coachSessionId: Id<"coachSessions">,
  clientTurnId: string,
  expectedTurnCount: number,
  meaningful = true,
  independent = true,
  complete = true,
  requestRecap = false,
) {
  const catchUp = await f.learner.query(journeyApi.forConversation, {
    coachSessionId,
  });
  return await f.learner.mutation(
    internal.domains.coaching.interface.appendTurn,
    {
      coachSessionId,
      catchUpSessionId: catchUp!._id,
      clientTurnId,
      expectedTurnCount,
      learnerContent: meaningful
        ? "Oggi vado al lavoro e poi vedo un amico."
        : "Ciao!",
      coachContent: "E poi?",
      catchUpProgress: {
        meaningful,
        independent,
        requestRecap,
        complete,
        observation: complete ? "Hai raccontato i tuoi programmi." : "",
      },
    },
  );
}
async function complete(
  f: Awaited<ReturnType<typeof fixture>>,
  coachSessionId: Id<"coachSessions">,
) {
  await turn(f, coachSessionId, "first", 0);
  await turn(f, coachSessionId, "second", 1, true, true, false, true);
  await turn(f, coachSessionId, "recap", 2);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => {
  vi.useRealTimers();
});

describe("Catch-up Journey", () => {
  it("returns no catch-up for a deleted or foreign conversation without revealing another learner's", async () => {
    const f = await fixture();
    await enroll(f);
    const coachSessionId = await f.learner.mutation(journeyApi.start, {
      learningProfileId: f.learningProfileId,
    });
    const other = f.t.withIdentity({ tokenIdentifier: "test|other", subject: "other" });
    await f.t.run(async (ctx) => {
      await ctx.db.insert("users", {
        tokenIdentifier: "test|other", clerkUserId: "other", role: "learner",
        email: "other+clerk_test@example.com", createdAt: NOW, updatedAt: NOW,
      });
    });
    // A browser may keep another account's session pointer; it must neither
    // see that learner's catch-up nor fail the page.
    expect(await other.query(journeyApi.forConversation, { coachSessionId })).toBeNull();
    expect(await f.learner.query(journeyApi.forConversation, { coachSessionId })).not.toBeNull();
    await f.t.run(async (ctx) => { await ctx.db.delete(coachSessionId); });
    expect(await f.learner.query(journeyApi.forConversation, { coachSessionId })).toBeNull();
  });

  it("enrolls once, adds a recurring activity, and keeps ownership on the backend", async () => {
    const f = await fixture();
    const id = await enroll(f, 60);
    expect(await enroll(f, 90)).toBe(id);
    const view = await f.learner.query(journeyApi.get, {
      learningProfileId: f.learningProfileId,
    });
    expect(view?.journey).toMatchObject({
      targetDays: 60,
      completedDays: 0,
      remindersEnabled: false,
      endsOn: "2027-03-31",
    });
    const activity = await f.t.run(async (ctx) =>
      (await ctx.db.query("masteryMissions").collect()).filter(
        (a) => a.launch.kind === "catch_up",
      ),
    );
    expect(activity).toHaveLength(1);
    expect(activity[0]).toMatchObject({
      status: "pending",
      availability: "anytime",
      slotKind: "fixed_commitment",
    });
    await expect(
      f.t
        .withIdentity({ tokenIdentifier: "test|stranger" })
        .mutation(journeyApi.start, { learningProfileId: f.learningProfileId }),
    ).rejects.toThrow();
  });

  it("requires meaningful independent production and records completion once, even when an old turn is retried", async () => {
    const f = await fixture();
    await enroll(f);
    const id = await f.learner.mutation(journeyApi.start, {
      learningProfileId: f.learningProfileId,
    });
    await turn(f, id, "greeting", 0, false, false);
    await turn(f, id, "supported", 1, true, false);
    expect(
      await f.learner.query(journeyApi.forConversation, { coachSessionId: id }),
    ).toMatchObject({ status: "active", meaningfulTurns: 1 });
    await turn(f, id, "greeting", 0, true, true);
    expect(
      await f.learner.query(journeyApi.forConversation, { coachSessionId: id }),
    ).toMatchObject({ turnCount: 2, meaningfulTurns: 1 });
    // Even an early complete signal cannot bypass the closing step.
    await turn(f, id, "own-detail", 2, true, true, true, true);
    await turn(f, id, "own-detail", 2, true, true, true, true);
    expect(await f.learner.query(journeyApi.forConversation, { coachSessionId: id }))
      .toMatchObject({ status: "active", phase: "recap", turnCount: 3 });
    // A copied recap still cannot earn completion.
    await turn(f, id, "copied-recap", 3, true, false, true);
    expect(await f.learner.query(journeyApi.forConversation, { coachSessionId: id }))
      .toMatchObject({ status: "active" });
    await turn(f, id, "my-recap", 4);
    await turn(f, id, "my-recap", 4);
    const view = await f.learner.query(journeyApi.get, {
      learningProfileId: f.learningProfileId,
    });
    expect(view?.journey?.completedDays).toBe(1);
    expect(view?.sessions[0]).toMatchObject({
      status: "completed",
      credits: 2,
    });
    expect(
      await f.t.run((ctx) => ctx.db.query("activityEvidence").collect()),
    ).toHaveLength(1);
    // General conversation stays open after the activity finishes.
    expect(await f.t.run((ctx) => ctx.db.get(id))).toMatchObject({
      status: "active",
    });
  });

  it.each([true, false])("allows one final recap at the turn limit, with completion=%s", async (accepted) => {
    const f = await fixture();
    await enroll(f);
    const id = await f.learner.mutation(journeyApi.start, { learningProfileId: f.learningProfileId });
    for (let i = 0; i < 15; i++) await turn(f, id, `sharing-${i}`, i, true, true, false);
    await turn(f, id, "recap-request", 15, true, true, false, true);
    expect(await f.learner.query(journeyApi.forConversation, { coachSessionId: id }))
      .toMatchObject({ status: "active", phase: "recap", turnCount: 16, active: true });
    expect(await f.learner.mutation(journeyApi.start, { learningProfileId: f.learningProfileId })).toBe(id);
    await turn(f, id, "final-recap", 16, true, true, accepted);
    expect(await f.learner.query(journeyApi.forConversation, { coachSessionId: id }))
      .toMatchObject({ status: accepted ? "completed" : "ended", active: false, turnCount: 17 });
    expect((await f.learner.query(journeyApi.get, { learningProfileId: f.learningProfileId }))?.journey?.completedDays)
      .toBe(accepted ? 1 : 0);
  });

  it("keeps later general chat out of the next catch-up's return context", async () => {
    const f = await fixture();
    await enroll(f);
    const first = await f.learner.mutation(journeyApi.start, { learningProfileId: f.learningProfileId });
    await complete(f, first);
    // These exchanges share a timestamp with completion and outgrow a 40-message window.
    for (let i = 0; i < 25; i++) await f.learner.mutation(internal.domains.coaching.interface.appendTurn, {
      coachSessionId: first, clientTurnId: `ordinary-${i}`, expectedTurnCount: 3 + i,
      learnerContent: "An unrelated conversation after my catch-up.", coachContent: "Sure.",
    });
    vi.setSystemTime(NOW + 5 * 3_600_000);
    const second = await f.learner.mutation(journeyApi.start, { learningProfileId: f.learningProfileId });
    const session = await f.learner.query(journeyApi.forConversation, { coachSessionId: second });
    const context = await f.t.run(async ctx => catchUpPromptContext(ctx, (await ctx.db.get(session!._id))!));
    expect(context.earlierLearnerTurns).toEqual(Array(3).fill("Oggi vado al lavoro e poi vedo un amico."));
  });

  it("records Battery evidence on the Journey day when an existing plan uses another time zone", async () => {
    const f = await fixture();
    await f.learner.mutation(journeyApi.enroll, {
      learningProfileId: f.learningProfileId, targetDays: 30, timeZone: "America/Los_Angeles",
    });
    const id = await f.learner.mutation(journeyApi.start, { learningProfileId: f.learningProfileId });
    vi.setSystemTime(Date.UTC(2026, 9, 3, 22, 30));
    await complete(f, id);
    const evidence = await f.t.run(ctx => ctx.db.query("activityEvidence").collect());
    expect(evidence).toMatchObject([{ localDate: "2026-10-03", timeZone: "America/Los_Angeles", credits: 2 }]);
    expect((await f.learner.query(journeyApi.get, { learningProfileId: f.learningProfileId }))?.journey?.lastCompletedOn)
      .toBe(evidence[0].localDate);
  });

  it("rewards a later return with 3x total credit but one Journey day, then starts a new day", async () => {
    const f = await fixture();
    const beforeEnrollment = await f.learner.query(journeyApi.get, {
      learningProfileId: f.learningProfileId,
    });
    expect(beforeEnrollment?.nextRefreshAt).toBeNull();
    expect(await f.t.run((ctx) => ctx.db.get(beforeEnrollment!.userId))).toMatchObject({
      clerkUserId: "catch-up",
    });
    await enroll(f);
    const first = await f.learner.mutation(journeyApi.start, {
      learningProfileId: f.learningProfileId,
    });
    await complete(f, first);
    const waiting = await f.learner.query(journeyApi.get, {
      learningProfileId: f.learningProfileId,
    });
    expect(waiting).toMatchObject({ canStart: false, nextRefreshAt: NOW + 4 * 3_600_000 });
    await expect(
      f.learner.mutation(journeyApi.start, {
        learningProfileId: f.learningProfileId,
      }),
    ).rejects.toThrow("Come back later");
    vi.setSystemTime(waiting!.nextRefreshAt!);
    expect(await f.learner.query(journeyApi.get, {
      learningProfileId: f.learningProfileId,
    })).toMatchObject({ canStart: true, nextRefreshAt: Date.UTC(2026, 9, 3, 22) });
    vi.setSystemTime(NOW + 8 * 3_600_000);
    const second = await f.learner.mutation(journeyApi.start, {
      learningProfileId: f.learningProfileId,
    });
    const context = await f.t.run(async (ctx) => {
      const session = await ctx.db
        .query("catchUpSessions")
        .withIndex("by_coachSessionId", (q) => q.eq("coachSessionId", second))
        .unique();
      return await catchUpPromptContext(ctx, session!);
    });
    expect(context.earlierLearnerTurns).toEqual([
      "Oggi vado al lavoro e poi vedo un amico.",
      "Oggi vado al lavoro e poi vedo un amico.",
      "Oggi vado al lavoro e poi vedo un amico.",
    ]);
    await complete(f, second);
    const view = await f.learner.query(journeyApi.get, {
      learningProfileId: f.learningProfileId,
    });
    expect(view?.journey?.completedDays).toBe(1);
    expect(view?.sessions.map((s) => s.credits)).toEqual([2, 4]);
    expect(view?.nextRefreshAt).toBe(Date.UTC(2026, 9, 3, 22));
    await expect(
      f.learner.mutation(journeyApi.start, {
        learningProfileId: f.learningProfileId,
      }),
    ).rejects.toThrow("finished");
    vi.setSystemTime(NOW + 86_400_000);
    expect(await f.learner.query(journeyApi.forConversation, {
      coachSessionId: first,
    })).toMatchObject({ isToday: false, nextRefreshAt: null });
    const next = await f.learner.mutation(journeyApi.start, {
      learningProfileId: f.learningProfileId,
    });
    await complete(f, next);
    expect(
      (
        await f.learner.query(journeyApi.get, {
          learningProfileId: f.learningProfileId,
        })
      )?.journey?.completedDays,
    ).toBe(2);
  });

  it("pauses without losing progress or remaining time, and never credits stale conversations", async () => {
    const f = await fixture();
    await enroll(f);
    const id = await f.learner.mutation(journeyApi.start, {
      learningProfileId: f.learningProfileId,
    });
    await turn(f, id, "first", 0);
    await f.learner.mutation(journeyApi.update, {
      learningProfileId: f.learningProfileId,
      status: "paused",
    });
    const session = await f.learner.query(journeyApi.forConversation, {
      coachSessionId: id,
    });
    expect(session?.active).toBe(false);
    // A repeated pause must not discard days already spent paused.
    vi.setSystemTime(NOW + 86_400_000);
    await f.learner.mutation(journeyApi.update, {
      learningProfileId: f.learningProfileId,
      status: "paused",
    });
    vi.setSystemTime(NOW + 3 * 86_400_000);
    await f.learner.mutation(journeyApi.update, {
      learningProfileId: f.learningProfileId,
      status: "active",
    });
    await turn(f, id, "stale", 1);
    const view = await f.learner.query(journeyApi.get, {
      learningProfileId: f.learningProfileId,
    });
    expect(view?.journey).toMatchObject({
      completedDays: 0,
      endsOn: "2027-01-03",
    });
    expect(
      await f.t.run((ctx) => ctx.db.query("activityEvidence").collect()),
    ).toHaveLength(0);
    await f.learner.mutation(journeyApi.update, {
      learningProfileId: f.learningProfileId,
      status: "ended",
    });
    await expect(f.learner.mutation(journeyApi.update, {
      learningProfileId: f.learningProfileId,
      status: "paused",
    })).rejects.toThrow("This Journey has ended");
  });

  it("cannot extend an expired Journey by pausing it", async () => {
    const f = await fixture();
    const journeyId = await enroll(f);
    vi.setSystemTime(Date.UTC(2027, 0, 1, 7));
    await expect(f.learner.mutation(journeyApi.update, {
      learningProfileId: f.learningProfileId,
      status: "paused",
    })).rejects.toThrow("The Journey window has ended");
    expect(await f.t.run(ctx => ctx.db.get(journeyId))).toMatchObject({
      status: "active", endsOn: "2026-12-31",
    });
  });

  it("awards a milestone once and closes the Journey at its selected target", async () => {
    const f = await fixture();
    const journeyId = await enroll(f);
    await f.t.run((ctx) =>
      ctx.db.patch(journeyId, {
        completedDays: 29,
        lastCompletedOn: "2026-10-02",
      }),
    );
    const id = await f.learner.mutation(journeyApi.start, {
      learningProfileId: f.learningProfileId,
    });
    await complete(f, id);
    const view = await f.learner.query(journeyApi.get, {
      learningProfileId: f.learningProfileId,
    });
    expect(view?.journey).toMatchObject({
      status: "completed",
      completedDays: 30,
      remindersEnabled: false,
    });
    expect(view?.sessions[0]).toMatchObject({ credits: 4, milestoneDays: 30 });
    await expect(f.learner.mutation(journeyApi.update, {
      learningProfileId: f.learningProfileId,
      status: "paused",
    })).rejects.toThrow("This Journey has ended");
    vi.setSystemTime(NOW + 86_400_000);
    await expect(
      f.learner.mutation(journeyApi.start, {
        learningProfileId: f.learningProfileId,
      }),
    ).rejects.toThrow();
  });

  it("provides catch-up access outside coach hours only for its owned active conversation", async () => {
    const f = await fixture();
    await enroll(f);
    const id = await f.learner.mutation(journeyApi.start, {
      learningProfileId: f.learningProfileId,
    });
    const session = await f.learner.query(journeyApi.forConversation, {
      coachSessionId: id,
    });
    const reserved = await f.learner.mutation(
      internal.domains.coach_access.interface.reserve,
      {
        learningProfileId: f.learningProfileId,
        capability: "general_conversation",
        generalConversationId: session!.generalConversationId,
        accessKey: "catch-up-access",
      },
    );
    expect(reserved.accessMode).toBe("available");
    await f.learner.mutation(journeyApi.pauseConversation, {
      coachSessionId: id,
    });
    expect(
      await f.t.run((ctx) =>
        activeCatchUpForConversation(ctx, session!.generalConversationId),
      ),
    ).toBeNull();
    expect(
      (
        await f.t.run((ctx) =>
          catchUpForConversation(ctx, session!.generalConversationId),
        )
      )?.status,
    ).toBe("paused");
  });

  it("sends reminders only with consent, on selected local days, before completion, and outside another email's quiet period", async () => {
    const f = await fixture();
    const journeyId = await enroll(f);
    const eligible = async () =>
      f.t.run(async (ctx) =>
        catchUpReminderEligible(
          ctx,
          (await ctx.db.get(journeyId))!,
          Date.now(),
        ),
      );
    vi.setSystemTime(Date.UTC(2026, 9, 3, 18));
    expect(await eligible()).toBe(false);
    await f.learner.mutation(journeyApi.update, {
      learningProfileId: f.learningProfileId,
      remindersEnabled: true,
      reminderMinute: 19 * 60,
      reminderWeekdays: [6],
    });
    expect(await eligible()).toBe(true);
    await f.t.run(async (ctx) => {
      const profile = (await ctx.db.get(f.learningProfileId))!;
      await ctx.db.insert("learningPlanReminderDeliveries", {
        learningProfileId: profile._id,
        userId: profile.userId,
        commitmentId: "one",
        goalId: "one",
        targetDate: "2026-10-03",
        kind: "due",
        recipient: "test@example.com",
        resendEmailId: "other-email",
        createdAt: Date.now(),
      });
    });
    expect(await eligible()).toBe(false);
    vi.setSystemTime(Date.now() + 2 * 3_600_000);
    expect(await eligible()).toBe(true);
    await f.t.run((ctx) =>
      ctx.db.patch(journeyId, { lastReminderOn: "2026-10-03" }),
    );
    expect(await eligible()).toBe(false);
    await f.t.run((ctx) =>
      ctx.db.patch(journeyId, {
        lastReminderOn: undefined,
        lastCompletedOn: "2026-10-03",
      }),
    );
    expect(await eligible()).toBe(false);
    await f.t.run((ctx) =>
      ctx.db.patch(journeyId, { lastCompletedOn: undefined }),
    );
    vi.setSystemTime(Date.UTC(2026, 9, 4, 18));
    expect(await eligible()).toBe(false);
  });
  it("enqueues each local day's email once and pauses after three unanswered reminders", async () => {
    const f = await fixture();
    const journeyId = await enroll(f);
    await f.learner.mutation(journeyApi.update, {
      learningProfileId: f.learningProfileId,
      remindersEnabled: true,
    });
    const send = () =>
      f.t.mutation(
        internal.domains.learning_plan.catch_up_reminders_interface.send,
        { journeyId, learningProfileId: f.learningProfileId },
      );
    for (let day = 0; day < 4; day++) {
      vi.setSystemTime(Date.UTC(2026, 9, 3 + day, 18));
      expect(await send()).toBe("enqueued");
      expect(await send()).toBe("already_enqueued");
    }
    expect(sendCatchUpEmail).toHaveBeenCalledTimes(4);
    expect(
      vi.mocked(sendCatchUpEmail).mock.calls.map((call) => call[1].kind),
    ).toEqual(["invitation", "invitation", "invitation", "pause"]);
    expect(await f.t.run((ctx) => ctx.db.get(journeyId))).toMatchObject({
      remindersEnabled: false,
    });
    vi.setSystemTime(Date.UTC(2026, 9, 7, 18));
    expect(await send()).toBe("skipped");
  });
  it("rechecks local time when a delayed reminder batch reaches the enqueue step", async () => {
    const f = await fixture();
    await enroll(f);
    await f.learner.mutation(journeyApi.update, {
      learningProfileId: f.learningProfileId, remindersEnabled: true,
    });
    const scanTime = Date.UTC(2026, 9, 3, 18);
    vi.setSystemTime(Date.UTC(2026, 9, 3, 21, 31));
    await f.t.action(internal.domains.learning_plan.catch_up_reminders_interface.dispatch, { now: scanTime });
    expect(sendCatchUpEmail).not.toHaveBeenCalled();
    vi.setSystemTime(Date.UTC(2026, 9, 4, 18));
    await f.t.action(internal.domains.learning_plan.catch_up_reminders_interface.dispatch, { now: scanTime });
    expect(await f.t.run(ctx => ctx.db.query("catchUpReminderDeliveries").collect()))
      .toMatchObject([{ localDate: "2026-10-04", createdAt: Date.now() }]);
  });
  it("keeps an evening completion as one day without promising a return after midnight", async () => {
    vi.setSystemTime(Date.UTC(2026, 9, 3, 18));
    const f = await fixture();
    await enroll(f);
    const id = await f.learner.mutation(journeyApi.start, {
      learningProfileId: f.learningProfileId,
    });
    await complete(f, id);
    expect(
      await f.learner.query(journeyApi.get, {
        learningProfileId: f.learningProfileId,
      }),
    ).toMatchObject({ canStart: false, nextReturnAt: null });
  });
  it("restores the same daily task when an unfinished catch-up resumes after a Journey pause", async () => {
    const f = await fixture();
    await enroll(f);
    const id = await f.learner.mutation(journeyApi.start, {
      learningProfileId: f.learningProfileId,
    });
    await turn(f, id, "first", 0);
    const session = await f.learner.query(journeyApi.forConversation, {
      coachSessionId: id,
    });
    await f.learner.mutation(journeyApi.update, {
      learningProfileId: f.learningProfileId,
      status: "paused",
    });
    expect(
      await f.t.run((ctx) => ctx.db.get(session!.learningActivityId)),
    ).toMatchObject({ status: "replaced" });
    await f.learner.mutation(journeyApi.update, {
      learningProfileId: f.learningProfileId,
      status: "active",
    });
    await turn(f, id, "second", 1, true, true, false, true);
    await turn(f, id, "recap", 2);
    expect(
      await f.t.run((ctx) => ctx.db.get(session!.learningActivityId)),
    ).toMatchObject({ status: "completed" });
    expect(
      await f.t.run(async (ctx) =>
        (await ctx.db.query("masteryMissions").collect()).filter(
          (a) => a.launch.kind === "catch_up",
        ),
      ),
    ).toHaveLength(1);
  });
});


describe("Journey invitations", () => {
  const invitations = api.domains.learning_plan.journey_invitations_interface;
  const day = 86_400_000;
  it("keeps Catch-up locked until a Learning Activity is completed, including direct enrollment", async () => {
    const f = await fixture(false);
    expect((await f.learner.query(journeyApi.get, { learningProfileId: f.learningProfileId }))?.unlocked).toBe(false);
    await expect(enroll(f)).rejects.toThrow("Complete a Learning Activity");
    expect((await f.learner.query(invitations.get, { learningProfileId: f.learningProfileId })).recommendation).toBe("everyday_1000");
    await f.learner.mutation(api.domains.learning_plan.interface.ensureToday, {
      learningProfileId: f.learningProfileId, localDate: "2026-10-03", timeZone: "Europe/Rome",
    });
    await f.t.run(async ctx => {
      const activity = await ctx.db.query("masteryMissions").withIndex("by_learningProfileId_and_status", q => q.eq("learningProfileId", f.learningProfileId).eq("status", "pending")).first();
      await ctx.db.patch(activity!._id, { status: "completed", completedAt: NOW });
    });
    expect((await f.learner.query(journeyApi.get, { learningProfileId: f.learningProfileId }))?.unlocked).toBe(true);
    await enroll(f);
    expect((await f.learner.query(invitations.get, { learningProfileId: f.learningProfileId })).recommendation).not.toBe("catch_up");
  });
  it("rests for two days after an ignored invitation and preserves its deadline across repeated impressions", async () => {
    const f = await fixture();
    const args = { learningProfileId: f.learningProfileId };
    const initial = await f.learner.query(invitations.get, args);
    expect(initial.recommendation).toBe("catch_up");
    await f.learner.mutation(invitations.interact, { ...args, kind: "catch_up", action: "shown" });
    vi.setSystemTime(NOW + 30_000);
    await f.learner.mutation(invitations.interact, { ...args, kind: "catch_up", action: "shown" });
    expect((await f.learner.query(invitations.get, args)).nextRefreshAt).toBe(NOW + 60_000);
    vi.setSystemTime(NOW + 60_000);
    expect((await f.learner.query(invitations.get, args)).recommendation).toBeNull();
    vi.setSystemTime(NOW + 2 * day);
    expect((await f.learner.query(invitations.get, args)).recommendation).toBe("everyday_1000");
    // Discovery remains usable during a recommendation cooldown.
    await enroll(f);
  });
  it("applies the same opening and dismissal cooldowns to Everyday 1000", async () => {
    const f = await fixture(false);
    const args = { learningProfileId: f.learningProfileId, kind: "everyday_1000" as const };
    await f.learner.mutation(invitations.interact, { ...args, action: "opened" });
    expect((await f.learner.query(invitations.get, { learningProfileId: f.learningProfileId })).recommendation).toBeNull();
    vi.setSystemTime(NOW + 2 * day);
    expect((await f.learner.query(invitations.get, { learningProfileId: f.learningProfileId })).recommendation).toBe("everyday_1000");
    await f.learner.mutation(invitations.interact, { ...args, action: "dismissed" });
    vi.setSystemTime(NOW + 8 * day);
    expect((await f.learner.query(invitations.get, { learningProfileId: f.learningProfileId })).recommendation).toBeNull();
    vi.setSystemTime(NOW + 9 * day);
    expect((await f.learner.query(invitations.get, { learningProfileId: f.learningProfileId })).recommendation).toBe("everyday_1000");
  });
  it("dismisses for seven days without repeated requests extending the deadline, and rejects another user", async () => {
    const f = await fixture();
    const args = { learningProfileId: f.learningProfileId, kind: "catch_up" as const };
    await f.learner.mutation(invitations.interact, { ...args, action: "shown" });
    await f.learner.mutation(invitations.interact, { ...args, action: "dismissed" });
    vi.setSystemTime(NOW + day);
    await f.learner.mutation(invitations.interact, { ...args, action: "dismissed" });
    const rows = await f.t.run(ctx => ctx.db.query("journeyInvitations").collect());
    expect(rows).toHaveLength(1);
    expect(rows[0].nextEligibleAt).toBe(NOW + 7 * day);
    const other = f.t.withIdentity({ tokenIdentifier: "test|stranger", subject: "stranger" });
    await expect(other.mutation(invitations.interact, { ...args, action: "dismissed" })).rejects.toThrow();
    await expect(other.query(invitations.get, { learningProfileId: f.learningProfileId })).rejects.toThrow();
  });
});
