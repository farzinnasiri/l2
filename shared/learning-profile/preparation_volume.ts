import type { TrainingRhythm } from "./profile_options";

export type LearningProfilePreparationVolume = {
    termCount: number;
};

const VOLUME_BY_RHYTHM: Readonly<Record<TrainingRhythm, LearningProfilePreparationVolume>> = {
    pulse: { termCount: 25 },
    flow: { termCount: 40 },
    immersion: { termCount: 60 },
};

export function learningProfilePreparationVolume(
    trainingRhythm: TrainingRhythm,
): LearningProfilePreparationVolume {
    return VOLUME_BY_RHYTHM[trainingRhythm];
}
