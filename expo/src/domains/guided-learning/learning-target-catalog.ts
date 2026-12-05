import type { LearningTarget, LearningTargetStrategy } from "@backend/domains/guided_learning/learning_target";

export type LearningTargetCategory = {
  id: string;
  label: string;
  description: string;
  strategy: LearningTargetStrategy;
  targets: LearningTarget[];
};

function target(
  categoryId: string,
  strategy: LearningTargetStrategy,
  id: string,
  label: string,
  outcome: string,
): LearningTarget {
  return { id, categoryId, strategy, label, outcome };
}

export const LEARNING_TARGET_CATEGORIES: LearningTargetCategory[] = [
  {
    id: "numbers",
    label: "Numbers & quantities",
    description: "Count, compare, measure, and understand spoken numbers.",
    strategy: "systems",
    targets: [
      target("numbers", "systems", "small_numbers", "Small numbers", "Understand and produce common numbers without translating first."),
      target("numbers", "systems", "two_digit_numbers", "Two-digit numbers", "Distinguish and say two-digit numbers accurately in varied contexts."),
      target("numbers", "systems", "large_numbers", "Large numbers", "Read, hear, and produce hundreds, thousands, and larger values."),
      target("numbers", "systems", "decimals_fractions_percentages", "Decimals, fractions & percentages", "Use decimals, fractions, and percentages when comparing real quantities."),
      target("numbers", "systems", "measurements_units", "Measurements & units", "Understand and express weight, distance, volume, and temperature."),
      target("numbers", "systems", "codes_and_digits", "Codes & digit strings", "Exchange phone numbers, addresses, booking codes, and other digit strings."),
    ],
  },
  {
    id: "money",
    label: "Money & transactions",
    description: "Handle prices, payments, discounts, and shared costs.",
    strategy: "systems",
    targets: [
      target("money", "systems", "prices_currency", "Prices & currency", "Understand and say prices naturally in the learning language."),
      target("money", "systems", "paying_and_change", "Paying & change", "Confirm totals, payment methods, and the change you receive."),
      target("money", "systems", "discounts_tax_tips", "Discounts, tax & tips", "Work out and discuss discounts, tax, service charges, and tips."),
      target("money", "systems", "splitting_bills", "Splitting a bill", "Explain clearly how a group should divide a shared bill."),
      target("money", "systems", "budgets_comparisons", "Budgets & comparisons", "Compare costs and explain what is affordable or better value."),
    ],
  },
  {
    id: "time",
    label: "Time & calendar",
    description: "Make time, dates, duration, and frequency feel automatic.",
    strategy: "systems",
    targets: [
      target("time", "systems", "clock_time", "Clock time", "Understand and say times in both casual and precise forms."),
      target("time", "systems", "dates_years", "Dates & years", "Understand and give dates and years without hesitation."),
      target("time", "systems", "schedules_duration", "Schedules & duration", "Discuss when something starts, ends, and how long it lasts."),
      target("time", "systems", "appointments_deadlines", "Appointments & deadlines", "Arrange, confirm, and move appointments or deadlines."),
      target("time", "systems", "frequency_routines", "Frequency & routines", "Describe how often and when recurring activities happen."),
    ],
  },
  {
    id: "timeframes",
    label: "Events across time",
    description: "Talk naturally about now, before, and what comes next.",
    strategy: "communication",
    targets: [
      target("timeframes", "communication", "talk_about_now", "Talk about now", "Describe what is happening and what is true at the moment."),
      target("timeframes", "communication", "tell_what_happened", "Tell what happened", "Describe a completed event clearly enough for someone to follow."),
      target("timeframes", "communication", "life_experience", "Talk about experience", "Discuss things you have or have not experienced and add useful detail."),
      target("timeframes", "communication", "plans_intentions", "Plans & intentions", "Explain plans, intentions, and arrangements naturally."),
      target("timeframes", "communication", "predictions_possibilities", "Predictions & possibilities", "Talk about likely, possible, and hypothetical future events."),
      target("timeframes", "communication", "sequence_events", "Sequence events", "Connect events using before, after, while, then, and eventually."),
    ],
  },
  {
    id: "description",
    label: "Describe & connect ideas",
    description: "Make descriptions, comparisons, and explanations clearer.",
    strategy: "communication",
    targets: [
      target("description", "communication", "describe_people_things", "Describe people & things", "Give useful descriptions that help another person identify or imagine something."),
      target("description", "communication", "compare_options", "Compare options", "Compare alternatives and explain meaningful differences."),
      target("description", "communication", "preferences_opinions", "Preferences & opinions", "State what you prefer or believe and support it briefly."),
      target("description", "communication", "reasons_results", "Reasons & results", "Connect causes, reasons, and consequences clearly."),
      target("description", "communication", "location_direction", "Location & direction", "Describe where something is and how to reach it."),
      target("description", "communication", "conditions_tradeoffs", "Conditions & trade-offs", "Explain what depends on what and weigh competing choices."),
    ],
  },
  {
    id: "interaction",
    label: "Handle the interaction",
    description: "Ask, clarify, repair, and stay socially natural.",
    strategy: "communication",
    targets: [
      target("interaction", "communication", "ask_questions", "Ask better questions", "Ask clear questions and useful follow-ups in natural word order."),
      target("interaction", "communication", "clarify_repeat", "Clarify & ask for repetition", "Recover when you miss something without abandoning the conversation."),
      target("interaction", "communication", "confirm_understanding", "Confirm understanding", "Check details and show what you understood without sounding mechanical."),
      target("interaction", "communication", "names_spelling_details", "Names, spelling & details", "Exchange names, spelling, addresses, and personal details reliably."),
      target("interaction", "communication", "requests_refusals", "Requests & refusals", "Ask for something or say no with an appropriate level of directness."),
      target("interaction", "communication", "agree_disagree", "Agree & disagree", "Agree, qualify, or push back without losing the conversational tone."),
    ],
  },
  {
    id: "extended",
    label: "Build a longer response",
    description: "Organize language beyond a single sentence.",
    strategy: "communication",
    targets: [
      target("extended", "communication", "tell_story", "Tell a short story", "Tell a coherent short story with a beginning, change, and outcome."),
      target("extended", "communication", "explain_process", "Explain a process", "Guide someone through a process in a clear sequence."),
      target("extended", "communication", "summarize", "Summarize the point", "Reduce a longer idea or event to its essential meaning."),
      target("extended", "communication", "give_instructions", "Give instructions", "Give ordered, actionable instructions and check they were understood."),
      target("extended", "communication", "hypothetical_situations", "Imagine what would happen", "Discuss unreal, hypothetical, and counterfactual situations."),
    ],
  },
];

export const DEFAULT_LEARNING_TARGET = LEARNING_TARGET_CATEGORIES[0].targets[0];

export function findLearningTarget(id: string) {
  return LEARNING_TARGET_CATEGORIES.flatMap((category) => category.targets).find((item) => item.id === id);
}

export function customLearningTarget(label: string): LearningTarget {
  const normalized = label.trim();
  return {
    id: "custom",
    categoryId: "custom",
    label: normalized,
    outcome: `Use ${normalized} accurately and naturally across more than one real context.`,
    strategy: "communication",
  };
}
