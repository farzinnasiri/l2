export type StoryLength = "short" | "medium" | "long";

export interface StoryLengthConfig {
    label: string;
    paragraphRange: [number, number];
    wordCountRange: [number, number];
}

export const STORY_LENGTH_CONFIG: Record<StoryLength, StoryLengthConfig> = {
    short: {
        label: "Short",
        paragraphRange: [1, 2],
        wordCountRange: [70, 140],
    },
    medium: {
        label: "Medium",
        paragraphRange: [2, 3],
        wordCountRange: [140, 240],
    },
    long: {
        label: "Long",
        paragraphRange: [3, 5],
        wordCountRange: [220, 380],
    },
};

export const STORY_PIPELINE_CONFIG = {
    ideaTemperature: 1.2,
    draftTemperature: 1.0,
    tutorTemperature: 0.65,
    ideaRetryMax: 2,
    topicIdeaExplorationRatio: 0.35,
    vocabSeedsByLength: {
        short: 1,
        medium: 2,
        long: 3,
    } as Record<StoryLength, number>,
    lengthMixByLevel: {
        1: ["short", "short", "short", "medium", "short"],
        2: ["short", "short", "medium", "short", "medium"],
        3: ["short", "medium", "short", "medium", "medium"],
        4: ["short", "medium", "medium", "long", "medium"],
        5: ["medium", "medium", "long", "medium", "long"],
        6: ["medium", "long", "medium", "long", "long"],
    } as Record<number, StoryLength[]>,
    agents: {
        idea: "You are an idea generator for language-learning stories. Create concrete, fresh, non-repetitive premises anchored in the user's interests.",
        storyteller: "You are a storyteller. Write vivid, coherent, human stories with a clear arc and emotional movement. Prioritize story quality and voice.",
        tutor: "You are a language tutor and editor. Keep the same story events, but adapt language quality and difficulty to the learner level while preserving natural native flow.",
    },
} as const;

const seededRandom = (seed: string): number => {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
        hash = ((hash << 5) - hash) + seed.charCodeAt(i);
        hash |= 0;
    }
    return Math.abs(hash % 1000) / 1000;
};

const shuffleWithSeed = <T>(arr: T[], seed: string): T[] => {
    const result = [...arr];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(seededRandom(`${seed}-${i}`) * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
};

export const pickStoryLength = (
    proficiency: number,
    itemIndex: number,
    seed: string
): StoryLength => {
    const mix = STORY_PIPELINE_CONFIG.lengthMixByLevel[proficiency] || STORY_PIPELINE_CONFIG.lengthMixByLevel[3];
    const shuffled = shuffleWithSeed(mix, seed);
    return shuffled[itemIndex % shuffled.length];
};

export const getVocabSeedCountForLength = (length: StoryLength): number => {
    return STORY_PIPELINE_CONFIG.vocabSeedsByLength[length] || 2;
};
