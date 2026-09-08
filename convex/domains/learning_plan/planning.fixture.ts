import type {
  PlanningDraft,
  PlanningReply,
} from "../../../src/domains/learning-plan/planning-draft";

export function coordinatedPlan(): PlanningDraft {
  return {
    title: "Work and friendship in Italian",
    weeklyMinutes: 60,
    weeklyRhythm: "Three short attempts each week",
    goals: [
      {
        id: "work",
        title: "Handle work meetings",
        priority: "focus",
        reason: "Presentation in three weeks",
        targetDate: "2026-09-26",
        proof: "Answer two unprepared questions after the presentation",
        revisitWhen: "After the presentation",
        supportsGoalIds: [],
      },
      {
        id: "friends",
        title: "Make Italian friends",
        priority: "maintain",
        reason: "Keep social conversation moving",
        targetDate: null,
        proof: "Join a dinner conversation and ask a follow-up question",
        revisitWhen: "After the next dinner",
        supportsGoalIds: [],
      },
      {
        id: "films",
        title: "Understand films",
        priority: "waiting",
        reason: "Keep this for after the presentation",
        targetDate: null,
        proof:
          "Follow a new scene without subtitles and describe what happened",
        revisitWhen: "After the presentation",
        supportsGoalIds: [],
      },
    ],
    activities: [
      {
        id: "opinions",
        goalIds: ["work", "friends"],
        title: "Explain an opinion",
        action: "Listen to a short opinion, then record your reply",
        proof: "Give a reason without reading it",
        minutes: 20,
        weeklyAttempts: 3,
        when: "After lunch",
        ifStuck: "Use a one-sentence frame",
        ifReady: "Answer a different question without preparation",
      },
    ],
    firstActivityId: "opinions",
    checkIn: {
      goalId: "work",
      when: "After the first attempt",
      question: "What happened when you answered without preparation?",
    },
    assumptions: [],
  };
}

export function planningReply(
  plan: PlanningDraft | null = coordinatedPlan(),
): PlanningReply {
  return {
    stage: plan ? "review" : "fit",
    understanding: {
      goals: (plan ?? coordinatedPlan()).goals.map(({ id, title }) => ({
        id,
        title,
      })),
      startingPoint: null,
      availability: "60 minutes a week",
    },
    content: "Does this balance fit your week?",
    suggestions: [],
    plan,
  };
}
