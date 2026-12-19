import type { Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { resolveCoachEntitlement } from "../coach_access/policy";

const DAILY_LIMITS = { zone_writer: 120, zone_reply: 80 } as const;
type ZoneAiKind = keyof typeof DAILY_LIMITS;

function usageDate(now: number) {
  return new Date(now).toISOString().slice(0, 10);
}

async function usedToday(ctx: Pick<QueryCtx, "db">, userId: Id<"users">, kind: ZoneAiKind, now: number) {
  return await ctx.db.query("aiUsage")
    .withIndex("by_userId_and_date_and_kind", (q) => q.eq("userId", userId).eq("date", usageDate(now)).eq("kind", kind))
    .unique();
}

export async function zoneAiAvailable(ctx: MutationCtx, userId: Id<"users">, kind: ZoneAiKind, now: number) {
  const [usage, entitlement] = await Promise.all([usedToday(ctx, userId, kind, now), resolveCoachEntitlement(ctx, userId)]);
  return entitlement.unrestrictedAll || (usage?.count ?? 0) < DAILY_LIMITS[kind];
}

export async function takeZoneAi(ctx: MutationCtx, userId: Id<"users">, kind: ZoneAiKind, now: number) {
  if (!await zoneAiAvailable(ctx, userId, kind, now)) return false;
  const usage = await usedToday(ctx, userId, kind, now);
  if (usage) await ctx.db.patch(usage._id, { count: usage.count + 1, updatedAt: now });
  else await ctx.db.insert("aiUsage", { userId, date: usageDate(now), kind, count: 1, updatedAt: now });
  return true;
}
