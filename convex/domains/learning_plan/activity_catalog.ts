import type { ActivityFamily, LearningActivityLaunch } from "../../../src/domains/learning-plan/model";
import type { LearningPlanState } from "./state";
import { buildPlannedRoleplayLaunch } from "../roleplay/planning";

export type ActivityCandidate = {
  activityId: string;
  family: ActivityFamily;
  title: string;
  detail: string;
  reasonCode: string;
  launch: LearningActivityLaunch;
  availability: "anytime" | "coach_window";
  need: number;
  urgency: number;
  goalFit: number;
  levelFit: number;
  variety: number;
  continuity: number;
};

const DOMAIN_NAMES: Record<string, string> = {
  food_dining: "food and eating out",
  work_office: "work and office life",
  tech_software: "technology",
  social_life: "social life",
  travel_nav: "travel and navigation",
  news_events: "current events",
  psychology: "psychology",
  history: "history and society",
  philosophy: "philosophy and ideas",
  science: "science",
};

function bounded(value: number) {
  return Math.max(0, Math.min(1, value));
}

function common(input: LearningPlanState, activityId: string, family: ActivityFamily) {
  const repeated = input.recentActivityIds.includes(activityId);
  const externalSupply = family === "input" && input.exposureChannels.includes("media")
    || family === "production" && input.exposureChannels.includes("people");
  return {
    goalFit: input.learningGoals.length > 0 ? 1 : 0.45,
    levelFit: input.proficiencyLevel <= 2 ? 0.9 : 0.75,
    variety: repeated ? 0 : 1,
    continuity: externalSupply ? 0.45 : 1,
  };
}

function focus(input: LearningPlanState) {
  const interestAreaId = input.interestAreas[0];
  return {
    interestAreaId,
    topic: interestAreaId ? DOMAIN_NAMES[interestAreaId] ?? interestAreaId.replaceAll("_", " ") : "daily life",
  };
}

