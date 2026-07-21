export type ConsistencyMessageInput = {
  activeDaysThisWeek: number;
  battery: number;
  daysSinceActivity: number | null;
};

export type HomeGreetingInput = {
  firstName: string | null;
  languageLabel: string;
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

function named(firstName: string | null, withName: (name: string) => string, withoutName: string) {
  return firstName ? withName(firstName) : withoutName;
}

function stableIndex(seed: string, length: number) {
  let hash = 0;
  for (const character of seed) hash = (hash * 31 + character.charCodeAt(0)) | 0;
  return Math.abs(hash) % length;
}

export function selectHomeGreeting(input: HomeGreetingInput) {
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
