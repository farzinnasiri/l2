import { CalendarDateTime } from "@internationalized/date";
import { Resend, type EmailId } from "@convex-dev/resend";
import { ConvexError, v, type Infer } from "convex/values";
import { components, internal } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import {
  env,
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../../_generated/server";
import { checkInChannelValidator } from "../../schemaValidators";
import {
  addLocalDays,
  assertTimeZone,
  calendarDate,
  instantForLocal,
  isoWeekday,
  localDateAt,
  localMinuteAt,
} from "../../platform/time/local_calendar";
import { requireCompletedLearningProfile } from "../learning_profile/ownership";

const MINUTE_MS = 60_000;
const WEEK_MS = 7 * 24 * 60 * MINUTE_MS;
const CHECK_IN_BATCH_SIZE = 50;
const EXTERNAL_BATCH_SIZE = 10;
const PUSH_LEASE_MS = 5 * MINUTE_MS;
const messagePreview = "Time for your L2 check-in. How has your practice been going?";

const resend = new Resend(components.resend, { apiKey: env.RESEND_API_KEY, testMode: false });
const preferenceFields = {
  learningProfileId: v.id("learningProfiles"),
  enabled: v.boolean(),
  weeklyDaysTarget: v.optional(v.number()),
  weekday: v.number(),
  localMinute: v.number(),
  timeZone: v.string(),
  channel: checkInChannelValidator,
  pausedUntil: v.optional(v.number()),
};
const preferenceValidator = v.object({
  ...preferenceFields,
  _id: v.id("checkInPreferences"),
  _creationTime: v.number(),
  revision: v.number(),
  nextDueAt: v.number(),
  createdAt: v.number(),
  updatedAt: v.number(),
});
const inAppDeliveryValidator = v.object({
  id: v.id("checkInDeliveries"),
  dueAt: v.number(),
  messagePreview: v.string(),
});

type Preference = Doc<"checkInPreferences">;
type Delivery = Doc<"checkInDeliveries">;
type WeeklyTime = Pick<Preference, "weekday" | "localMinute" | "timeZone">;

function localWeekKey(timestamp: number, timeZone: string) {
  const date = localDateAt(timestamp, timeZone);
  return addLocalDays(date, 1 - isoWeekday(date));
}

function checkInInstant(date: string, minute: number, timeZone: string) {
  const compatible = instantForLocal(date, minute, timeZone);
  if (localDateAt(compatible, timeZone) === date && localMinuteAt(compatible, timeZone) === minute) {
    return compatible;
  }

  // The compatible instant shifts by the entire gap. Find the first valid
  // minute between the earlier and later interpretations of the missing time.
  const local = calendarDate(date);
  const missing = new CalendarDateTime(local.year, local.month, local.day, Math.floor(minute / 60), minute % 60);
  let before = Math.floor(missing.toDate(timeZone, "earlier").getTime() / MINUTE_MS);
  let after = Math.floor(compatible / MINUTE_MS);
  while (after - before > 1) {
    const middle = Math.floor((before + after) / 2);
    const time = middle * MINUTE_MS;
    const middleDate = localDateAt(time, timeZone);
    if (middleDate > date || (middleDate === date && localMinuteAt(time, timeZone) >= minute)) {
      after = middle;
    } else {
      before = middle;
    }
  }
  return after * MINUTE_MS;
}

function dueInWeek(week: string, time: WeeklyTime) {
  const daysAfterMonday = (time.weekday + 6) % 7;
  return checkInInstant(addLocalDays(week, daysAfterMonday), time.localMinute, time.timeZone);
}

function nextDueAt(time: WeeklyTime & Pick<Preference, "pausedUntil">, now: number) {
  const after = Math.max(now, (time.pausedUntil ?? now) - 1);
  const week = localWeekKey(after, time.timeZone);
  const due = dueInWeek(week, time);
  return due > after ? due : dueInWeek(addLocalDays(week, 7), time);
}

async function preferenceFor(ctx: QueryCtx | MutationCtx, learningProfileId: Id<"learningProfiles">) {
  return await ctx.db.query("checkInPreferences")
    .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", learningProfileId))
    .unique();
}

export const getCheckInPreference = query({
  args: { learningProfileId: v.id("learningProfiles") },
  returns: v.union(v.null(), preferenceValidator),
  handler: async (ctx, { learningProfileId }): Promise<Preference | null> => {
    await requireCompletedLearningProfile(ctx, learningProfileId);
    return await preferenceFor(ctx, learningProfileId);
  },
});

export const upsertCheckInPreference = mutation({
  args: preferenceFields,
  returns: preferenceValidator,
  handler: async (ctx, args): Promise<Preference> => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    if (!Number.isInteger(args.weekday) || args.weekday < 0 || args.weekday > 6) {
      throw new ConvexError("Choose a valid day of the week");
    }
    if (!Number.isInteger(args.localMinute) || args.localMinute < 0 || args.localMinute >= 1440) {
      throw new ConvexError("Choose a valid check-in time");
    }
    const target = args.weeklyDaysTarget;
    if (target !== undefined && (!Number.isInteger(target) || target < 1 || target > 7)) {
      throw new ConvexError("Choose between one and seven practice days per week");
    }
    const pausedUntil = args.pausedUntil;
    if (pausedUntil !== undefined && (!Number.isSafeInteger(pausedUntil) || pausedUntil > Date.UTC(9999, 11, 1))) {
      throw new ConvexError("Choose a valid pause end time");
    }
    const timeZone = assertTimeZone(args.timeZone);
    const now = Date.now();
    if (!learningProfile.budgetTimeZone) {
      await ctx.db.patch(learningProfile._id, { budgetTimeZone: timeZone });
    }

    const existing = await preferenceFor(ctx, args.learningProfileId);
    const values = { ...args, timeZone, weeklyDaysTarget: target, pausedUntil };
    if (existing && (Object.keys(values) as (keyof typeof values)[]).every((key) => existing[key] === values[key])) {
      return existing;
    }
    const updated = {
      ...values,
      revision: (existing?.revision ?? 0) + 1,
      nextDueAt: nextDueAt(values, now),
      updatedAt: now,
    };
    if (existing?.channel === "email") {
      const previousEmail = await ctx.db.query("checkInDeliveries")
        .withIndex("by_learningProfileId_and_localWeekKey_and_channel", (q) => q
          .eq("learningProfileId", existing.learningProfileId)
          .eq("localWeekKey", localWeekKey(now, existing.timeZone))
          .eq("channel", "email"))
        .unique();
      if (previousEmail?.providerId) {
        try {
          const providerId = previousEmail.providerId as EmailId;
          const status = await resend.status(ctx, providerId);
          if (status?.status === "waiting" || status?.status === "queued") {
            await resend.cancelEmail(ctx, providerId);
            await ctx.db.patch(previousEmail._id, { status: "skipped", updatedAt: now });
          }
        } catch {
          console.warn("Could not cancel a queued Teacher Agreement email");
        }
      }
    }
    if (existing) {
      await ctx.db.patch(existing._id, updated);
      return { ...existing, ...updated };
    }
    const id = await ctx.db.insert("checkInPreferences", { ...updated, createdAt: now });
    const created = await ctx.db.get(id);
    if (!created) throw new Error("Could not save check-in preference");
    return created;
  },
});

