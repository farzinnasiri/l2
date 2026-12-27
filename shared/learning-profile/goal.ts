import { overallLevelScore, type LearnerLevel } from "./learner_level";
import type { LanguageCode } from "./languages";

export const DESTINATIONS = [
  {
    id: "travel",
    label: "Get by on a trip",
    note: "Order, ask, find your way",
    phrase: "getting by on a trip",
    score: 250,
    guidance: "handling travel on their own: ordering, asking, directions, tickets, hotels, small problems and friendly small talk",
  },
  {
    id: "conversation",
    label: "Hold a conversation",
    note: "Talk with people about anything",
    phrase: "holding a conversation",
    score: 350,
    guidance: "real conversations: telling what happened, reacting, asking back, giving opinions, joking, and getting unstuck without switching to English",
  },
  {
    id: "living",
    label: "Live my life in it",
    note: "Work, friends, paperwork, jokes",
    phrase: "living your life in it",
    score: 450,
    guidance: "living in the language: work and meetings, friendships, appointments and paperwork, disagreement, humour and fast speech",
  },
  {
    id: "mastery",
    label: "Be fully myself in it",
    note: "Every nuance, in any room",
    phrase: "being fully yourself in it",
    score: 600,
    guidance: "full range: nuance, register, irony, idiom, argument and precision with any audience",
  },
] as const;

export type DestinationId = (typeof DESTINATIONS)[number]["id"];

export const PRIORITIES = [
  { id: "speaking", label: "Speaking", guidance: "speaking" },
  { id: "understanding", label: "Understanding people", guidance: "understanding people when they talk" },
  { id: "reading", label: "Reading", guidance: "reading" },
  { id: "writing", label: "Writing", guidance: "writing" },
  { id: "grammar", label: "Grammar rules", guidance: "knowing the grammar rules" },
] as const;

export type PriorityId = (typeof PRIORITIES)[number]["id"];

export const PASSIVE_SOURCES = [
  { id: "shows", label: "Films and series", guidance: "films and series" },
  { id: "audio", label: "Music and podcasts", guidance: "music and podcasts" },
  { id: "people", label: "People I know", guidance: "people they know" },
  { id: "around", label: "I live where it’s spoken", guidance: "daily life, because they live where it is spoken" },
] as const;

export type PassiveSourceId = (typeof PASSIVE_SOURCES)[number]["id"];

export type LearningGoal = {
  destination: DestinationId;
  priorities: PriorityId[];
  passive: PassiveSourceId[];
  months: number;
  minutesPerDay: number;
  startedOn: string;
  targetDate: string;
  startScore: number;
  targetScore: number;
};

export type GoalChoice = Pick<LearningGoal, "destination" | "priorities" | "passive" | "months">;

export const LONGEST_GOAL_MONTHS = 24;
const MOST_MINUTES_PER_DAY = 180;
const FEWEST_MINUTES_PER_DAY = 10;
const DAYS_PER_MONTH = 365.25 / 12;

const GUIDED_HOURS_TO_FINISH: readonly number[] = [0, 20, 90, 190, 370, 570, 780, 1100];
const SLOWER_LANGUAGE: Record<LanguageCode, number> = { it: 1, es: 1, fr: 1, de: 1.25 };

export function destinationById(id: DestinationId) {
  return DESTINATIONS.find((destination) => destination.id === id)!;
}

function guidedHoursAt(score: number) {
  const band = Math.min(6, Math.floor(score / 100));
  const from = GUIDED_HOURS_TO_FINISH[band];
  return from + (GUIDED_HOURS_TO_FINISH[band + 1] - from) * (score / 100 - band);
}

export function studyHoursBetween(from: number, to: number, language: LanguageCode) {
  return Math.max(0, guidedHoursAt(to) - guidedHoursAt(from)) * SLOWER_LANGUAGE[language];
}

export function destinationsAhead(level: LearnerLevel) {
  const score = overallLevelScore(level);
  return DESTINATIONS.filter((destination) => destination.id === "mastery" || destination.score > score + 20);
}

export function targetScoreFor(destination: DestinationId, startScore: number) {
  return Math.min(699, Math.max(destinationById(destination).score, startScore + 20));
}

export function minutesPerDayFor(hours: number, days: number) {
  const minutes = hours * 60 / Math.max(1, days);
  return Math.max(FEWEST_MINUTES_PER_DAY, Math.ceil(minutes / 5) * 5);
}

export function goalMinutesPerDay(input: { startScore: number; destination: DestinationId; months: number; language: LanguageCode }) {
  const hours = studyHoursBetween(input.startScore, targetScoreFor(input.destination, input.startScore), input.language);
  return minutesPerDayFor(hours, input.months * DAYS_PER_MONTH);
}

export function goalMonthRange(input: { startScore: number; destination: DestinationId; language: LanguageCode }) {
  let soonest = 1;
  while (soonest < LONGEST_GOAL_MONTHS && goalMinutesPerDay({ ...input, months: soonest }) > MOST_MINUTES_PER_DAY) soonest += 1;
  let latest = LONGEST_GOAL_MONTHS;
  while (latest > soonest + 2 && goalMinutesPerDay({ ...input, months: latest - 1 }) <= FEWEST_MINUTES_PER_DAY) latest -= 1;
  return { soonest, latest };
}

export function addMonths(localDate: string, months: number) {
  const [year, month, day] = localDate.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

export function learningGoal(choice: GoalChoice, input: { startScore: number; language: LanguageCode; today: string }): LearningGoal {
  const { soonest, latest } = goalMonthRange({ ...input, destination: choice.destination });
  const months = Math.min(latest, Math.max(soonest, Math.round(choice.months)));
  return {
    ...choice,
    months,
    minutesPerDay: goalMinutesPerDay({ ...input, ...choice, months }),
    startedOn: input.today,
    targetDate: addMonths(input.today, months),
    startScore: input.startScore,
    targetScore: targetScoreFor(choice.destination, input.startScore),
  };
}

function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function goalStanding(goal: LearningGoal, input: { score: number; language: LanguageCode; today: string }) {
  const daysLeft = daysBetween(input.today, goal.targetDate);
  const hoursLeft = studyHoursBetween(input.score, goal.targetScore, input.language);
  const hoursPlanned = studyHoursBetween(goal.startScore, goal.targetScore, input.language);
  const status = hoursLeft <= 0 ? "reached" as const
    : daysLeft <= 0 ? "date_passed" as const
      : hoursLeft > hoursPlanned * daysLeft / Math.max(1, daysBetween(goal.startedOn, goal.targetDate)) * 1.12 ? "behind" as const
        : "on_course" as const;
  return {
    status,
    daysLeft: Math.max(0, daysLeft),
    share: hoursPlanned ? Math.min(1, Math.max(0, 1 - hoursLeft / hoursPlanned)) : 1,
    minutesPerDayFromHere: daysLeft > 0 ? minutesPerDayFor(hoursLeft, daysLeft) : null,
  };
}

export type DailyPace = "light" | "steady" | "deep";

export function dailyPace(minutesPerDay: number): DailyPace {
  if (minutesPerDay <= 20) return "light";
  return minutesPerDay <= 60 ? "steady" : "deep";
}

const STARTER_TERMS: Record<DailyPace, number> = { light: 20, steady: 40, deep: 60 };

export function starterTermCount(minutesPerDay: number) {
  return STARTER_TERMS[dailyPace(minutesPerDay)];
}

export function minutesInWords(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest ? `${Math.floor(minutes / 60)} h ${rest} min` : `${minutes / 60} h`;
}

export function monthInWords(localDate: string) {
  return new Date(`${localDate}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}
