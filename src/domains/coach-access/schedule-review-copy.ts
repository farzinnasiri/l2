export type ScheduleSlot = {
  weekday: number;
  startMinute: number;
};

export type ScheduleRecommendation = {
  key: string;
  kind:
    | "repeated_reschedule"
    | "time_band_mismatch"
    | "slot_mismatch"
    | "late_arrival"
    | "appointment_load_mismatch";
  affectedSlots: ScheduleSlot[];
  suggestedSlots: ScheduleSlot[];
  currentSlots: ScheduleSlot[];
  proposedSlots: ScheduleSlot[];
  evidence: {
    attended: number;
    missed: number;
    observed: number;
    repeatedChanges: number;
    averageLateMinutes: number;
  };
};

const WEEKDAYS = [
  "",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export function timeBand(startMinute: number) {
  if (startMinute < 10 * 60) return "morning";
  if (startMinute < 13 * 60) return "noon";
  if (startMinute < 17 * 60) return "afternoon";
  if (startMinute < 20 * 60) return "evening";
  if (startMinute >= 23 * 60) return "late night";
  return "late";
}

function sentenceList(items: string[]) {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`;
}

function capitalizeSentence(value: string) {
  return `${value[0]?.toUpperCase() ?? ""}${value.slice(1)}`;
}

function dayNames(slots: ScheduleSlot[]) {
  return [...new Set(slots.map((slot) => WEEKDAYS[slot.weekday]))];
}

function allSameBand(slots: ScheduleSlot[]) {
  return slots.length > 0
    && slots.every((slot) => timeBand(slot.startMinute) === timeBand(slots[0].startMinute));
}

function suggestedTimingPhrase(slots: ScheduleSlot[]) {
  const bands = [
    ...new Set(
      [...slots]
        .sort((left, right) => left.startMinute - right.startMinute)
        .map((slot) => timeBand(slot.startMinute)),
    ),
  ];
  return bands.length === 1
    ? `the ${bands[0]}`
    : `${sentenceList(bands)} times`;
}

function affectedPhrase(recommendation: ScheduleRecommendation) {
  const affectedDays = dayNames(recommendation.affectedSlots);
  const allDays = new Set(recommendation.currentSlots.map((slot) => slot.weekday)).size
    === new Set(recommendation.affectedSlots.map((slot) => slot.weekday)).size;
  const sameBand = allSameBand(recommendation.affectedSlots);
  const band = sameBand ? timeBand(recommendation.affectedSlots[0].startMinute) : "";
  if (allDays && sameBand) return `your ${band} appointments`;
  if (sameBand) {
    return `${sentenceList(affectedDays)} ${band}${affectedDays.length > 1 ? " appointments" : " appointment"}`;
  }
  return `${sentenceList(affectedDays)}${recommendation.affectedSlots.length > 1 ? " appointments" : " appointment"}`;
}

function affectedTimingPhrase(recommendation: ScheduleRecommendation) {
  const affectedDays = dayNames(recommendation.affectedSlots);
  if (!allSameBand(recommendation.affectedSlots)) return affectedPhrase(recommendation);
  const band = timeBand(recommendation.affectedSlots[0].startMinute);
  const allDays = new Set(recommendation.currentSlots.map((slot) => slot.weekday)).size
    === new Set(recommendation.affectedSlots.map((slot) => slot.weekday)).size;
  if (allDays) return `your ${band} appointments`;
  if (affectedDays.length === 1) return `${affectedDays[0]} ${band}`;
  if (band === "noon" || band === "late") return affectedPhrase(recommendation);
  return `${sentenceList(affectedDays)} ${band}s`;
}

export function formatScheduleSlot(slot: ScheduleSlot) {
  return `${WEEKDAYS[slot.weekday]} ${timeBand(slot.startMinute)}`;
}

function named(name?: string | null) {
  return name ? `${name}, ` : "";
}

function distinctDays(slots: ScheduleSlot[]) {
  return new Set(slots.map((slot) => slot.weekday)).size;
}

function sameSlots(left: ScheduleSlot[], right: ScheduleSlot[]) {
  const rightKeys = new Set(right.map((slot) => `${slot.weekday}:${slot.startMinute}`));
  return left.length === right.length
    && left.every((slot) => rightKeys.has(`${slot.weekday}:${slot.startMinute}`));
}

function reintroducedMismatchSlots(
  recommendation: ScheduleRecommendation,
  selectedSlots: ScheduleSlot[],
) {
  if (recommendation.kind === "appointment_load_mismatch") {
    return [];
  }

  const selectedBands = new Set(
    selectedSlots.map((slot) => `${slot.weekday}:${timeBand(slot.startMinute)}`),
  );
  return recommendation.affectedSlots.filter(
    (slot) => selectedBands.has(`${slot.weekday}:${timeBand(slot.startMinute)}`),
  );
}

export function scheduleReviewCopy(
  recommendation: ScheduleRecommendation,
  learnerName?: string | null,
) {
  const affected = affectedPhrase(recommendation);
  const suggested = recommendation.suggestedSlots[0];
  const suggestedBand = suggested ? timeBand(suggested.startMinute) : "";
  const suggestedTiming = suggestedTimingPhrase(recommendation.suggestedSlots);
  const address = named(learnerName);

  if (recommendation.kind === "repeated_reschedule") {
    const from = formatScheduleSlot(recommendation.affectedSlots[0]);
    const to = formatScheduleSlot(recommendation.suggestedSlots[0]);
    const times = recommendation.evidence.repeatedChanges === 2
      ? "twice"
      : `${recommendation.evidence.repeatedChanges} times`;
    return {
      title: `${address}I noticed you keep moving ${from} to ${to}.`,
      body: `You made that change ${times}. I suggest we make ${to} the regular time.`,
    };
  }

  if (recommendation.kind === "appointment_load_mismatch") {
    const currentDays = distinctDays(recommendation.currentSlots);
    const suggestedDays = distinctDays(recommendation.proposedSlots);
    return {
      title: `${address}I think we may be planning too many days together right now.`,
      body: `You weren’t able to make ${recommendation.evidence.missed} of the last ${recommendation.evidence.observed} times we planned. I’d start with ${suggestedDays} days a week instead of ${currentDays}, keep the times that work for you, and see what happens next. Your Learning Plan stays as it is.`,
    };
  }

  if (recommendation.kind === "late_arrival") {
    return {
      title: `${address}I noticed you usually arrive after ${affected} starts.`,
      body: `You joined ${affected} about ${recommendation.evidence.averageLateMinutes} minutes after the start, more than once. I suggest we move it to the ${suggestedBand}.`,
    };
  }

  const missed = recommendation.evidence.missed;
  const observed = recommendation.evidence.observed;
  const timing = affectedTimingPhrase(recommendation);
  const singular = recommendation.affectedSlots.length === 1;
  const evidence = missed === observed
    ? `You missed all ${observed} of them.`
    : `You missed ${missed} of the last ${observed}.`;
  return {
    title: `${address}I noticed ${timing} ${singular ? "hasn’t" : "haven’t"} been working for you.`,
    body: `${evidence} I’d try moving ${singular ? "it" : "them"} to ${suggestedTiming}.`,
  };
}

export function scheduleCommitmentCopy(
  recommendation: ScheduleRecommendation,
  selectedDays: number,
) {
  const currentDays = distinctDays(recommendation.currentSlots);
  const suggestedDays = distinctDays(recommendation.proposedSlots);
  const loadMismatch = recommendation.kind === "appointment_load_mismatch";

  if (loadMismatch && selectedDays > suggestedDays) {
    return {
      expression: "sad" as const,
      title: `${selectedDays} days is more than I suggested.`,
      body: `I’d try ${suggestedDays} first. If that rhythm works, we can build from real evidence instead of asking too much at once.`,
    };
  }

  if (loadMismatch && selectedDays < suggestedDays) {
    return {
      expression: "wideEyed" as const,
      title: `${selectedDays} days is lighter than I suggested.`,
      body: `My recommendation was ${suggestedDays}. I can work with less if that is intentional.`,
    };
  }

  if (suggestedDays < currentDays) {
    return {
      expression: "thinking" as const,
      title: `I suggest going from ${currentDays} days to ${suggestedDays}.`,
      body: "I only want to make the week lighter. Your Learning Plan stays as it is.",
    };
  }

  if (selectedDays !== suggestedDays) {
    return {
      expression: "thinking" as const,
      title: `${selectedDays} days can work.`,
      body: `The number of days is not the issue. I only want us to avoid ${affectedTimingPhrase(recommendation)}.`,
    };
  }

  return {
    expression: "thinking" as const,
    title: `I suggest keeping this at ${suggestedDays} days.`,
    body: "The weekly load is not the problem. I’d change only the appointments that are not fitting.",
  };
}

export function scheduleCompletionCopy(
  recommendation: ScheduleRecommendation,
  selectedSlots: ScheduleSlot[],
  selectedDays: number,
  complete: boolean,
) {
  const suggestedDays = distinctDays(recommendation.proposedSlots);
  const affected = affectedTimingPhrase(recommendation);
  const multipleAffected = recommendation.affectedSlots.length > 1;
  const reintroduced = reintroducedMismatchSlots(recommendation, selectedSlots);
  if (!complete) {
    const selectedDayCount = distinctDays(selectedSlots);
    const remaining = Math.max(0, selectedDays - selectedDayCount);
    return {
      expression: "confused" as const,
      title: "I still need a few times.",
      body: `Choose ${remaining} more ${remaining === 1 ? "day" : "days"}, and I’ll keep what you already selected.`,
    };
  }

  if (reintroduced.length > 0) {
    const reintroducedTiming = affectedTimingPhrase({
      ...recommendation,
      affectedSlots: reintroduced,
    });
    return {
      expression: "sad" as const,
      title: `I’m worried ${reintroducedTiming} ${reintroduced.length > 1 ? "are" : "is"} back.`,
      body: "That brings back the same timing pattern I noticed.",
    };
  }

  if (recommendation.kind === "appointment_load_mismatch") {
    if (selectedDays > suggestedDays) {
      return {
        expression: "sad" as const,
        title: "I’m worried this is getting heavy again.",
        body: `I suggested ${suggestedDays} days as the next step, but this has ${selectedDays}. Let’s make the week lighter before we tune the exact times.`,
      };
    }
    if (selectedDays < suggestedDays) {
      return {
        expression: "wideEyed" as const,
        title: "This is lighter than I suggested.",
        body: `I suggested ${suggestedDays} days and you chose ${selectedDays}. I can work with that if it is deliberate.`,
      };
    }
    if (sameSlots(selectedSlots, recommendation.proposedSlots)) {
      return {
        expression: "happy" as const,
        title: "Yes, this is the lighter rhythm I had in mind.",
        body: `We’ll try ${suggestedDays} days together first and let what happens next guide us.`,
      };
    }
    return {
      expression: "playful" as const,
      title: `This still gives us ${suggestedDays} days together.`,
      body: "The exact days are yours to choose. What matters is making the week lighter first.",
    };
  }

  if (selectedDays < suggestedDays) {
    return {
      expression: "wideEyed" as const,
      title: "This is lighter than I suggested.",
      body: `I suggested ${suggestedDays} days and you chose ${selectedDays}. I can work with that if it is deliberate.`,
    };
  }

  if (sameSlots(selectedSlots, recommendation.proposedSlots)) {
    return {
      expression: "happy" as const,
      title: "Yes, this matches what I suggested.",
      body: "The problem appointments changed and the rest of your rhythm stayed intact.",
    };
  }

  return {
    expression: "playful" as const,
    title: "Your version still avoids the problem I found.",
    body: `${capitalizeSentence(affected)} ${multipleAffected ? "stay" : "stays"} out, so these changes work too.`,
  };
}

export function scheduleSummary(slots: ScheduleSlot[]) {
  return slots
    .map(formatScheduleSlot)
    .join(" · ");
}