export const listInAppCheckIns = query({
  args: { learningProfileId: v.id("learningProfiles") },
  returns: v.array(inAppDeliveryValidator),
  handler: async (ctx, { learningProfileId }): Promise<Infer<typeof inAppDeliveryValidator>[]> => {
    await requireCompletedLearningProfile(ctx, learningProfileId);
    const now = Date.now();
    const earliestWeek = localWeekKey(now - 2 * WEEK_MS, "UTC");
    const recent = await ctx.db.query("checkInDeliveries")
      .withIndex("by_learningProfileId_and_localWeekKey_and_channel", (q) => q
        .eq("learningProfileId", learningProfileId)
        .gte("localWeekKey", earliestWeek))
      .order("desc")
      .take(10);
    return recent.filter((row) => row.channel === "in_app" && row.status === "sent" && row.createdAt >= now - 2 * WEEK_MS)
      .map((row) => ({ id: row._id, dueAt: row.dueAt, messagePreview: row.messagePreview ?? messagePreview }));
  },
});

export const dismissCheckIn = mutation({
  args: { deliveryId: v.id("checkInDeliveries") },
  returns: v.null(),
  handler: async (ctx, { deliveryId }): Promise<null> => {
    const delivery = await ctx.db.get(deliveryId);
    if (!delivery) throw new ConvexError("Check-in not found");
    await requireCompletedLearningProfile(ctx, delivery.learningProfileId);
    if (delivery.channel === "in_app" && delivery.status === "sent") {
      await ctx.db.patch(deliveryId, { status: "expired", updatedAt: Date.now() });
    }
    return null;
  },
});

