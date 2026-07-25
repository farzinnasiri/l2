import type { TrainingRhythm } from "@/domains/learning-profile/model";

export type LearningProfilePreparationVolume = {
    termCount: number;
    readingCount: number;
};

const VOLUME_BY_RHYTHM: Readonly<Record<TrainingRhythm, LearningProfilePreparationVolume>> = {
    pulse: { termCount: 25, readingCount: 1 },
    flow: { termCount: 40, readingCount: 2 },
    immersion: { termCount: 60, readingCount: 3 },
};

export function learningProfilePreparationVolume(
    trainingRhythm: TrainingRhythm,
): LearningProfilePreparationVolume {
    return VOLUME_BY_RHYTHM[trainingRhythm];
}
