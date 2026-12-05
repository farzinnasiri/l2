import { v } from "convex/values";
import { internalQuery } from "../../_generated/server";
import { addLocalDays, isoWeekday, localDateAt } from "../../platform/time/local_calendar";
import { learnerTimeZone } from "../learning_profile/clock";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { completedLearningActivitiesSince } from "../learning_plan/completed_activities";
import { listLearningFocuses } from "../learning_plan/learning_focus";

const get = internalQuery({
  args: { learningProfileId: v.id("learningProfiles") },
  returns: v.object({
    completedThisWeek: v.number(),
    learningFocuses: v.array(v.object({ title: v.string(), count: v.number() })),
  }),
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const now = Date.now();
    const timeZone = learnerTimeZone(learningProfile);
    const today = localDateAt(now, timeZone);
    const weekStart = addLocalDays(today, 1 - isoWeekday(today));
    const [completed, focuses] = await Promise.all([
      completedLearningActivitiesSince(ctx, args.learningProfileId, now - 8 * 86_400_000),
      listLearningFocuses(ctx, args.learningProfileId),
    ]);
    return {
      completedThisWeek: completed.filter((item) => localDateAt(item.completedAt, timeZone) >= weekStart).length,
      learningFocuses: focuses.slice(0, 5).map((focus) => ({ title: focus.title, count: focus.count })),
    };
  },
});

export { get };
