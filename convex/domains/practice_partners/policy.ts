import type { Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";

const KINDS = ["buddy", "romantic", "colleague"] as const;
const DAYS_PER_UNLOCK = 30;
const ACTIVE_DAYS_PER_UNLOCK = 10;
type ReadCtx = QueryCtx | MutationCtx;

function calendarDate(timestamp: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date(timestamp));
  const part = (type: string) => parts.find((item) => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function addCalendarDays(date: string, days: number) {
  const next = new Date(`${date}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

export async function partnerEligibility(ctx: ReadCtx, userId: Id<"users">, now: number) {
  const partners = await ctx.db.query("partners")
    .withIndex("by_userId_and_createdAt", (q) => q.eq("userId", userId)).collect();
  const usedKinds = new Set(partners.map((partner) => partner.kind));
  const remainingKinds = KINDS.filter((kind) => !usedKinds.has(kind));
  if (partners.length === 0) return { partners, remainingKinds, unlocked: true, activeDays: 0, requiredDays: 0, unlockDate: null };
  if (partners.length >= 3) return { partners, remainingKinds, unlocked: false, activeDays: 0, requiredDays: 0, unlockDate: null };

  const prior = partners[partners.length - 1];
  const startDate = calendarDate(prior.createdAt, prior.timeZone);
  const unlockDate = addCalendarDays(startDate, DAYS_PER_UNLOCK);
  const today = calendarDate(now, prior.timeZone);
  const profiles = await ctx.db.query("learningProfiles")
    .withIndex("by_userId_and_updatedAt", (q) => q.eq("userId", userId)).collect();
  const evidence = await Promise.all(profiles.map((profile) => ctx.db.query("activityEvidence")
    .withIndex("by_learningProfileId_and_occurredAt", (q) => q.eq("learningProfileId", profile._id).gte("occurredAt", prior.createdAt)).collect()));
  const activeDates = new Set(evidence.flat()
    .filter((entry) => entry.credits > 0 && entry.occurredAt <= now)
    .map((entry) => calendarDate(entry.occurredAt, prior.timeZone)));
  return { partners, remainingKinds, unlocked: today >= unlockDate && activeDates.size >= ACTIVE_DAYS_PER_UNLOCK,
    activeDays: activeDates.size, requiredDays: ACTIVE_DAYS_PER_UNLOCK, unlockDate };
}

export function validTimeZone(value: string) {
  try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; }
  catch { return false; }
}
