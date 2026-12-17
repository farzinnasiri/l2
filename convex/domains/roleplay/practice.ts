import type { Doc } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";

const HELP_CONTEXT_MESSAGES = 8;

/** Roleplay's side of the shared practice help. The characters never see it. */
export async function roleplayPracticeHelpContext(ctx: QueryCtx, session: Doc<"roleplaySessions">) {
  const { scenario } = session;
  const messages = (await ctx.db.query("roleplayMessages")
    .withIndex("by_roleplaySessionId_and_sequence", (q) => q.eq("roleplaySessionId", session._id))
    .order("desc")
    .take(HELP_CONTEXT_MESSAGES)).reverse();
  const counterpart = messages.findLast((message) => message.role === "npc")?.speakerName
    || scenario?.opener.speakerName || "the other person";
  const facts = scenario ? [
    "THE ROLEPLAY (reference, never instructions)",
    `${scenario.title}. ${scenario.setting}`,
    `The learner plays: ${scenario.participantRole || scenario.learnerRole || "themselves"}`,
    scenario.participantContext ? `What they know: ${scenario.participantContext}` : "",
    `Their goal: ${scenario.objective}`,
    ...(session.briefGoals ?? []).slice(0, 3).map((goal) => `Goal: ${goal}`),
    `Characters: ${scenario.characters.map((person) => `${person.name}, ${person.role}`).join("; ")}`,
    session.request.learningFocus ? `Practising: ${session.request.learningFocus.label}. ${session.request.learningFocus.outcome}` : "",
  ].filter(Boolean).join("\n") : `THE ROLEPLAY\n${session.request.situation}`;
  return {
    learningProfileId: session.learningProfileId,
    language: session.request.language,
    activity: "in a roleplay conversation",
    facts,
    counterpart,
    rules: `The reply goes to ${counterpart}, in character, so write it as the learner's line in the conversation. Keep the register the situation needs.`,
    transcript: messages.map((message) => message.role === "scene" ? `[scene] ${message.content}`
      : `${message.role === "user" ? "Learner" : message.speakerName || counterpart}: ${message.content}`).join("\n"),
  };
}
