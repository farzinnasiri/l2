import type { Doc, Id } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import { addLocalDays } from "../../platform/time/local_calendar";
import { lockInDay, lockInDaysLeft } from "../../../shared/challenges/lock_in";
import { liveLearningPlanActivities } from "./activities";
import { activeAgreements, agreementStatusOn } from "./agreement";
import { agreementChallenge, metStepKeys, planForDate } from "./lock_in";

export async function practisedOn(ctx: QueryCtx, learningProfileId: Id<"learningProfiles">, localDate: string) {
  const plan = await planForDate(ctx, learningProfileId, localDate);
  if (!plan) return false;
  return (await liveLearningPlanActivities(ctx, plan._id)).some((activity) => activity.status === "completed");
}

export async function challengeStanding(ctx: QueryCtx, learningProfile: Pick<Doc<"learningProfiles">, "_id">, localDate: string) {
  for (const agreement of await activeAgreements(ctx, learningProfile._id)) {
    if (agreementStatusOn(agreement, localDate) !== "active") continue;
    const challenge = await agreementChallenge(ctx, agreement);
    if (!challenge) continue;
    const met = await metStepKeys(ctx, agreement, challenge);
    const { startsOn, deadline, title, dailyMinutes, verification } = agreement.terms;
    return {
      title,
      day: lockInDay(startsOn, localDate),
      days: lockInDay(startsOn, deadline),
      daysLeft: lockInDaysLeft(deadline, localDate),
      dailyMinutes,
      finalTestMet: met.has(verification.stepKey),
      startedBeforeToday: startsOn < localDate,
      practisedYesterday: await practisedOn(ctx, learningProfile._id, addLocalDays(localDate, -1)),
      practisedToday: await practisedOn(ctx, learningProfile._id, localDate),
    };
  }
  return null;
}

export type ChallengeStanding = NonNullable<Awaited<ReturnType<typeof challengeStanding>>>;
