import type { ChatHomeGreetingCopyId } from "@/domains/coaching/chat-home-greeting-copy";
import type { LanguageCode } from "@/domains/learning-profile/languages";

export type ConsistencyMessageInput = {
  activeDaysThisWeek: number;
  battery: number;
  daysSinceActivity: number | null;
};

export type HomeGreetingInput = {
  firstName: string | null;
  language: LanguageCode;
  battery: number;
  todayActivity: {
    reviewedTerms: number;
    capturedTerms: number;
    completedPieces: number;
  };
  daysSinceActivity: number | null;
  localDateKey: string;
  localDay: number;
  localHour: number;
};

export type HomeCompanionStateInput = {
  battery: number;
  todayActivity: HomeGreetingInput["todayActivity"];
  daysSinceActivity: number | null;
  termCount: number;
  completedPieces: number;
  unreadDelivered: number;
  localHour: number;
};

function named(firstName: string | null, withNameId: ChatHomeGreetingCopyId, withoutNameId: ChatHomeGreetingCopyId) {
  return firstName ? withNameId : withoutNameId;
}

function stableIndex(seed: string, length: number) {
  let hash = 0;
  for (const character of seed) hash = (hash * 31 + character.charCodeAt(0)) | 0;
  return Math.abs(hash) % length;
}

export type HomeGreetingSelection = {
  copyId: ChatHomeGreetingCopyId;
  name: string | null;
  language: LanguageCode;
};

/**
 * Picks a greeting variant deterministically from the day's context. Returns
 * a phrase id plus its substitution values rather than a rendered string —
 * the caller resolves the id through the adaptive-copy registry (English or
 * the learner's target language, depending on level) and fills `{name}`/
 * `{lang}` in afterward, so the same variant pool works in every language.
 */
export function selectHomeGreeting(input: HomeGreetingInput): HomeGreetingSelection {
  const greetings: ChatHomeGreetingCopyId[] = [];
  const { firstName, localHour } = input;
  const timeOfDay = localHour < 12 ? "morning" : localHour < 18 ? "afternoon" : localHour < 21 ? "evening" : "night";
  const activeToday = input.todayActivity.reviewedTerms > 0
    || input.todayActivity.capturedTerms > 0
    || input.todayActivity.completedPieces > 0;

  if (timeOfDay === "morning") {
    greetings.push(
      named(firstName, "greeting.morning.heyyyNamed", "greeting.morning.heyyyAnon"),
      "greeting.morning.upWithVerbs",
      "greeting.morning.coffeeTime",
      named(firstName, "greeting.morning.regularNamed", "greeting.morning.regularAnon"),
    );
  } else if (timeOfDay === "afternoon") {
    greetings.push(
      named(firstName, "greeting.afternoon.ohHeyNamed", "greeting.afternoon.ohHeyAnon"),
      "greeting.afternoon.droppedBy",
      "greeting.afternoon.littleLang",
    );
  } else if (timeOfDay === "evening") {
    greetings.push(named(firstName, "greeting.evening.named", "greeting.evening.anon"));
  } else {
    greetings.push(
      "greeting.night.owl",
      named(firstName, "greeting.night.returnsNamed", "greeting.night.returnsAnon"),
      "greeting.night.lateNightClub",
      "greeting.night.likeIt",
    );
  }

  if (input.daysSinceActivity !== null && input.daysSinceActivity >= 14) {
    greetings.push(
      "greeting.return.wellWellWell",
      "greeting.return.stranger",
    );
  } else if (input.daysSinceActivity !== null && input.daysSinceActivity >= 3) {
    greetings.push(
      named(firstName, "greeting.return.backAtItNamed", "greeting.return.backAtItAnon"),
      named(firstName, "greeting.return.returnsNamed", "greeting.return.returnsAnon"),
    );
  }

  if (activeToday) greetings.push("greeting.activeToday.backForMore");

  if (input.battery >= 80) {
    greetings.push(named(firstName, "greeting.battery.chargedNamed", "greeting.battery.chargedAnon"));
  } else if (input.battery < 35 && input.daysSinceActivity !== null) {
    // A newcomer has no history to be "sleepy" about.
    greetings.push("greeting.battery.sleepy");
  }

  if (input.localDay === 0 || input.localDay === 6) {
    greetings.push(named(firstName, "greeting.weekend.namedMode", "greeting.weekend.anonMode"));
  }

  const contextSeed = [
    input.localDateKey,
    timeOfDay,
    firstName ?? "anonymous",
    input.language,
    input.battery,
    input.daysSinceActivity ?? "new",
    activeToday ? "active" : "resting",
  ].join("|");
  return {
    copyId: greetings[stableIndex(contextSeed, greetings.length)],
    name: firstName,
    language: input.language,
  };
}

export function selectHomeCompanionExpression(input: HomeCompanionStateInput) {
  if (input.termCount === 0 && input.completedPieces === 0 && input.unreadDelivered === 0) {
    return "happy";
  }

  const completedToday = input.todayActivity.completedPieces > 0
    || input.todayActivity.reviewedTerms >= 5;
  if (completedToday) {
    const strongDay = input.todayActivity.completedPieces > 0
      && input.todayActivity.reviewedTerms >= 5;
    return strongDay ? "excited" : "happy";
  }

  const hasStartedToday = input.todayActivity.reviewedTerms > 0
    || input.todayActivity.capturedTerms > 0
    || input.todayActivity.completedPieces > 0;
  if (hasStartedToday) return "happy";

  if (input.daysSinceActivity === null || input.daysSinceActivity >= 3 || input.battery < 35) {
    return "neutral";
  }

  if (input.unreadDelivered > 0) return "wideEyed";
  return input.localHour >= 21 ? "sleepy" : "neutral";
}

export function selectConsistencyMessage(input: ConsistencyMessageInput) {
  if (input.activeDaysThisWeek >= 6) return "You’ve kept me busy all week. I like this rhythm.";
  if (input.activeDaysThisWeek >= 4) return `We’ve met ${input.activeDaysThisWeek} days this week. That’s real momentum.`;
  if (input.activeDaysThisWeek >= 2) return `I’ve seen you ${input.activeDaysThisWeek} days this week. Let’s keep the thread alive.`;
  if (input.activeDaysThisWeek === 1) return "I saw you show up this week. One more visit and we have a rhythm.";
  if (input.daysSinceActivity !== null && input.daysSinceActivity >= 7) return "I kept your place. A small session is enough to start again.";
  if (input.battery < 35) return "I’m a little sleepy too. Five useful minutes will wake us both up.";
  return "Nothing to protect yet. Let’s make today the first square.";
}
