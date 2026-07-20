import type { Doc } from "../../../../convex/_generated/dataModel";
import type { Learner, LearningProfile } from "../model";

export function learnerFromDoc(account: Doc<"users">): Learner {
  return {
    displayName: account.displayName ?? "Learner",
    birthYear: account.birthYear ?? 2000,
    timezoneOffsetMinutes: account.timezoneOffsetMinutes,
    introWalkthroughStatus: account.introWalkthroughStatus,
  };
}

export function learningProfileFromDoc(
  profile: Doc<"learningProfiles">,
): LearningProfile {
  return {
    learningProfileId: profile._id,
    learningLanguage: profile.language,
    proficiencyLevel: profile.proficiency ?? 0,
    interestAreas: profile.domains ?? [],
    interests: profile.interests ?? [],
    coachStyle: profile.persona ?? 0,
    learningGoals: profile.learningGoals ?? [],
    trainingRhythm: profile.trainingRhythm ?? "flow",
    exposureChannels: profile.exposureChannels ?? ["l2_only"],
    setupStatus: profile.setupStatus,
    commitmentCompleted: profile.commitmentCompleted ?? false,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}