async function eligibleExternalPreference(ctx: MutationCtx, delivery: Delivery, now: number) {
  const preference = await preferenceFor(ctx, delivery.learningProfileId);
  const eligible = preference?.enabled
    && preference.channel === delivery.channel
    && preference.revision === delivery.prefRevision
    && (preference.pausedUntil ?? 0) <= now
    && localWeekKey(now, preference.timeZone) === delivery.localWeekKey;
  if (!eligible) {
    await ctx.db.patch(delivery._id, { status: "skipped", updatedAt: now });
    return null;
  }
  const profile = await ctx.db.get(delivery.learningProfileId);
  if (profile?.setupStatus === "completed") return profile;
  await ctx.db.patch(delivery._id, { status: "skipped", updatedAt: now });
  return null;
}

async function queueEmail(ctx: MutationCtx, delivery: Delivery, now: number) {
  const profile = await eligibleExternalPreference(ctx, delivery, now);
  if (!profile) return;
  const user = await ctx.db.get(profile.userId);
  if (!user?.email) {
    await ctx.db.patch(delivery._id, { status: "skipped", updatedAt: now });
    return;
  }
  const attempt = delivery.attempt + 1;
  try {
    const providerId = await resend.sendEmail(ctx, {
      from: env.COACH_REMINDER_FROM_EMAIL,
      to: user.email,
      subject: "Your L2 check-in",
      text: delivery.messagePreview ?? messagePreview,
      headers: [{ name: "X-Entity-Ref-ID", value: String(delivery._id) }],
    });
    await ctx.db.patch(delivery._id, { status: "sent", providerId, attempt, updatedAt: now });
  } catch {
    await ctx.db.patch(delivery._id, {
      status: attempt >= 3 ? "failed" : "pending",
      nextAttemptAt: now + 5 * MINUTE_MS * attempt,
      attempt,
      updatedAt: now,
    });
  }
}

const pushTargetValidator = v.object({
  endpoint: v.string(),
  p256dh: v.string(),
  auth: v.string(),
  message: v.string(),
});

export const claimCheckInPush = internalMutation({
  args: { deliveryId: v.id("checkInDeliveries") },
  returns: v.union(v.null(), pushTargetValidator),
  handler: async (ctx, { deliveryId }): Promise<Infer<typeof pushTargetValidator> | null> => {
    const now = Date.now();
    const delivery = await ctx.db.get(deliveryId);
    if (!delivery || delivery.channel !== "push" || delivery.status !== "pending" || delivery.nextAttemptAt > now) return null;
    const profile = await eligibleExternalPreference(ctx, delivery, now);
    if (!profile) return null;
    const subscriptions = await ctx.db.query("pushSubscriptions")
      .withIndex("by_userId_and_enabled", (q) => q.eq("userId", profile.userId).eq("enabled", true))
      .order("desc")
      .take(10);
    const target = subscriptions.find((row) => row.expirationTime == null || row.expirationTime > now);
    if (!target || !env.WEB_PUSH_VAPID_PUBLIC_KEY || !env.WEB_PUSH_VAPID_PRIVATE_KEY || !env.WEB_PUSH_VAPID_SUBJECT) {
      await ctx.db.patch(deliveryId, { status: "skipped", updatedAt: now });
      return null;
    }
    const leaseUntil = now + PUSH_LEASE_MS;
    await ctx.db.patch(deliveryId, {
      status: "sending",
      attempt: delivery.attempt + 1,
      leaseUntil,
      nextAttemptAt: leaseUntil,
      updatedAt: now,
    });
    return {
      endpoint: target.endpoint,
      p256dh: target.p256dh,
      auth: target.auth,
      message: delivery.messagePreview ?? messagePreview,
    };
  },
});

