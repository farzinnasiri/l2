import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { internal } from "../../_generated/api";
import schema from "../../schema";
import { installDeterministicTestClock } from "../../platform/testing/test_clock.fixture";

const modules = import.meta.glob("/convex/**/*.*s");

installDeterministicTestClock();

describe("push reminder delivery retries", () => {
  it("reclaims a transiently failed delivery without creating a duplicate", async () => {
    const t = convexTest(schema, modules);
    const ids = await t.run(async (ctx) => {
      const now = Date.now();
      const userId = await ctx.db.insert("users", {
        tokenIdentifier: "test|push-retry",
        clerkUserId: "push-retry",
        role: "learner",
        createdAt: now,
        updatedAt: now,
      });
      const learningProfileId = await ctx.db.insert("learningProfiles", {
        userId,
        language: "it",
        setupStatus: "completed",
        createdAt: now,
        updatedAt: now,
      });
      const scheduleId = await ctx.db.insert("coachSchedules", {
        learningProfileId,
        timeZone: "UTC",
        weeklySlots: [{ weekday: 1, startMinute: 480 }, { weekday: 3, startMinute: 480 }],
        status: "active",
        policyVersion: 2,
        revision: 1,
        notificationsEnabled: true,
        reminderOffsetMinutes: 30,
        recentPatternEdits: [],
        recentReschedules: [],
        createdAt: now,
        updatedAt: now,
      });
      const appointmentId = await ctx.db.insert("coachAppointmentOccurrences", {
        scheduleId,
        learningProfileId,
        sourceLocalDate: "2099-01-05",
        sourceStartMinute: 480,
        localDate: "2099-01-05",
        timeZone: "UTC",
        startAt: now + 60 * 60_000,
        endAt: now + 4 * 60 * 60_000,
        scheduleRevision: 1,
        source: "recurring",
        status: "scheduled",
        createdAt: now,
        updatedAt: now,
      });
      const subscriptionId = await ctx.db.insert("pushSubscriptions", {
        userId,
        endpointHash: "push-retry",
        endpoint: "https://push.example/retry",
        p256dh: "p256dh",
        auth: "auth",
        enabled: true,
        createdAt: now,
        updatedAt: now,
      });
      return { appointmentId, subscriptionId };
    });

    const deliveryId = await t.mutation(internal.platform.notifications.push_subscriptions_interface.claimDelivery, {
      ...ids,
      offsetMinutes: 30,
    });
    expect(deliveryId).not.toBeNull();
    await t.mutation(internal.platform.notifications.push_subscriptions_interface.finishDelivery, {
      id: deliveryId!,
      delivered: false,
      errorCode: "503",
      retryable: true,
    });
    await t.run(async (ctx) => {
      await ctx.db.patch(deliveryId!, { nextAttemptAt: Date.now() - 1 });
    });

    const retry = await t.mutation(internal.platform.notifications.push_subscriptions_interface.claimRetry, { deliveryId: deliveryId! });
    expect(retry).toMatchObject({ deliveryId, subscriptionId: ids.subscriptionId, offsetMinutes: 30 });
    const duplicate = await t.mutation(internal.platform.notifications.push_subscriptions_interface.claimDelivery, {
      ...ids,
      offsetMinutes: 30,
    });
    const deliveries = await t.run(async (ctx) => ctx.db.query("coachReminderDeliveries").collect());
    expect(duplicate).toBeNull();
    expect(deliveries).toHaveLength(1);
    expect(deliveries[0]).toMatchObject({ status: "pending", attemptCount: 1 });
  });
});
