import { v } from "convex/values";
import type { Doc } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import { localDateAt, nextLocalMidnight } from "../../platform/time/local_calendar";

type Profile = Pick<Doc<"learningProfiles">, "budgetTimeZone" | "learnerDay">;

/**
 * Installed apps still send their device date and time zone. The server ignores
 * them and uses the learner day; drop these after one release.
 */
export const legacyClientClockArgs = {
  localDate: v.optional(v.string()),
  timeZone: v.optional(v.string()),
};

export type LearnerDay = { localDate: string; timeZone: string; endsAt: number };

export function learnerTimeZone(profile: Pick<Doc<"learningProfiles">, "budgetTimeZone">) {
  return profile.budgetTimeZone ?? "UTC";
}

function dayAt(now: number, timeZone: string) {
  return { localDate: localDateAt(now, timeZone), endsAt: nextLocalMidnight(now, timeZone) };
}

/**
 * The learner's current day as queries see it. Queries read the stored day so
 * they re-run when the cron advances it. A day that has already ended, or a
 * profile with none yet, gives today's.
 */
export function learnerDay(profile: Profile, now = Date.now()): LearnerDay {
  const timeZone = learnerTimeZone(profile);
  const stored = profile.learnerDay;
  return { ...(stored && stored.endsAt > now ? stored : dayAt(now, timeZone)), timeZone };
}

/** The learner's current day for a write; it advances the stored day when that has ended. */
export async function advanceLearnerDay(
  ctx: MutationCtx,
  profile: Doc<"learningProfiles">,
  now = Date.now(),
): Promise<LearnerDay> {
  const timeZone = learnerTimeZone(profile);
  const current = dayAt(now, timeZone);
  const stored = profile.learnerDay;
  if (stored?.localDate !== current.localDate || stored.endsAt !== current.endsAt) {
    await ctx.db.patch(profile._id, { learnerDay: current });
  }
  return { ...current, timeZone };
}
