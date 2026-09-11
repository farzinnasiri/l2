import { v } from "convex/values";
import { FEATURES } from "../../../src/constants/features";
import { nextUnaddressedCommitment } from "../../../src/domains/learning-plan/commitment-follow-up";
import { notificationConsentForProfile } from "../coach_access/notification_consent";
import { addressedCommitmentIdsForPlan } from "./addressed_commitments";
import type { Id } from "../../_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  type MutationCtx,
  type QueryCtx,
} from "../../_generated/server";
import { emitSuccess } from "../../platform/observability/wide_events";
import { sendLearningPlanReminderEmail } from "../../platform/notifications/email";
import { localDateAt, localMinuteAt } from "../../platform/time/local_calendar";

const SEND_AFTER_LOCAL_MINUTE = 9 * 60;

const reminderKindValidator = v.union(v.literal("due"), v.literal("overdue"));
const sendDispositionValidator = v.union(
  v.literal("enqueued"),
  v.literal("already_enqueued"),
  v.literal("skipped"),
);

function emailRemindersAllowed(
  consent: Awaited<ReturnType<typeof notificationConsentForProfile>>,
  presentationNow: number,
) {
  return Boolean(
    consent?.notificationsEnabled &&
      consent.status === "active" &&
      localMinuteAt(presentationNow, consent.timeZone) >= SEND_AFTER_LOCAL_MINUTE,
  );
}

const candidateValidator = v.object({
  learningProfileId: v.id("learningProfiles"),
  goalId: v.string(),
  commitmentId: v.string(),
  targetDate: v.string(),
  kind: reminderKindValidator,
});

async function existingDelivery(
  ctx: QueryCtx | MutationCtx,
  input: {
    learningProfileId: Id<"learningProfiles">;
    commitmentId: string;
    targetDate: string;
    kind: "due" | "overdue";
  },
) {
  return await ctx.db
    .query("learningPlanReminderDeliveries")
    .withIndex(
      "by_learningProfileId_and_commitmentId_and_targetDate_and_kind",
      (q) =>
        q
          .eq("learningProfileId", input.learningProfileId)
          .eq("commitmentId", input.commitmentId)
          .eq("targetDate", input.targetDate)
          .eq("kind", input.kind),
    )
    .unique();
}

const due = internalQuery({
  args: {
    cursor: v.optional(v.string()),
    presentationNow: v.number(),
  },
  returns: v.object({
    items: v.array(candidateValidator),
    isDone: v.boolean(),
    continueCursor: v.string(),
  }),
  handler: async (ctx, args) => {
    if (!FEATURES.LEARNING_PLAN_FOLLOW_UP_ENABLED) {
      return { items: [], isDone: true, continueCursor: "" };
    }
    const page = await ctx.db
      .query("learningPlanAgreements")
      .paginate({ numItems: 50, cursor: args.cursor ?? null });
    const items: Array<{
      learningProfileId: (typeof page.page)[number]["learningProfileId"];
      goalId: string;
      commitmentId: string;
      targetDate: string;
      kind: "due" | "overdue";
    }> = [];

    for (const agreement of page.page) {
      if (!agreement.agreed) continue;
      const consent = await notificationConsentForProfile(
        ctx,
        agreement.learningProfileId,
      );
      if (!emailRemindersAllowed(consent, args.presentationNow)) continue;
      const addressed = await addressedCommitmentIdsForPlan(
        ctx,
        agreement.learningProfileId,
        agreement.agreed.commitments ?? [],
      );
      const commitment = nextUnaddressedCommitment(agreement.agreed, addressed);
      if (!commitment) continue;
      const localDate = localDateAt(args.presentationNow, consent!.timeZone);
      if (commitment.targetDate > localDate) continue;
      const kind = commitment.targetDate === localDate ? "due" : "overdue";
      if (
        await existingDelivery(ctx, {
          learningProfileId: agreement.learningProfileId,
          commitmentId: commitment.id,
          targetDate: commitment.targetDate,
          kind,
        })
      ) {
        continue;
      }
      items.push({
        learningProfileId: agreement.learningProfileId,
        goalId: commitment.goalId,
        commitmentId: commitment.id,
        targetDate: commitment.targetDate,
        kind,
      });
    }
    return {
      items,
      isDone: page.isDone,
      continueCursor: page.continueCursor,
    };
  },
});

const send = internalMutation({
  args: {
    ...candidateValidator.fields,
    presentationNow: v.number(),
  },
  returns: sendDispositionValidator,
  handler: async (ctx, args) => {
    if (!FEATURES.LEARNING_PLAN_FOLLOW_UP_ENABLED) return "skipped";
    const [agreement, consent, profile] = await Promise.all([
      ctx.db
        .query("learningPlanAgreements")
        .withIndex("by_learningProfileId", (q) =>
          q.eq("learningProfileId", args.learningProfileId),
        )
        .unique(),
      notificationConsentForProfile(ctx, args.learningProfileId),
      ctx.db.get(args.learningProfileId),
    ]);
    if (!agreement?.agreed || !profile || !emailRemindersAllowed(consent, args.presentationNow)) {
      return "skipped";
    }
    const addressed = await addressedCommitmentIdsForPlan(
      ctx,
      args.learningProfileId,
      agreement.agreed.commitments ?? [],
    );
    const commitment = nextUnaddressedCommitment(agreement.agreed, addressed);
    const localDate = localDateAt(args.presentationNow, consent!.timeZone);
    const kind = commitment?.targetDate === localDate ? "due" : "overdue";
    if (
      !commitment ||
      commitment.id !== args.commitmentId ||
      commitment.goalId !== args.goalId ||
      commitment.targetDate !== args.targetDate ||
      commitment.targetDate > localDate ||
      kind !== args.kind
    ) {
      return "skipped";
    }
    const existing = await existingDelivery(ctx, args);
    if (existing) return "already_enqueued";
    const user = await ctx.db.get(profile.userId);
    if (!user?.email) return "skipped";
    const resendEmailId = await sendLearningPlanReminderEmail(ctx, {
      learningProfileId: profile._id,
      recipient: user.email,
      kind: args.kind,
      displayName: user.displayName,
      language: profile.language,
      goalId: commitment.goalId,
      commitmentId: commitment.id,
      commitmentTitle: commitment.title,
      targetDate: commitment.targetDate,
    });
    await ctx.db.insert("learningPlanReminderDeliveries", {
      learningProfileId: profile._id,
      userId: profile.userId,
      commitmentId: commitment.id,
      goalId: commitment.goalId,
      targetDate: commitment.targetDate,
      kind: args.kind,
      recipient: user.email,
      resendEmailId,
      createdAt: Date.now(),
    });
    await emitSuccess(
      ctx,
      "learning_plan_reminder_email",
      String(profile.userId),
      {
        "learning_profile.id": String(profile._id),
        "plan.goal_id": commitment.goalId,
        "plan.commitment_id": commitment.id,
        "plan.commitment_target_date": commitment.targetDate,
        "plan.reminder_kind": args.kind,
      },
    );
    return "enqueued";
  },
});

export { due, send };
