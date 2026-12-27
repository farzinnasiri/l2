import type { ActivityFamily, LearningActivityLaunch } from "./model";
import type { LearningPlanState } from "./state";
import { dailyPace, type PriorityId } from "../../../shared/learning-profile/goal";
import { broadInterestIds, interestById, interestSubjects, subjectInSentence } from "../../../shared/learning-profile/interest_catalog";
import { buildPlannedRoleplayLaunch } from "../roleplay/planning";
import {
  learningActivityKey,
  type ActivityEvidenceLaunchKind,
} from "./activity_identity";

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
  contextFit: number;
  levelFit: number;
  variety: number;
  continuity: number;
  preferenceFit: number;
  preferenceUncertainty: number;
  coverageDebt: number;
};

function bounded(value: number) {
  return Math.max(0, Math.min(1, value));
}

const SERVES: Record<ActivityEvidenceLaunchKind, readonly PriorityId[]> = {
  practice: ["speaking", "understanding", "reading", "writing"],
  capture: ["speaking", "understanding", "reading", "writing"],
  challenge_exam: ["speaking", "understanding", "reading", "writing"],
  reading: ["reading"],
  reading_lab: ["reading"],
  roleplay: ["speaking", "understanding"],
  speaking: ["speaking", "understanding"],
  life: ["speaking", "understanding"],
  zone: ["writing", "understanding"],
  scene_description: ["speaking", "writing"],
  guided_learning: ["speaking", "grammar"],
  exposure: ["understanding"],
};

function goalFit(input: LearningPlanState, launchKind: ActivityEvidenceLaunchKind) {
  const { priorities } = input.goal;
  if (!priorities.length) return 0.85;
  return SERVES[launchKind].some((priority) => priorities.includes(priority)) ? 1 : 0.5;
}

function levelFit(level: number, launchKind: ActivityEvidenceLaunchKind) {
  if (level <= 2) {
    return ({
      practice: 1,
      reading: 0.85,
      reading_lab: 0.8,
      roleplay: 0.9,
      guided_learning: 0.85,
      scene_description: 0.95,
      capture: 1,
      exposure: 0.9,
      speaking: 0.95,
      challenge_exam: 1,
      life: 0.95,
      zone: 1,
    } satisfies Record<ActivityEvidenceLaunchKind, number>)[launchKind];
  }
  if (level >= 4) {
    return ({
      practice: 0.85,
      reading: 0.9,
      reading_lab: 1,
      roleplay: 1,
      guided_learning: 1,
      scene_description: 0.95,
      capture: 0.8,
      exposure: 0.9,
      speaking: 1,
      challenge_exam: 1,
      life: 0.95,
      zone: 0.95,
    } satisfies Record<ActivityEvidenceLaunchKind, number>)[launchKind];
  }
  return 0.95;
}

function common(
  input: LearningPlanState,
  activityId: string,
  family: ActivityFamily,
  launchKind: ActivityEvidenceLaunchKind,
) {
  const activityKey = learningActivityKey(family, launchKind);
  const preference = input.activityPreferences?.[activityKey];
  const repeated = input.recentActivityKeys?.includes(activityKey)
    ?? input.recentActivityIds.includes(activityId);
  const externalSupply = family === "input" && input.goal.passive.some((source) => source !== "people")
    || family === "production" && input.goal.passive.includes("people");
  return {
    contextFit: goalFit(input, launchKind),
    levelFit: levelFit(input.proficiencyLevel, launchKind),
    variety: repeated ? 0 : 1,
    continuity: externalSupply ? 0.45 : 1,
    preferenceFit: preference?.affinity ?? 0,
    preferenceUncertainty: preference?.uncertainty ?? 1,
    coverageDebt: (input.recentFamilyCompletions?.[family] ?? 0) > 0 ? 0 : 1,
  };
}

const SUBJECTS_FOR_EVERYONE = ["Daily life", "Local culture"];

