import type { L2Expression } from "@/types/l2-expression";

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
  localHour: number;
};

export type HomeBrief = {
  state: HomeBriefState;
  expression: L2Expression;
  headline: string;
  action: { label: string; href: string };
  isComplete: boolean;
};

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function buildHomeBrief(input: HomeBriefInput): HomeBrief {
  const salutation = input.firstName
    ? `${greeting(input.localHour)}, ${input.firstName}.`
    : `${greeting(input.localHour)}.`;

  if (input.termCount === 0 && input.completedPieces === 0 && input.unreadDelivered === 0) {
    return {
      state: "getting_started",
      expression: "happy",
      headline: `${salutation} Let’s find your first useful phrase.`,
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
      headline: "That’s enough for today.",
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
      headline: "You’ve already started. One small step will close the loop.",
      action: { label: "Finish with 5 phrases", href: "/practice?mode=smart&size=5" },
      isComplete: false,
    };
  }

  if (input.daysSinceActivity === null || input.daysSinceActivity >= 3 || input.battery < 35) {
    return {
      state: "gentle_recovery",
      expression: "neutral",
      headline: `${salutation} Let’s restart gently.`,
      action: { label: "Warm up with 5 phrases", href: "/practice?mode=smart&size=5" },
      isComplete: false,
    };
  }

  if (input.unreadDelivered > 0) {
    return {
      state: "reading_ready",
      expression: "wideEyed",
      headline: `${salutation} I found something worth reading.`,
      action: { label: "Open today’s reading", href: "/feed" },
      isComplete: false,
    };
  }

  const isLate = input.localHour >= 21;
  return {
    state: "ready",
    expression: isLate ? "sleepy" : "neutral",
    headline: isLate ? "One gentle review is enough tonight." : `${salutation} Your next step is ready.`,
    action: {
      label: isLate ? "Review 5 phrases" : "Start 5-phrase review",
      href: "/practice?mode=smart&size=5",
    },
    isComplete: false,
  };
}
