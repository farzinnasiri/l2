import { ConvexError } from "convex/values";
import type { Doc } from "../../_generated/dataModel";
import { levelBandId, overallLevelScore, type LearnerLevel } from "../../../shared/learning-profile/learner_level";
import type { ProficiencyLevelId } from "../../../shared/learning-profile/proficiency";

type Profile = Doc<"learningProfiles">;

export const DEFAULT_COACH_STYLE = 1;

export function learnerBand(profile: { level?: LearnerLevel }): ProficiencyLevelId {
  return profile.level ? levelBandId(overallLevelScore(profile.level)) : 0;
}

export function readingBand(profile: { level: LearnerLevel }): ProficiencyLevelId {
  return levelBandId(profile.level.understanding);
}

export function learnerFacts(profile: Profile) {
  if (!profile.level || !profile.goal) throw new ConvexError("Complete this language setup first.");
  return {
    learningProfileId: profile._id,
    learningLanguage: profile.language,
    proficiencyLevel: learnerBand(profile),
    level: { understanding: profile.level.understanding, speaking: profile.level.speaking },
    interests: profile.interests ?? [],
    goal: profile.goal,
    coachStyle: profile.persona ?? DEFAULT_COACH_STYLE,
  };
}

export type LearnerFacts = ReturnType<typeof learnerFacts>;