function focus(input: LearningPlanState, turn: number) {
  const chosen = interestSubjects(input.interests);
  const subjects = chosen.length > 1 ? chosen : [...chosen, ...SUBJECTS_FOR_EVERYONE];
  const day = Math.round(Date.parse(`${input.localDate}T00:00:00Z`) / 86_400_000);
  const subject = subjects[(day + turn) % subjects.length];
  const interestAreaId = broadInterestIds(input.interests).find((id) =>
    interestById(id)?.label === subject || interestById(id)?.picks.some((pick) => pick.label === subject));
  return { interestAreaId, topic: subjectInSentence(subject) };
}

export function buildCandidates(input: LearningPlanState, options: {
  recovery: boolean;
  excludedActivityIds?: readonly string[];
}): ActivityCandidate[] {
  const candidates: ActivityCandidate[] = [];
  const selectedFocus = focus(input, 0);
  const deep = dailyPace(input.goal.minutesPerDay) === "deep";
  const practiceSize = deep && !options.recovery ? 10 : 5;
  const readingLength = options.recovery || input.proficiencyLevel <= 2
    ? "short"
    : deep
      ? "long"
      : "medium";
  const difficulty = options.recovery || input.proficiencyLevel <= 2
    ? "simple"
    : input.proficiencyLevel >= 4 && input.languageBattery >= 70
      ? "challenge"
      : "adaptive";
  const plannedRoleplay = buildPlannedRoleplayLaunch({
    seed: `${input.userId}:${input.learningLanguage}:${input.localDate}:planned-roleplay-v1`,
    interestAreaIds: broadInterestIds(input.interests),
    excludedActivityIds: [...input.recentActivityIds, ...(options.excludedActivityIds ?? [])],
    difficulty,
    pressure: difficulty === "simple" ? "gentle" : difficulty === "challenge" ? "chaotic" : "realistic",
    castMode: options.recovery ? "one" : deep ? "moving" : "multi",
  });

  const guided = input.guidedLearningRecommendation;
  if (guided) {
    const family: ActivityFamily = guided.retry
      ? "repair"
      : guided.selection.mode === "lesson"
        ? "input"
        : "production";
    const sessionLabel = guided.selection.mode === "lesson"
      ? "lesson"
      : guided.track === "communication"
        ? "communication practice"
        : `practice ${guided.selection.practiceSlotId?.split("practice-").at(-1) ?? ""}`.trim();
    const activityId = [
      "guided",
      guided.selection.topicId,
      guided.selection.mode,
      guided.selection.practiceSlotId ?? "whole-target",
    ].join(":");
    candidates.push({
      activityId,
      family,
      title: guided.retry
        ? `Continue: ${guided.target.label}`
        : guided.selection.mode === "lesson"
          ? `Learn: ${guided.target.label}`
          : `Practice: ${guided.target.label}`,
      detail: guided.retry
        ? `Return to the ${sessionLabel} and resolve the parts that still need independent use.`
        : guided.target.outcome,
      reasonCode: guided.retry
        ? "guided_learning_retry"
        : guided.track === "essentials"
          ? "guided_learning_next_essential"
          : "guided_learning_communication_coverage",
      launch: {
        kind: "guided_learning",
        target: guided.target,
        difficulty: "adaptive",
        selection: guided.selection,
      },
      availability: "coach_window",
      need: guided.retry ? 1 : 0.92,
      urgency: guided.retry ? 1 : 0.92,
      ...common(input, activityId, family, "guided_learning"),
    });
  }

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
      ...common(input, "capture_first_term", "capture", "capture"),
    });
  }

  if (input.totalTermCount > 0 && input.overdueTerms > 0) {
    candidates.push({
      activityId: "practice_overdue",
      family: "retrieval",
      title: input.overdueTerms === 1 ? "Review the word that’s due" : `Review ${Math.min(practiceSize, input.overdueTerms)} words that are due`,
      detail: "A quick recall round so they stick.",
      reasonCode: "terms_due",
      launch: { kind: "practice", mode: "smart", size: practiceSize, sessionPurpose: "Recover due vocabulary" },
      availability: "anytime",
      need: bounded(input.overdueTerms / practiceSize),
      urgency: 1,
      ...common(input, "practice_overdue", "retrieval", "practice"),
    });
  }

  if (input.hardTerms > 0) {
    candidates.push({
      activityId: "practice_hardest",
      family: "retrieval",
      title: "Practice the words you find hardest",
      detail: "Another go at the words that keep slipping.",
      reasonCode: "hard_terms",
      launch: { kind: "practice", mode: "hardest", size: practiceSize, sessionPurpose: "Repair difficult vocabulary" },
      availability: "anytime",
      need: bounded(input.hardTerms / practiceSize),
      urgency: 0.72,
      ...common(input, "practice_hardest", "retrieval", "practice"),
    });
  }

  if (input.freshTerms > 0) {
    candidates.push({
      activityId: "practice_newest",
      family: "retrieval",
      title: "Practice your newest words",
      detail: "Use them while you still remember where you found them.",
      reasonCode: "fresh_terms",
      launch: { kind: "practice", mode: "newest", size: practiceSize, sessionPurpose: "Stabilize recent vocabulary" },
      availability: "anytime",
      need: bounded(input.freshTerms / practiceSize),
      urgency: 0.68,
      ...common(input, "practice_newest", "retrieval", "practice"),
    });
  }

  for (const [activityId, subject, urgency] of [
    ["reading_goal_domain", selectedFocus, 0.7],
    ["reading_other_subject", focus(input, 1), 0.3],
  ] as const) {
    candidates.push({
      activityId,
      family: "input",
      title: `${readingLength === "long" ? "Read deeply" : "Read"} about ${subject.topic}`,
      detail: `Build comprehension through a ${difficulty} ${readingLength} reading.`,
      reasonCode: "input_range",
      launch: {
        kind: "reading_lab",
        format: input.proficiencyLevel <= 2 ? "dialogue" : "essay",
        topic: subject.topic,
        topicSource: subject.interestAreaId ? "interest" : "custom",
        interestAreaId: subject.interestAreaId,
        length: readingLength,
        difficulty,
      },
      availability: "coach_window",
      need: bounded((input.daysSinceInput ?? 5) / 5),
      urgency,
      ...common(input, activityId, "input", "reading_lab"),
    });
  }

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
    ...common(input, plannedRoleplay.activityId, "production", "roleplay"),
  });

  if ((input.speakingCapacitySeconds ?? 0) >= 180) {
    const speakingActivityId = `speak_${selectedFocus.interestAreaId ?? "daily_life"}`;
    candidates.push({
      activityId: speakingActivityId,
      family: "production",
      title: `Talk with L2 about ${selectedFocus.topic}`,
      detail: `Say what matters to you and work through one difficulty in a three-minute conversation.`,
      reasonCode: "production_gap",
      launch: {
        kind: "speaking",
        topic: selectedFocus.topic,
        communicationAim: `Express one idea about ${selectedFocus.topic} and get through one moment of difficulty.`,
        plannedSeconds: 180,
      },
      availability: "coach_window",
      need: bounded((input.daysSinceProduction ?? 7) / 7),
      urgency: 0.72,
      ...common(input, speakingActivityId, "production", "speaking"),
    });
  }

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
      complexity: options.recovery ? "focused" : deep ? "bustling" : "layered",
    },
    availability: "coach_window",
    need: bounded((input.daysSinceProduction ?? 7) / 7),
    urgency: 0.7,
    ...common(input, sceneDescriptionActivityId, "production", "scene_description"),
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
      ...common(input, "repair_recurring_issue", "repair", "guided_learning"),
    });
  }

  return candidates;
}
