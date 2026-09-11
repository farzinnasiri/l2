import type { Doc } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import type { CoachSurfaceContextDraft, CoachSurfaceRef } from "../../../src/domains/l2-presence/model";
import { collectLearningPlanState } from "../learning_plan/evidence";
import { learningPlanActivitySummaryForDate } from "../learning_plan/overview";
import { validatedLocalDate } from "../../platform/time/local_calendar";
import { deriveLearningMeasures } from "../learner_state/snapshot";

type HomeSurfaceRef = Extract<CoachSurfaceRef, { kind: "home" }>;

export async function resolveChatHomeCoachContext(
  ctx: QueryCtx,
  learningProfile: Doc<"learningProfiles">,
  surface: HomeSurfaceRef,
): Promise<CoachSurfaceContextDraft> {
  const localDate = validatedLocalDate(surface.localDate, surface.timeZone, surface.now);
  const [state, activities] = await Promise.all([
    collectLearningPlanState(ctx, {
      userId: learningProfile.userId,
      learningProfileId: learningProfile._id,
      localDate,
      timeZone: surface.timeZone,
      now: surface.now,
    }),
    learningPlanActivitySummaryForDate(ctx, learningProfile._id, localDate),
  ]);
  const measures = deriveLearningMeasures(state);
  const activityFacts = activities.slice(0, 8).map((activity) => (
    `${activity.title}: ${activity.status.replaceAll("_", " ")} (${activity.availability ?? "coach_window"})`
  ));
  const learningFocuses = state.learningFocuses
    .filter((focus) => focus.count >= 2)
    .sort((left, right) => right.count - left.count)
    .slice(0, 3)
    .map((focus) => `${focus.title} (${focus.count} occurrences): ${focus.detail}`);

  return {
    kind: "home",
    label: "Home",
    facts: [
      `Learning language: ${learningProfile.language}; proficiency level: ${learningProfile.proficiency ?? 1}.`,
      `Language Battery: ${state.languageBattery}/100; ${state.daysSinceActivity === null ? "no recent meaningful activity" : `last meaningful activity ${state.daysSinceActivity} day(s) ago`}.`,
      `Learning Consistency: ${measures.consistency.score}/100 across ${measures.consistency.activeDays} active day(s) in the last 14 days.`,
      `Learner Momentum: ${measures.momentum.level.replaceAll("_", " ")}, ${measures.momentum.direction}.`,
      ...(activityFacts.length > 0
        ? activityFacts.map((activity) => `Today's activity — ${activity}`)
        : ["There is no active Learning Plan for today."]),
      ...(learningFocuses.length > 0
        ? learningFocuses.map((focus) => `Learning Focus — ${focus}`)
        : ["No current Learning Focus is recorded."]),
    ],
    transientState: [],
    material: [],
    omissions: activities.length > 8 ? [{
      code: "collection_truncated",
      message: `${activities.length - 8} additional activities were omitted.`,
    }] : [],
  };
}
