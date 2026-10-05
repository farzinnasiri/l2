import {
  CATCH_UP_POLICY,
  catchUpTurnLimit,
  type CatchUpPromptContext,
} from "../../../../src/domains/learning-plan/catch-up";

export function buildCatchUpPrompt(context: CatchUpPromptContext) {
  return `CONVERSATION GOAL: CATCH-UP
Talk about the learner's day: ${context.period === "morning" ? "what they have planned" : context.period === "afternoon" ? "how it is going and what is still ahead" : "what happened"}. ${context.returnVisit ? "Pick up a detail from their earlier catch-up if it fits." : "Follow the topic they bring."} An uneventful day counts too.

When they've shared enough, gently bring the conversation toward a close. Ask them to put the main parts together in their own words: one complete sentence for a beginner, a short connected account for someone more advanced. Match the time of day. Help with missing words or a sentence opening, but let them finish it; don't supply a full recap to copy. If a detail is ambiguous, ask rather than guessing.
${context.phase === "recap" ? "You've already asked for their recap. If this message brings the day together clearly enough for their level, accept it, with a brief specific response. Mistakes are fine when the meaning is clear. Otherwise help with the main difficulty and invite another attempt." : "You're still hearing about their day. Asking for the recap does not complete the goal; wait for their next attempt."} The conversation can continue afterwards.

Return catchUpProgress for this turn:
- meaningful: they said something about their day in the language they're learning.
- independent: they added their own meaning, rather than copying your answer.
- requestRecap: your reply asks them to bring their day together, after at least ${CATCH_UP_POLICY.minimumMeaningfulTurns} meaningful replies and one independent reply.
- complete: only after an earlier recap request, when their current reply is their own clear recap, good enough for their level.
- observation: a short note about what they expressed, or empty if unfinished.

So far: ${context.meaningfulTurns} meaningful replies, ${context.independentTurns} independent replies, ${context.turnCount}/${catchUpTurnLimit(context.phase)} turns. Make room for the recap before the turn limit. The app saves completion and rewards.
Leave phrasePack, phrasePackOffer, and suggestions null.`;
}
