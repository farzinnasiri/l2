import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { internal } from "./_generated/api";
import schema from "./schema";
import {
  COACH_APPOINTMENT_REMINDER_TEMPLATE,
  coachAppointmentReminderEmail,
} from "./emailTemplates/coachAppointmentReminder";

const modules = import.meta.glob("./**/*.*s");

describe("coach appointment reminder email", () => {
  it("formats a personal 30-minute reminder with localized template values", () => {
    const email = coachAppointmentReminderEmail({
      displayName: "Farzin Nasiri",
      language: "it",
      startAt: Date.UTC(2026, 6, 20, 17, 0),
      timeZone: "Europe/Rome",
      offsetMinutes: 30,
      durationMinutes: 180,
    });

    expect(email.subject).toBe("Farzin, I’ll be ready in 30 minutes");
    expect(email.template.id).toBe(COACH_APPOINTMENT_REMINDER_TEMPLATE);
    expect(email.template.variables).toMatchObject({
      RECIPIENT_NAME: "Farzin",
      OPENING: "I’ll be ready for you in 30 minutes.",
      LANGUAGE: "Italian",
      APPOINTMENT: "Monday, July 20 at 7:00 PM GMT+2",
      DURATION_LABEL: "3 focused hours with full coach access",
      CTA_URL: "https://myl2.app",
    });
  });

  it("uses a planning hook for a one-hour reminder", () => {
    const email = coachAppointmentReminderEmail({
      displayName: "Farzin",
      language: "de",
      startAt: Date.UTC(2026, 6, 20, 17, 0),
      timeZone: "UTC",
      offsetMinutes: 60,
      durationMinutes: 180,
    });

    expect(email.subject).toBe("I’m saving 5:00 PM for our German");
    expect(email.template.variables.OPENING).toBe("I’ve saved 5:00 PM for us.");
  });

  it("uses an immediate hook at 15 minutes and removes markup from names", () => {
    const email = coachAppointmentReminderEmail({
      displayName: "<Farzin>",
      language: "de",
      startAt: Date.UTC(2026, 6, 20, 17, 0),
      timeZone: "UTC",
      offsetMinutes: 15,
      durationMinutes: 180,
    });

    expect(email.subject).toBe("Farzin, I’m almost ready");
    expect(email.template.variables.RECIPIENT_NAME).toBe("Farzin");
    expect(email.template.variables.MESSAGE).toContain("No preparation needed");
  });

  it("selects only notification-enabled appointments at their configured lead time", async () => {
    const t = convexTest(schema, modules);
    const presentationNow = Date.UTC(2026, 6, 20, 16, 30);
    const occurrenceId = await t.run(async (ctx) => {
      const userId = await ctx.db.insert("users", {
        tokenIdentifier: "test|email-reminder",
        clerkUserId: "email-reminder",
        email: "learner@example.com",
        role: "learner",
        createdAt: presentationNow,
        updatedAt: presentationNow,
      });
      const learningProfileId = await ctx.db.insert("learningProfiles", {
        userId,
        language: "it",
        setupStatus: "completed",
        createdAt: presentationNow,
        updatedAt: presentationNow,
      });
      const scheduleId = await ctx.db.insert("coachSchedules", {
        learningProfileId,
        timeZone: "Europe/Rome",
        weeklySlots: [{ weekday: 1, startMinute: 19 * 60 }],
        status: "active",
        policyVersion: 3,
        revision: 1,
        notificationsEnabled: true,
        reminderOffsetMinutes: 30,
        recentPatternEdits: [],
        recentReschedules: [],
        createdAt: presentationNow,
        updatedAt: presentationNow,
      });
      return await ctx.db.insert("coachAppointmentOccurrences", {
        scheduleId,
        learningProfileId,
        sourceLocalDate: "2026-07-20",
        sourceStartMinute: 19 * 60,
        localDate: "2026-07-20",
        timeZone: "Europe/Rome",
        startAt: presentationNow + 30 * 60_000,
        endAt: presentationNow + 210 * 60_000,
        scheduleRevision: 1,
        source: "recurring",
        status: "scheduled",
        createdAt: presentationNow,
        updatedAt: presentationNow,
      });
    });

    const page = await t.query(internal.coachReminders.due, { presentationNow });

    expect(page.items).toEqual([expect.objectContaining({
      occurrenceId,
      offsetMinutes: 30,
      startAt: presentationNow + 30 * 60_000,
    })]);
  });
});
