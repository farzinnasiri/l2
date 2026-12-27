import { proficiencyBand, type ProficiencyLevelId } from "./proficiency";

export const HIGHEST_LEVEL_SCORE = 699;

export type LearnerLevel = { understanding: number; speaking: number };

export function boundedLevelScore(score: number) {
  return Math.round(Math.min(HIGHEST_LEVEL_SCORE, Math.max(0, score)));
}

export function overallLevelScore(level: LearnerLevel) {
  return Math.round((level.understanding + level.speaking) / 2);
}

export function levelBandId(score: number) {
  return Math.floor(boundedLevelScore(score) / 100) as ProficiencyLevelId;
}

export function levelName(score: number) {
  const band = levelBandId(score);
  if (band === 0) return score < 34 ? "Starting from zero" : "First words";
  const within = boundedLevelScore(score) % 100;
  if (within < 34) return `Early ${proficiencyBand(band)}`;
  if (within < 67 || band === 6) return `Solid ${proficiencyBand(band)}`;
  return `Nearly ${proficiencyBand(band + 1)}`;
}

export function movedToOverall(level: LearnerLevel, overall: number): LearnerLevel {
  const difference = overall - overallLevelScore(level);
  return {
    understanding: boundedLevelScore(level.understanding + difference),
    speaking: boundedLevelScore(level.speaking + difference),
  };
}

export function levelInWords(level: LearnerLevel) {
  const overall = levelName(overallLevelScore(level));
  const gap = level.understanding - level.speaking;
  if (gap >= 40) return `${overall} overall. They understand more than they can say: understanding is ${levelName(level.understanding)}, speaking and writing are ${levelName(level.speaking)}`;
  if (gap <= -40) return `${overall} overall. They say more than they understand: speaking and writing are ${levelName(level.speaking)}, understanding is ${levelName(level.understanding)}`;
  return `${overall}, about the same in understanding and speaking`;
}
