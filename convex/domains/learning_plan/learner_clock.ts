import { v } from "convex/values";
import { internalQuery } from "../../_generated/server";
import { coachAppointmentHistory } from "../coach_access/appointment_history";

/** The learner's time zone, so L2's chat replies know what time it is for them. */
export const getTimeZone = internalQuery({
  args: { learningProfileId: v.id("learningProfiles") },
  returns: v.string(),
  handler: async (ctx, args) => {
    const now = Date.now();
    const history = await coachAppointmentHistory(ctx, args.learningProfileId, {
      sinceAt: now - 28 * 86_400_000,
      now,
    });
    return history.timeZone;
  },
});
