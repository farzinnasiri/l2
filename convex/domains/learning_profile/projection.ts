import type { Doc } from "../../_generated/dataModel";
import { DEFAULT_COACH_STYLE, learnerBand } from "./learner";

export function learningProfileView(profile: Doc<"learningProfiles">) {
  return {
    learningProfileId: profile._id,
    learningLanguage: profile.language,
    proficiencyLevel: learnerBand(profile),
    level: profile.level
      ? { understanding: profile.level.understanding, speaking: profile.level.speaking, source: profile.level.source, measuredAt: profile.level.measuredAt }
      : null,
    interests: profile.interests ?? [],
    goal: profile.goal ?? null,
    coachStyle: profile.persona ?? DEFAULT_COACH_STYLE,
    setupStatus: profile.setupStatus,
    voice: profile.voice,
    speed: profile.speed,
    l2CheckIns: profile.l2CheckIns !== false,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}
