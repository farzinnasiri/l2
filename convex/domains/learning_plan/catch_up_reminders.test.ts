/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import type { EmailId } from "@convex-dev/resend";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import schema from "../../schema";
import { internal } from "../../_generated/api";
import { sendCatchUpEmail } from "../../platform/notifications/email";
import { emitSuccess, scheduleWideEvent } from "../../platform/observability/wide_events";

vi.mock("../../platform/notifications/email", () => ({ sendCatchUpEmail: vi.fn() }));
vi.mock("../../platform/observability/wide_events", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../platform/observability/wide_events")>(),
  emitSuccess: vi.fn(),
  scheduleWideEvent: vi.fn(),
}));

const modules = import.meta.glob("/convex/**/*.*s");
const reminderApi = internal.domains.learning_plan.catch_up_reminders_interface;
const NOW = Date.UTC(2026, 9, 3, 18);

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

it("records enqueue outcomes and keeps processing after one learner's enqueue fails", async () => {
  const t = convexTest(schema, modules);
  const learners = await t.run(async (ctx) => {
    const result = [];
    for (const name of ["fail", "ok", "no-email"]) {
      const userId = await ctx.db.insert("users", {
        tokenIdentifier: `test|${name}`, clerkUserId: name, role: "learner",
        ...(name !== "no-email" ? { email: `${name}@example.com` } : {}),
        createdAt: NOW, updatedAt: NOW,
      });
      const learningProfileId = await ctx.db.insert("learningProfiles", {
        userId, language: "it", setupStatus: "completed", proficiency: 2, persona: 1,
        desiredLanguageSelf: { contexts: ["friendships"], qualities: ["warm"] },
        createdAt: NOW, updatedAt: NOW,
      });
      const journeyId = await ctx.db.insert("catchUpJourneys", {
        learningProfileId, status: "active", targetDays: 30, completedDays: 0,
        startedOn: "2026-10-03", endsOn: "2026-12-31", timeZone: "Europe/Rome",
        remindersEnabled: true, reminderMinute: 20 * 60,
        reminderWeekdays: [1, 2, 3, 4, 5, 6, 7], remindersWithoutReturn: 0,
        createdAt: NOW, updatedAt: NOW,
      });
      result.push({ name, userId, learningProfileId, journeyId });
    }
    return result;
  });
  vi.mocked(sendCatchUpEmail).mockImplementation(async (_ctx, email) => {
    if (email.recipient === "fail@example.com") throw new Error("enqueue unavailable");
    return "email-test-id" as EmailId;
  });
  await t.action(reminderApi.dispatch, { now: NOW });
  const event = vi.mocked(scheduleWideEvent).mock.calls[0][1].build();
  expect(event).toMatchObject({
    error: true,
    "reminder.scanned": 3,
    "reminder.attempted": 3,
    "reminder.enqueued": 1,
    "reminder.skipped": 1,
    "reminder.already_enqueued": 0,
    "reminder.failed": 1,
    "reminder.first_failed_profile_id": learners[0].learningProfileId,
    "reminder.first_failed_phase": "send",
  });
  expect(await t.run((ctx) => ctx.db.query("catchUpReminderDeliveries").collect())).toMatchObject([
    { journeyId: learners[1].journeyId, resendEmailId: "email-test-id" },
  ]);
  expect(await t.run((ctx) => ctx.db.get(learners[0].journeyId))).toMatchObject({ remindersWithoutReturn: 0 });
  expect(emitSuccess).toHaveBeenCalledWith(expect.anything(), "catch_up_reminder_enqueued", learners[1].userId, expect.objectContaining({
    "learning_profile.id": learners[1].learningProfileId,
    "catch_up.journey_id": learners[1].journeyId,
    "reminder.email_id": "email-test-id",
  }));
});

it("logs candidate lookup failures before returning the error to the scheduler", async () => {
  const t = convexTest(schema, modules);
  await expect(t.action(reminderApi.dispatch, { cursor: "invalid-cursor", now: NOW })).rejects.toThrow();
  expect(vi.mocked(scheduleWideEvent).mock.calls[0][1].build()).toMatchObject({
    error: true,
    "reminder.dispatch_failed_phase": "candidate_lookup",
    "reminder.attempted": 0,
    "reminder.enqueued": 0,
  });
});
