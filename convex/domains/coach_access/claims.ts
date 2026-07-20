import { ConvexError } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import { resolveCoachEntitlement } from "./policy";
import { coachCapabilityDefinition } from "./capabilities";
import type { CoachCapability } from "../../../src/domains/coach-access/model";

type Claim = Doc<"coachAccessClaims">;

function canonicalCapability(capability: Claim["capability"]): CoachCapability {
  return capability === "general_chat" ? "general_conversation" : capability;
}

async function restoreAiCharge(ctx: MutationCtx, claim: Claim, now: number) {
  if (!claim.aiKind || claim.aiReservationActive !== false) return;
  const profile = await ctx.db.get(claim.learningProfileId);
  if (!profile) throw new ConvexError("Learning profile not found");
  const usage = await ctx.db.query("aiUsage")
    .withIndex("by_userId_and_date_and_kind", (q) =>
      q.eq("userId", profile.userId).eq("date", claim.localDate).eq("kind", claim.aiKind!),
    )
    .unique();
  if (usage) {
    await ctx.db.patch(usage._id, { count: usage.count + 1, updatedAt: now });
  } else {
    await ctx.db.insert("aiUsage", {
      userId: profile.userId,
      date: claim.localDate,
      kind: claim.aiKind,
      count: 1,
      updatedAt: now,
    });
  }
}

async function refundAiCharge(ctx: MutationCtx, claim: Claim, now: number) {
  if (!claim.aiKind || claim.aiReservationActive !== true) return;
  const profile = await ctx.db.get(claim.learningProfileId);
  if (!profile) return;
  const usage = await ctx.db.query("aiUsage")
    .withIndex("by_userId_and_date_and_kind", (q) =>
      q.eq("userId", profile.userId).eq("date", claim.localDate).eq("kind", claim.aiKind!),
    )
    .unique();
  if (usage && usage.count > 0) {
    await ctx.db.patch(usage._id, {
      count: usage.count - 1,
      updatedAt: now,
    });
  }
}

async function applyConsumedAccounting(
  ctx: MutationCtx,
  claim: Claim,
  now: number,
) {
  if (claim.accessMode === "limited" && claim.capability === "general_chat") {
    const usage = await ctx.db.query("coachUsageDays")
      .withIndex("by_learningProfileId_and_localDate", (q) =>
        q.eq("learningProfileId", claim.learningProfileId).eq("localDate", claim.localDate),
      )
      .unique();
    if (usage) {
      await ctx.db.patch(usage._id, {
        limitedTurnsReserved: Math.max(0, usage.limitedTurnsReserved - 1),
        limitedTurnsUsed: usage.limitedTurnsUsed + 1,
        updatedAt: now,
      });
    }
    if (claim.generalChatSessionId) {
      const session = await ctx.db.get(claim.generalChatSessionId);
      if (session?.limitedAccessLocalDate === claim.localDate) {
        await ctx.db.patch(session._id, {
          limitedTurnsUsed: (session.limitedTurnsUsed ?? 0) + 1,
          updatedAt: now,
        });
      }
    }
  }

  if (claim.occurrenceId && claim.capability === "general_chat") {
    const appointment = await ctx.db.get(claim.occurrenceId);
    if (appointment && !appointment.freeConversationStartedAt) {
      const profile = await ctx.db.get(claim.learningProfileId);
      if (!profile) throw new ConvexError("Learning profile not found");
      const entitlement = await resolveCoachEntitlement(ctx, profile.userId);
      await ctx.db.patch(appointment._id, {
        freeConversationStartedAt: now,
        freeConversationEndsAt: Math.min(
          appointment.endAt,
          now + entitlement.settings.freeConversationMinutes * 60_000,
        ),
        updatedAt: now,
      });
    }
  }
}

async function restoreReleasedSessionAccounting(
  ctx: MutationCtx,
  claim: Claim,
  now: number,
) {
  if (
    claim.reservationReleasedAt === undefined
    || claim.accessMode !== "limited"
    || claim.capability !== "general_chat"
    || !claim.generalChatSessionId
  ) {
    return;
  }
  const [usage, session] = await Promise.all([
    ctx.db.query("coachUsageDays")
      .withIndex("by_learningProfileId_and_localDate", (q) =>
        q.eq("learningProfileId", claim.learningProfileId).eq("localDate", claim.localDate),
      )
      .unique(),
    ctx.db.get(claim.generalChatSessionId),
  ]);
  if (!usage || session?.limitedAccessLocalDate === claim.localDate) return;
  await ctx.db.patch(usage._id, {
    limitedSessionsUsed: (usage.limitedSessionsUsed ?? 0) + 1,
    updatedAt: now,
  });
  if (
    session
    && (!session.limitedAccessLocalDate || session.limitedAccessLocalDate < claim.localDate)
  ) {
    await ctx.db.patch(session._id, {
      limitedAccessLocalDate: claim.localDate,
      limitedTurnsUsed: 0,
      updatedAt: now,
    });
  }
}