export const finishCheckInPush = internalMutation({
  args: { deliveryId: v.id("checkInDeliveries"), sent: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { deliveryId, sent }): Promise<null> => {
    const delivery = await ctx.db.get(deliveryId);
    if (delivery?.channel === "push" && delivery.status === "sending") {
      await ctx.db.patch(deliveryId, { status: sent ? "sent" : "failed", leaseUntil: undefined, updatedAt: Date.now() });
    }
    return null;
  },
});

export const tick = internalMutation({
  args: {},
  returns: v.object({ released: v.number(), consumed: v.number(), created: v.number() }),
  handler: async (ctx): Promise<{ released: number; consumed: number; created: number }> => {
    const { released, consumed } = await ctx.runMutation(internal.domains.coach_access.interface.releaseExpired, {});
    const now = Date.now();
    const preferences = await ctx.db.query("checkInPreferences")
      .withIndex("by_enabled_and_nextDueAt", (q) => q.eq("enabled", true).lte("nextDueAt", now))
      .take(CHECK_IN_BATCH_SIZE);
    let created = 0;
    for (const preference of preferences) {
      await ctx.db.patch(preference._id, { nextDueAt: nextDueAt(preference, now), updatedAt: now });
      const week = localWeekKey(now, preference.timeZone);
      const dueAt = dueInWeek(week, preference);
      if (dueAt > now || dueAt < (preference.pausedUntil ?? 0)) continue;
      const existing = await ctx.db.query("checkInDeliveries")
        .withIndex("by_learningProfileId_and_localWeekKey_and_channel", (q) => q
          .eq("learningProfileId", preference.learningProfileId)
          .eq("localWeekKey", week))
        .first();
      if (existing) continue;
      const profile = await ctx.db.get(preference.learningProfileId);
      if (profile?.setupStatus !== "completed") continue;
      await ctx.db.insert("checkInDeliveries", {
        learningProfileId: preference.learningProfileId,
        localWeekKey: week,
        channel: preference.channel,
        prefRevision: preference.revision,
        dueAt,
        status: preference.channel === "in_app" ? "sent" : "pending",
        attempt: 0,
        nextAttemptAt: now,
        messagePreview,
        createdAt: now,
        updatedAt: now,
      });
      created += 1;
    }

    const pending = await ctx.db.query("checkInDeliveries")
      .withIndex("by_status_and_nextAttemptAt", (q) => q.eq("status", "pending").lte("nextAttemptAt", now))
      .take(EXTERNAL_BATCH_SIZE);
    for (const delivery of pending) {
      if (delivery.channel === "email") {
        await queueEmail(ctx, delivery, now);
      } else if (delivery.channel === "push") {
        await ctx.scheduler.runAfter(0, internal.domains.coach_access.reminder_actions_interface.deliverCheckInPush, {
          deliveryId: delivery._id,
        });
      }
    }
    const expiredPush = await ctx.db.query("checkInDeliveries")
      .withIndex("by_status_and_nextAttemptAt", (q) => q.eq("status", "sending").lte("nextAttemptAt", now))
      .take(EXTERNAL_BATCH_SIZE);
    for (const delivery of expiredPush) {
      // A push may have reached the device before the action stopped.
      await ctx.db.patch(delivery._id, { status: "failed", leaseUntil: undefined, updatedAt: now });
    }
    if (env.RESEND_API_KEY && now % (24 * 60 * MINUTE_MS) < 5 * MINUTE_MS) {
      await ctx.scheduler.runAfter(0, internal.domains.coach_access.reminders_interface.cleanupDeliveredEmails, {});
    }
    return { released, consumed, created };
  },
});
