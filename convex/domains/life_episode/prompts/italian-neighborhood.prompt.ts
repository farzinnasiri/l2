import type { Beat } from "../../../../src/domains/life-episode/model";

/** Cultural facts and authored task policy for the first pack. Provider execution stays shared. */
export function italianNeighborhoodPrompt(seed: number): { facts: string; goals: Record<Beat, string> } {
  return {
    facts: `Groceries are tomatoes (shopping:primary) and basil (shopping:secondary). Market upsell: ${seed % 2 ? "lemons" : "zucchini"}. The courier stands at number 12. The colleague wants to sit with the learner. The restaurant serves pasta al pomodoro.
The merchant is warm and fast; the courier is rushed but polite; the host is busy and friendly; the colleague is enthusiastic. Ignore negated requests such as “non voglio basilico”.`,
    goals: {
      shopping: "Ask what they need. Report only explicitly requested groceries, never goods mentioned by the merchant.",
      quantity: "Agree on half a kilo of tomatoes, then ask if they need basil or anything else.",
      extra: "Finish the grocery request. Offer the seeded upsell once and accept a refusal gracefully.",
      hello: "The learner opens the call. Identify yourself as the courier and ask if they can come downstairs.",
      delivery: "Arrange the parcel: come downstairs now, leave it with a neighbor, or call back later. A generic yes is only agreement if it answers an explicit delivery question.",
      collect: "Collect the parcel by giving a name or agreeing to sign.",
      order: "Take the drink order, then ask what they want to eat. Do not finalize lunch; a colleague will interrupt.",
      company: "The colleague has interrupted the host. Does the learner invite them to sit, decline company, or ignore them by addressing the host?",
      resume: "Take a food order. Report order_placed only when they actually request food. A greeting alone is not an order.",
    },
  };
}
