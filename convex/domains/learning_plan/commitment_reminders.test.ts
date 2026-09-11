/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { internal } from "../../_generated/api";
import schema from "../../schema";
import { coordinatedPlan, planningReply } from "./planning.fixture";

const modules = import.meta.glob("/convex/**/*.*s");
const reminders = internal.domains.learning_plan.commitment_reminders_interface;

async function setup(notificationsEnabled = true) {
  const t = convexTest(schema, modules);
  const now = Date.UTC(2026, 8, 7, 7, 30);
  const ids = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: "test|plan-reminder",
      clerkUserId: "plan-reminder",
      email: "learner@example.com",
      displayName: "Learner",
      role: "learner",
      createdAt: now,
      updatedAt: now,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId,
      language: "it",
      setupStatus: "completed",
      desiredLanguageSelf: {
        contexts: ["independence"],
        qualities: ["direct"],
      },
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("coachSchedules", {
      learningProfileId,
      timeZone: "Europe/Rome",
      weeklySlots: [{ weekday: 1, startMinute: 18 * 60 }],
      status: "active",
      policyVersion: 3,
      revision: 1,
      notificationsEnabled,
      reminderOffsetMinutes: 30,
      recentPatternEdits: [],
      recentReschedules: [],
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("learningPlanAgreements", {
      learningProfileId,
      revision: 1,
      reply: planningReply(),
      proposal: null,
      agreed: coordinatedPlan(),
      updatedAt: now,
    });
    return { userId, learningProfileId };
  });
  return { t, now, ...ids };
}

describe("learning plan commitment reminders", () => {
  it("waits until 09:00 local time and respects notification consent", async () => {
    const enabled = await setup();
    expect(
      await enabled.t.query(reminders.due, {
        presentationNow: Date.UTC(2026, 8, 7, 6, 30),
      }),
    ).toMatchObject({ items: [] });
    expect(
      await enabled.t.query(reminders.due, {
        presentationNow: enabled.now,
      }),
    ).toMatchObject({
      items: [
        {
          learningProfileId: enabled.learningProfileId,
          goalId: "friends",
          commitmentId: "ask-one-question",
          targetDate: "2026-09-07",
          kind: "due",
        },
      ],
    });

    const disabled = await setup(false);
    expect(
      await disabled.t.query(reminders.due, {
        presentationNow: disabled.now,
      }),
    ).toMatchObject({ items: [] });
  });

  it("offers one overdue check-in until the exact commitment is addressed", async () => {
    const { t, userId, learningProfileId } = await setup();
    const overdueAt = Date.UTC(2026, 8, 8, 7, 30);
    expect(
      await t.query(reminders.due, { presentationNow: overdueAt }),
    ).toMatchObject({
      items: [
        expect.objectContaining({
          commitmentId: "ask-one-question",
          kind: "overdue",
        }),
      ],
    });

    await t.run(async (ctx) => {
      await ctx.db.insert("learningPlanReminderDeliveries", {
        learningProfileId,
        userId,
        commitmentId: "ask-one-question",
        goalId: "friends",
        targetDate: "2026-09-07",
        kind: "overdue",
        recipient: "learner@example.com",
        resendEmailId: "email-id",
        createdAt: overdueAt,
      });
    });
    expect(
      await t.query(reminders.due, { presentationNow: overdueAt }),
    ).toMatchObject({ items: [] });

    await t.run(async (ctx) => {
      await ctx.db
        .query("learningPlanReminderDeliveries")
        .collect()
        .then((deliveries) =>
          Promise.all(
            deliveries.map((delivery) => ctx.db.delete(delivery._id)),
          ),
        );
      await ctx.db.insert("learningGoalAttempts", {
        learningProfileId,
        goalId: "friends",
        goalTitle: "Make Italian friends",
        proof: "Ask one follow-up question",
        commitmentId: "ask-one-question",
        commitmentTitle: "Ask one follow-up question",
        report: "I tried it.",
        createdAt: overdueAt,
      });
    });
    expect(
      await t.query(reminders.due, { presentationNow: overdueAt }),
    ).toMatchObject({ items: [] });
  });

  it("keeps an addressed commitment addressed after later attempts fall outside recent history", async () => {
    const { t, learningProfileId, now } = await setup();
    const overdueAt = Date.UTC(2026, 8, 8, 7, 30);
    await t.run(async (ctx) => {
      await ctx.db.insert("learningGoalAttempts", {
        learningProfileId,
        goalId: "friends",
        goalTitle: "Make Italian friends",
        proof: "Ask one follow-up question",
        commitmentId: "ask-one-question",
        commitmentTitle: "Ask one follow-up question",
        report: "I tried it.",
        createdAt: now - 1,
      });
      for (let index = 0; index < 100; index += 1) {
        await ctx.db.insert("learningGoalAttempts", {
          learningProfileId,
          goalId: "work",
          goalTitle: "Handle work meetings",
          proof: "Answer two unprepared questions",
          commitmentId: `later-attempt-${index}`,
          commitmentTitle: "Later report",
          report: "Later work.",
          createdAt: overdueAt + index,
        });
      }
    });
    expect(
      await t.query(reminders.due, { presentationNow: overdueAt }),
    ).toMatchObject({ items: [] });
  });
});
