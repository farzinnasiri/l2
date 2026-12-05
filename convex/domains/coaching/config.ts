import { COACH_STYLES, PROFICIENCY_LEVELS } from "../../../shared/learning-profile/profile_options";

export const COACHING_CONFIG = {
    debugMode: process.env.NODE_ENV === 'development',
    maxResponseTokens: 500,
};

export function getCoachStyleById(id: number) {
    return COACH_STYLES.find(p => p.id === id) || COACH_STYLES[0];
}

export function getProficiencyLevelById(id: number) {
    return PROFICIENCY_LEVELS.find(p => p.id === id) || PROFICIENCY_LEVELS[1];
}
