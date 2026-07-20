import type { L2Expression } from "@/platform/sensory/model";

const DAILY_REVIEW_TARGET = 5;

export type HomeBriefState =
  | "getting_started"
  | "complete"
  | "making_progress"
  | "gentle_recovery"
  | "reading_ready"
  | "ready";

export type HomeBriefInput = {
  firstName: string | null;
  languageLabel: string;
  battery: number;
  todayActivity: {
    reviewedTerms: number;
    capturedTerms: number;
    completedPieces: number;
  };
  daysSinceActivity: number | null;
  termCount: number;
  activeVocabulary: number;
  completedPieces: number;
  unreadDelivered: number;
  localDateKey: string;
  localDay: number;
  localHour: number;
};

export type HomeBrief = {
  state: HomeBriefState;
  expression: L2Expression;
  headline: string;
  action: { label: string; href: string };
  isComplete: boolean;
};

function named(firstName: string | null, withName: (name: string) => string, withoutName: string) {
  return firstName ? withName(firstName) : withoutName;
}

function stableIndex(seed: string, length: number) {
  let hash = 0;
  for (const character of seed) hash = (hash * 31 + character.charCodeAt(0)) | 0;
  return Math.abs(hash) % length;
}

export function selectHomeGreeting(input: HomeBriefInput) {
  const greetings: string[] = [];
  const { firstName, localHour } = input;
  const timeOfDay = localHour < 12 ? "morning" : localHour < 18 ? "afternoon" : localHour < 21 ? "evening" : "night";
  const activeToday = input.todayActivity.reviewedTerms > 0
    || input.todayActivity.capturedTerms > 0
    || input.todayActivity.completedPieces > 0;

  if (timeOfDay === "morning") {
    greetings.push(
      named(firstName, (name) => `Heyyy, ${name}. Good morning ☀️`, "Heyyy. Good morning ☀️"),
      "Look at you, up with the verbs.",
      `Coffee and ${input.languageLabel} time? ☕`,
      named(firstName, (name) => `Morning, ${name}. You’re becoming a regular around here.`, "Morning. You’re becoming a regular around here."),
    );
  } else if (timeOfDay === "afternoon") {
    greetings.push(
      named(firstName, (name) => `Oh hey, ${name}. How’s the day treating you?`, "Oh hey. How’s the day treating you?"),
      "Look who dropped by.",
      `A little afternoon ${input.languageLabel}, huh?`,
    );
  } else if (timeOfDay === "evening") {
    greetings.push(named(firstName, (name) => `Evening, ${name} 🌙`, "Evening 🌙"));
  } else {
    greetings.push(
      "Hey, night owl 🦉",
      named(firstName, (name) => `Heyyy. ${name} the night owl returns.`, "Heyyy. The night owl returns."),
      "Welcome to the late-night language club.",
      "You again, night owl? I like it.",
    );
  }

  if (input.daysSinceActivity !== null && input.daysSinceActivity >= 14) {
    greetings.push(
      "Well, well, well… look who’s back.",
      "Hey, stranger. It’s genuinely good to see you.",
    );
  } else if (input.daysSinceActivity !== null && input.daysSinceActivity >= 3) {
    greetings.push(
      named(firstName, (name) => `Back at it, ${name}.`, "Back at it!"),
      named(firstName, (name) => `${name} returns!`, "Look who returns!"),
    );
  }

  if (activeToday) greetings.push("Back for more? I had a feeling.");

  if (input.battery >= 80) {
    greetings.push(named(firstName, (name) => `Fully charged and looking dangerous, ${name} ⚡`, "Fully charged and looking dangerous ⚡"));
  } else if (input.battery < 35) {
    greetings.push("Your language battery looks a little sleepy today. Relatable.");
  }

  if (input.localDay === 0 || input.localDay === 6) {
    greetings.push(named(firstName, (name) => `Weekend ${name} has entered the chat ✨`, "Weekend mode has entered the chat ✨"));
  }

  const contextSeed = [
    input.localDateKey,
    timeOfDay,
    firstName ?? "anonymous",
    input.languageLabel,
    input.battery,
    input.daysSinceActivity ?? "new",
    activeToday ? "active" : "resting",
  ].join("|");
  return greetings[stableIndex(contextSeed, greetings.length)];
}

export function buildHomeBrief(input: HomeBriefInput): HomeBrief {
  const headline = selectHomeGreeting(input);

  if (input.termCount === 0 && input.completedPieces === 0 && input.unreadDelivered === 0) {
    return {
      state: "getting_started",
      expression: "happy",
      headline,
      action: { label: "Start with L2", href: "/chat" },
      isComplete: false,
    };
  }

  const completedToday = input.todayActivity.completedPieces > 0
    || input.todayActivity.reviewedTerms >= DAILY_REVIEW_TARGET;

  if (completedToday) {
    const strongDay = input.todayActivity.completedPieces > 0
      && input.todayActivity.reviewedTerms >= DAILY_REVIEW_TARGET;
    return {
      state: "complete",
      expression: strongDay ? "excited" : "happy",
      headline,
      action: { label: "Explore if you want", href: "/feed" },
      isComplete: true,
    };
  }

  const hasStartedToday = input.todayActivity.reviewedTerms > 0
    || input.todayActivity.capturedTerms > 0
    || input.todayActivity.completedPieces > 0;

  if (hasStartedToday) {
    return {
      state: "making_progress",
      expression: "happy",
      headline,
      action: { label: "Finish with 5 phrases", href: "/practice?mode=smart&size=5" },
      isComplete: false,
    };
  }

  if (input.daysSinceActivity === null || input.daysSinceActivity >= 3 || input.battery < 35) {
    return {
      state: "gentle_recovery",
      expression: "neutral",
      headline,
      action: { label: "Warm up with 5 phrases", href: "/practice?mode=smart&size=5" },
      isComplete: false,
    };
  }

  if (input.unreadDelivered > 0) {
    return {
      state: "reading_ready",
      expression: "wideEyed",
      headline,
      action: { label: "Open today’s reading", href: "/feed" },
      isComplete: false,
    };
  }

  const isLate = input.localHour >= 21;
  return {
    state: "ready",
    expression: isLate ? "sleepy" : "neutral",
    headline,
    action: {
      label: isLate ? "Review 5 phrases" : "Start 5-phrase review",
      href: "/practice?mode=smart&size=5",
    },
    isComplete: false,
  };
}
