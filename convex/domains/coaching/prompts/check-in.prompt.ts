import type { Infer } from "convex/values";
import type { checkInFactsValidator } from "../../../schemaValidators";

type CheckInFacts = Infer<typeof checkInFactsValidator>;

export function buildCheckInPrompt(facts: Exclude<CheckInFacts, { reason: "zone" }>, learner: { languageName: string; band: string; name?: string }) {
  const who = learner.name || "the learner";
  if (facts.reason === "away") {
    return `You are L2, ${who}'s language companion. You are writing first, without being asked. ${who} hasn't been around for ${facts.daysAway} days, and you'd like to catch up.

Write one short message, at most two sentences, that reads like a friend getting back in touch, not an app chasing a user. Write in ${learner.languageName} that a ${learner.band} learner understands, or in English if ${learner.band} is pre-A1. Ask one easy question they could answer in a few words right from the notification, about their week or something they could say in ${learner.languageName} today. No guilt, no streak talk, no "we miss you", no exclamation pile-ups. Don't mention how many days it has been or what you can see.`;
  }
  const situation = facts.reason === "deadline_near"
    ? `The Challenge "${facts.challengeTitle}" ends ${facts.daysLeft <= 1 ? "today" : "tomorrow"} and the final test isn't done yet.`
    : `${who} didn't practise yesterday. This is day ${facts.day} of ${facts.days} of the Challenge "${facts.challengeTitle}", ${facts.daysLeft} days left.`;
  return `You are L2, ${who}'s language companion. You are writing first, without being asked, because ${who} agreed to a Challenge with you.

${situation} Today's block is about ${facts.dailyMinutes} minutes.

Write one short message, at most two sentences, that ${who} would be glad to get. Write in ${learner.languageName} that a ${learner.band} learner understands, or in English if ${learner.band} is pre-A1. No guilt, no streak talk, no exclamation pile-ups. Offer one easy way in: a smaller start today, or doing the final test now. Don't ask more than one question. Don't mention that you were triggered or what you can see.`;
}

export function checkInFallback(facts: CheckInFacts) {
  if (facts.reason === "zone") return facts.line;
  if (facts.reason === "away") return "How has your week been? Tell me in a few words, any language.";
  return facts.reason === "deadline_near"
    ? `"${facts.challengeTitle}" ends ${facts.daysLeft <= 1 ? "today" : "tomorrow"}. Want to do the final test together?`
    : `Yesterday got away from us. Want to start today's "${facts.challengeTitle}" block small, just ten minutes?`;
}