export async function consumeCoachAccessClaim(
  ctx: MutationCtx,
  claim: Claim,
  now = Date.now(),
) {
  if (claim.status === "consumed") return;
  const definition = coachCapabilityDefinition(canonicalCapability(claim.capability));
  if (claim.status === "released") {
    throw new ConvexError("Coach access claim was released");
  }
  if (
    definition.resultPersistence === "required"
    && claim.status !== "result_persisted"
  ) {
    throw new ConvexError("Coach result was not persisted");
  }
  await restoreReleasedSessionAccounting(ctx, claim, now);
  await restoreAiCharge(ctx, claim, now);
  await applyConsumedAccounting(ctx, claim, now);
  await ctx.db.patch(claim._id, {
    status: "consumed",
    aiReservationActive: claim.aiKind ? true : undefined,
    reservationReleasedAt: undefined,
    updatedAt: now,
  });
}

export async function releaseCoachAccessClaim(
  ctx: MutationCtx,
  claim: Claim,
  now = Date.now(),
) {
  if (claim.status !== "reserved") return;
  await refundAiCharge(ctx, claim, now);
  if (claim.accessMode === "limited" && claim.capability === "general_chat") {
    const usage = await ctx.db.query("coachUsageDays")
      .withIndex("by_learningProfileId_and_localDate", (q) =>
        q.eq("learningProfileId", claim.learningProfileId).eq("localDate", claim.localDate),
      )
      .unique();
    if (usage && usage.limitedTurnsReserved > 0) {
      const patch: {
        limitedTurnsReserved: number;
        limitedSessionsUsed?: number;
        updatedAt: number;
      } = {
        limitedTurnsReserved: usage.limitedTurnsReserved - 1,
        updatedAt: now,
      };
      if (claim.generalChatSessionId) {
        const session = await ctx.db.get(claim.generalChatSessionId);
        const [reservedClaims, persistedClaims] = await Promise.all([
          ctx.db.query("coachAccessClaims")
            .withIndex("by_generalChatSessionId_and_localDate_and_status", (q) =>
              q.eq("generalChatSessionId", claim.generalChatSessionId)
                .eq("localDate", claim.localDate)
                .eq("status", "reserved"),
            )
            .take(2),
          ctx.db.query("coachAccessClaims")
            .withIndex("by_generalChatSessionId_and_localDate_and_status", (q) =>
              q.eq("generalChatSessionId", claim.generalChatSessionId)
                .eq("localDate", claim.localDate)
                .eq("status", "result_persisted"),
            )
            .take(2),
        ]);
        const anotherLiveClaim = [...reservedClaims, ...persistedClaims]
          .some((item) => item._id !== claim._id);
        if (
          session?.limitedAccessLocalDate === claim.localDate
          && (session.limitedTurnsUsed ?? 0) === 0
          && !anotherLiveClaim
        ) {
          patch.limitedSessionsUsed = Math.max(0, (usage.limitedSessionsUsed ?? 0) - 1);
          await ctx.db.patch(session._id, {
            limitedAccessLocalDate: undefined,
            limitedTurnsUsed: 0,
            updatedAt: now,
          });
        }
      }
      await ctx.db.patch(usage._id, patch);
    }
  }
  await ctx.db.patch(claim._id, {
    status: "released",
    aiReservationActive: claim.aiKind ? false : undefined,
    reservationReleasedAt: now,
    updatedAt: now,
  });
}

export async function markCoachResultPersisted(
  ctx: MutationCtx,
  claimId: Id<"coachAccessClaims"> | undefined,
  expected: {
    learningProfileId: Id<"learningProfiles">;
    capabilities: readonly CoachCapability[];
    accessKey: string;
  },
) {
  if (!claimId) return;
  const claim = await ctx.db.get(claimId);
  if (
    !claim
    || claim.learningProfileId !== expected.learningProfileId
    || !expected.capabilities.includes(canonicalCapability(claim.capability))
    || claim.accessKey !== expected.accessKey
  ) {
    throw new ConvexError("Coach access claim does not match this result");
  }
  if (claim.status === "consumed" || claim.status === "result_persisted") return;
  const now = Date.now();
  await ctx.db.patch(claim._id, {
    status: "result_persisted",
    resultPersistedAt: now,
    updatedAt: now,
  });
}