export function buildCandidates(input: LearningPlanState, options: {
  recovery: boolean;
  excludedActivityIds?: readonly string[];
}): ActivityCandidate[] {
  const candidates: ActivityCandidate[] = [];
  const selectedFocus = focus(input);
  const practiceSize = input.trainingRhythm === "immersion" && !options.recovery ? 10 : 5;
  const readingLength = options.recovery ? "short" : input.trainingRhythm === "immersion" ? "long" : "medium";
  const difficulty = options.recovery ? "simple" : input.languageBattery >= 70 ? "challenge" : "adaptive";
  const plannedRoleplay = buildPlannedRoleplayLaunch({
    seed: `${input.userId}:${input.learningLanguage}:${input.localDate}:planned-roleplay-v1`,
    interestAreaIds: input.interestAreas,
    excludedActivityIds: [...input.recentActivityIds, ...(options.excludedActivityIds ?? [])],
    difficulty,
    pressure: difficulty === "simple" ? "gentle" : difficulty === "challenge" ? "chaotic" : "realistic",
    castMode: options.recovery ? "one" : input.trainingRhythm === "immersion" ? "moving" : "multi",
  });

  if (input.totalTermCount === 0) {
    candidates.push({
      activityId: "capture_first_term",
      family: "capture",
      title: "Capture your first useful phrase",
      detail: `Start a working vocabulary for ${selectedFocus.topic}.`,
      reasonCode: "library_empty",
      launch: { kind: "capture", targetCount: 1, interestAreaId: selectedFocus.interestAreaId },
      availability: "anytime",
      need: 1,
      urgency: 1,
      ...common(input, "capture_first_term", "capture"),
    });
  }

  if (input.totalTermCount > 0 && input.overdueTerms > 0) {
    candidates.push({
      activityId: "practice_overdue",
      family: "retrieval",
      title: `Review ${Math.min(practiceSize, input.overdueTerms)} due terms`,
      detail: "Retrieve them before their memory trace cools.",
      reasonCode: "terms_due",
      launch: { kind: "practice", mode: "smart", size: practiceSize, sessionPurpose: "Recover due vocabulary" },
      availability: "anytime",
      need: bounded(input.overdueTerms / practiceSize),
      urgency: 1,
      ...common(input, "practice_overdue", "retrieval"),
    });
  }

  if (input.hardTerms > 0) {
    candidates.push({
      activityId: "practice_hardest",
      family: "retrieval",
      title: "Revisit your hardest terms",
      detail: "Repair vocabulary that has resisted earlier reviews.",
      reasonCode: "hard_terms",
      launch: { kind: "practice", mode: "hardest", size: practiceSize, sessionPurpose: "Repair difficult vocabulary" },
      availability: "anytime",
      need: bounded(input.hardTerms / practiceSize),
      urgency: 0.72,
      ...common(input, "practice_hardest", "retrieval"),
    });
  }

  if (input.freshTerms > 0) {
    candidates.push({
      activityId: "practice_newest",
      family: "retrieval",
      title: "Stabilize your newest terms",
      detail: "Use recent captures while their context is still fresh.",
      reasonCode: "fresh_terms",
      launch: { kind: "practice", mode: "newest", size: practiceSize, sessionPurpose: "Stabilize recent vocabulary" },
      availability: "anytime",
      need: bounded(input.freshTerms / practiceSize),
      urgency: 0.68,
      ...common(input, "practice_newest", "retrieval"),
    });
  }

  const unread = input.unreadReadings[0];
  if (unread) {
    candidates.push({
      activityId: "digest_unread",
      family: "input",
      title: `Read “${unread.title}”`,
      detail: "Close an open reading loop before adding more input.",
      reasonCode: "digest_waiting",
      launch: { kind: "reading", readingId: unread.id },
      availability: "anytime",
      need: bounded((input.daysSinceInput ?? 4) / 4),
      urgency: 0.9,
      ...common(input, "digest_unread", "input"),
    });
  }

  candidates.push({
    activityId: "reading_goal_domain",
    family: "input",
    title: `${readingLength === "long" ? "Read deeply" : "Read"} about ${selectedFocus.topic}`,
    detail: `Build comprehension through a ${difficulty} ${readingLength} reading.`,
    reasonCode: "input_range",
    launch: {
      kind: "reading_lab",
      format: input.proficiencyLevel <= 2 ? "dialogue" : "essay",
      topic: selectedFocus.topic,
      topicSource: selectedFocus.interestAreaId ? "interest" : "custom",
      interestAreaId: selectedFocus.interestAreaId,
      length: readingLength,
      difficulty,
    },
    availability: "coach_window",
    need: bounded((input.daysSinceInput ?? 5) / 5),
    urgency: input.unreadReadings.length ? 0.35 : 0.7,
    ...common(input, "reading_goal_domain", "input"),
  });

  candidates.push({
    activityId: plannedRoleplay.activityId,
    family: "production",
    title: plannedRoleplay.title,
    detail: plannedRoleplay.detail,
    reasonCode: "production_gap",
    launch: {
      kind: "roleplay",
      ...plannedRoleplay.launch,
    },
    availability: "coach_window",
    need: bounded((input.daysSinceProduction ?? 7) / 7),
    urgency: 0.7,
    ...common(input, plannedRoleplay.activityId, "production"),
  });

  const sceneDescriptionActivityId = `describe_scene_${selectedFocus.interestAreaId ?? "daily_life"}`;
  candidates.push({
    activityId: sceneDescriptionActivityId,
    family: "production",
    title: `Describe a scene about ${selectedFocus.topic}`,
    detail: "Turn visible details and relationships into natural sentences with L2.",
    reasonCode: "production_gap",
    launch: {
      kind: "scene_description",
      topic: selectedFocus.topic,
      difficulty,
      complexity: options.recovery ? "focused" : input.trainingRhythm === "immersion" ? "bustling" : "layered",
    },
    availability: "coach_window",
    need: bounded((input.daysSinceProduction ?? 7) / 7),
    urgency: 0.7,
    ...common(input, sceneDescriptionActivityId, "production"),
  });

  const recurring = input.learningFocuses.find((action) => action.count >= 2);
  if (recurring) {
    candidates.push({
      activityId: "repair_recurring_issue",
      family: "repair",
      title: recurring.title,
      detail: "Work through this recurring issue with L2, then use it independently.",
      reasonCode: "recurring_issue",
      launch: {
        kind: "guided_learning",
        target: {
          id: `recurring:${recurring.title.toLowerCase().replaceAll(/[^a-z0-9]+/g, "_").slice(0, 60)}`,
          categoryId: "communication",
          label: recurring.title,
          outcome: recurring.detail,
          strategy: "communication",
        },
        difficulty: "adaptive",
      },
      availability: "coach_window",
      need: bounded(recurring.count / 5),
      urgency: bounded(recurring.count / 4),
      ...common(input, "repair_recurring_issue", "repair"),
    });
  }

  return candidates;
}
