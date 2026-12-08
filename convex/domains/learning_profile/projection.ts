import type { Doc } from "../../_generated/dataModel";

export function learningProfileView(profile: Doc<"learningProfiles">) {
  return {
    learningProfileId: profile._id,
    learningLanguage: profile.language,
    proficiencyLevel: profile.proficiency ?? -1,
    interestAreas: profile.domains ?? [],
    interests: profile.interests ?? [],
    coachStyle: profile.persona ?? 0,
    languageArchetype: profile.languageArchetype ?? null,
    desiredLanguageSelf: profile.desiredLanguageSelf ?? { contexts: [], qualities: [] },
    trainingRhythm: profile.trainingRhythm ?? "flow" as const,
    exposureChannels: profile.exposureChannels ?? ["l2_only" as const],
    setupStatus: profile.setupStatus,
    commitmentCompleted: profile.commitmentCompleted ?? false,
    voice: profile.voice,
    speed: profile.speed,
    l2CheckIns: profile.l2CheckIns !== false,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}
