import { z } from "zod";
import { PROFICIENCY_LEVELS } from "../../../../shared/learning-profile/profile_options";
import { structuredOutput } from "../../../platform/ai/service";
import type { CoachProfile } from "../../coaching/model_runtime";
import type { RoleplayCastMode, RoleplayDifficulty, RoleplayPressure, RoleplayScenario } from "../../../../shared/roleplay/model";
import type { LearningTarget } from "../../../../shared/guided-learning/learning_target";
import { isLanguageCode, LANGUAGES } from "../../../../shared/learning-profile/languages";
import type { Doc } from "../../../_generated/dataModel";
import { roleplayParticipantIdentity } from "./participant.prompt";

export type RoleplayGenerationInput = {
  situation: string;
  learningFocus?: LearningTarget;
  pressure: RoleplayPressure;
  difficulty?: RoleplayDifficulty;
  castMode: RoleplayCastMode;
  language: string;
  channel?: Doc<"roleplaySessions">["channel"];
  exerciseRef?: Doc<"roleplaySessions">["exerciseRef"];
  briefGoals?: string[];
  retryContext?: string;
};

export const roleplayScenarioSchema = z.object({
  title: z.string(),
  setting: z.string(),
  participantRole: z.string(),
  worldContext: z.string(),
  participantContext: z.string(),
  relationshipContext: z.string(),
  stakes: z.string(),
  objective: z.string(),
  briefGoals: z.array(z.string()).min(2).max(3),
  pressure: z.enum(["gentle", "realistic", "chaotic"]),
  castMode: z.enum(["one", "multi", "moving"]),
  characters: z.array(z.object({
    id: z.string(),
    name: z.string(),
    role: z.string(),
    personality: z.string(),
    privateContext: z.string(),
    motivation: z.string(),
    relationshipToParticipant: z.string(),
    conversationalHabits: z.string(),
    bigFive: z.object({
      openness: z.number().min(1).max(5),
      conscientiousness: z.number().min(1).max(5),
      extraversion: z.number().min(1).max(5),
      agreeableness: z.number().min(1).max(5),
      neuroticism: z.number().min(1).max(5),
    }),
    speakingStyle: z.string(),
  })).min(1).max(4),
  scenes: z.array(z.object({
    index: z.number().int().nonnegative(),
    title: z.string(),
    objective: z.string(),
    setup: z.string(),
    setupTranslation: z.string(),
    successCriteria: z.array(z.string()).min(1).max(4),
  })).min(2).max(5),
  keyPhrases: z.array(z.string()).min(3).max(8),
  opener: z.object({
    speakerName: z.string(),
    content: z.string(),
    translation: z.string(),
  }),
  maxTurns: z.number().int().min(6).max(10),
  turnTimeLimitSeconds: z.number().int().min(30).max(60),
}).superRefine((scenario, ctx) => {
  scenario.scenes.forEach((scene, index) => {
    if (scene.index !== index) ctx.addIssue({ code: "custom", path: ["scenes", index, "index"], message: "Scene indexes must be consecutive" });
  });
  if (!scenario.characters.some((character) => character.name === scenario.opener.speakerName)) {
    ctx.addIssue({ code: "custom", path: ["opener", "speakerName"], message: "Opener must use a scenario character" });
  }
});

function languageName(profile: CoachProfile, input: RoleplayGenerationInput) {
  if (input.language) return input.language;
  if (isLanguageCode(profile.learningLanguage)) return LANGUAGES[profile.learningLanguage].label;
  throw new Error("Learning profile language is missing");
}

function levelGuidance(level: number | undefined) {
  const proficiency = PROFICIENCY_LEVELS.find((entry) => entry.id === level);
  if (!proficiency) return "Beginner estimate. Keep speech clear, concrete, and easy to repair without making the characters sound like teachers.";
  const band = proficiency.level.split(" - ")[0];
  return `${band}. The participant described their ability as: “${proficiency.desc}” ${proficiency.vocabulary} ${proficiency.sentenceLength} ${proficiency.features} Keep the characters believable while making their speech possible to follow and repair at this range.`;
}

function pressureInstruction(pressure: RoleplayPressure) {
  if (pressure === "gentle") return "The situation should feel low-stakes but still real: one small friction point, enough time to recover.";
  if (pressure === "chaotic") return "The situation should feel busy and pressured through human behavior: short follow-ups, interruption, impatience, ambiguity, or competing priorities where the context supports it.";
  return "The situation should feel realistic: natural pace, one meaningful complication, and a real need to repair or clarify.";
}

function castInstruction(castMode: RoleplayCastMode) {
  if (castMode === "one") return "Use one in-scene character only.";
  if (castMode === "multi") return "Use two or three in-scene characters who can naturally interrupt or redirect the interaction.";
  return "Create a moving sequence of mini-scenes, such as arrive, ask, clarify, pay, leave.";
}

function difficultyInstruction(difficulty: RoleplayDifficulty | undefined) {
  if (difficulty === "simple") {
    return "Difficulty: SIMPLE. Use shorter character turns, clearer high-frequency language, slower conversational escalation, and generous repair tolerance. Ambiguity should be small and recoverable.";
  }
  if (difficulty === "challenge") {
    return "Difficulty mode: CHALLENGE. Use natural interruptions, idioms where context supports them, register shifts, personality pressure, and less perfectly shaped grammar. Still keep the task survivable.";
  }
  return "Difficulty mode: ADAPTIVE. Use normal conversational rhythm, mild ambiguity, natural follow-ups, and enough repair opportunities to keep the participant moving.";
}

export async function generateRoleplayScenario(
  profile: CoachProfile,
  input: RoleplayGenerationInput,
): Promise<RoleplayScenario & { briefGoals: string[] }> {
  const language = languageName(profile, input);
  const level = levelGuidance(profile.proficiencyLevel);
  const channel = input.channel ?? "in_person";
  const channelInstruction = {
    call: 'This is a phone call. Open with "Pronto?" in Italian or a natural business greeting in the learning language. Keep the opener and expected replies to one or two short spoken sentences. Progress through what the callers can hear and say. Do not script visible gestures, physical stage actions, or scene changes that require seeing the other caller.',
    text_messages: "This is an SMS or WhatsApp thread. Open with a short, plausible message bubble. Use a natural conversational register with short replies that fit an asynchronous exchange.",
    in_person: "This is a face-to-face exchange. Ground the dialogue in the setting and what both people can reasonably see and hear.",
  }[channel];

  const prompt = `
Design a concrete human situation for a ${language} conversation.

This is not a language-class scenario. Build a small believable world with people, stakes, roles, and prior context. The conversation must feel like the participant entered a real moment already in progress.

LANGUAGE SPOKEN IN THE SCENE: ${language}
PARTICIPANT'S CURRENT LANGUAGE RANGE: ${level}
${roleplayParticipantIdentity(profile.displayName)}
SITUATION THE PARTICIPANT REQUESTED:
${input.situation}

CHANNEL: ${channel}
${channelInstruction}

${input.exerciseRef ? `SEEDED EXERCISE: ${JSON.stringify(input.exerciseRef)}
Use the requested situation to elicit the referenced capability and criterion in this variant. Give the counterpart a concrete reason to elicit it. Keep the internal identifiers out of learner-facing text.` : ""}
${input.briefGoals?.length ? `REQUESTED LEARNER OBJECTIVES: ${JSON.stringify(input.briefGoals)}` : ""}
${input.retryContext ? `PREVIOUS SCENARIO: ${input.retryContext}
Keep the practical objective and vary one detail or counterpart follow-up so the learner has to respond to new information.` : ""}

${input.learningFocus ? `LEARNING FOCUS:
Capability: ${input.learningFocus.label}
Practical goal: ${input.learningFocus.outcome}
Practice strategy: ${input.learningFocus.strategy}

Design a believable situation that repeatedly creates a natural need for this capability. Make each scene's successCriteria name concrete, observable uses of the capability while still serving the real-world objective. Vary the use cases across the scene sequence. The characters remain ordinary people in their world and must never act like teachers or mention the learning focus.` : ""}

PRESSURE:
${pressureInstruction(input.pressure)}

DIFFICULTY:
${difficultyInstruction(input.difficulty)}

CAST:
${castInstruction(input.castMode)}

REQUIREMENTS FOR THE SITUATION:
- Treat the requested situation as the scenario's core incident. Preserve its real-world task and complication instead of replacing it with a more familiar booking, reservation, restaurant, or service problem.
- Make the scenario specific enough to feel like a real incident, not a category label.
- If the user request is generic, invent plausible proper context: named company, neighborhood, venue, account, event, object, deadline, social relationship, errand, weather, queue, prior message, or shared obligation.
- Do not use generic titles like "Task Delay in a Fast Work Chat" or "Restaurant Conversation". Use specific titles like "Intel CRM Notes Slipping Before the 16:00 Review".
- setting must be a concrete place/channel and moment in time, not a category.
- participantRole must say who the participant is in the world in one concise role sentence.
- worldContext must explain what happened before the first message and why the conversation is happening now.
- participantContext must say who the participant is in the world: job/relationship/status, responsibility, what they know, what they owe, and what constraints they have.
- relationshipContext must explain the social relationship, power balance, familiarity, tension, and what would feel rude or normal here.
- stakes must be concrete: what goes wrong if the participant fails, what the other person personally cares about, and what a believable save looks like.
- Scene setup must include concrete background and stakes. Do not write only "you need to respond quickly"; explain what happened, what is due, who is waiting, and what the participant can realistically say.
- Characters are people, not functions. Their personality and speakingStyle should describe lived behavior: rhythm, patience, warmth, directness, evasiveness, humor, tension, and social habits.
- Every character must be a human who can speak directly with the participant. Background announcements, queues, trains, objects, and generic voices belong in the setting or scene setup, never in characters.
- For each character, privateContext must include what they know, what they do not know, what they assume, and what mood they bring into the chat.
- For each character, motivation must name what they want personally right now, not just the scene objective.
- For each character, relationshipToParticipant must describe how they see the participant.
- For each character, conversationalHabits must translate their psychology into exact speaking behavior: message length, fillers, interruptions, emotional leakage, indirectness, bluntness, humor, silence, or local texture.
- The in-scene characters are regular people inside their own world. They must not know about any product, practice mode, or outside framing.
- The coach is separate and not part of this scenario object.
- The scenario should train survivability: understand, ask, repair, continue.
- briefGoals must contain two or three crisp, observable learner objectives in English, such as "Ask for a table for two", "Handle an unavailable time slot", and "Give your name clearly". Match them to this scenario.
- Counterpart follow-up is required in every beginner or everyday scene sequence: plan at least one realistic follow-up question or minor twist after the initial exchange. Put the counterpart move and an observable successful response into that scene's setup and success criteria so the live character knows when to use it.
- Include what the counterpart needs to find out or clarify, rather than building every scene around the participant's opening request. Let a plausible follow-up change what the participant needs to say next; successCriteria must allow an appropriate short reply or alternative wording.
- Italian examples include "Altro?", "Al banco o al tavolo?", "Liscia o gassata?", "Siamo pieni alle 20, va bene alle 20:30?", and "A che nome?". Choose a follow-up that belongs to the actual situation, relationship, and level. Do not introduce the example situations unless requested.
- Keep the opening character message natural and in ${language}.
- The opener must sound like this specific character in this specific situation. Avoid neutral textbook openings.
- Include English translations for every scene setup and the opener.
- Key phrases must be target-language phrases useful in the scenario.
- Each key phrase must be one short target-language phrase only. Never place JSON, labels, translations, or multiple phrases inside one keyPhrases item.
- Design every character with a Big Five profile from 1-5. Use it to shape behavior and speaking style:
  openness, conscientiousness, extraversion, agreeableness, neuroticism.
- Big Five should create realistic character variation, not cartoon traits.
- Do not expect the next prompt to turn generic traits into magic. Put concrete human behavior in the fields now.
- maxTurns should be 6-10.
- turnTimeLimitSeconds should be 30-60.
- Scene indexes must start at 0 and increase by 1.
- Keep target-language phrasing within the target speech complexity, but never mention practice or outside framing inside the scene.
- Avoid "chaotic", "realistic", or numeric traits as explanations. Convert them into observable behavior and context.

Return only the structured scenario.
`.trim();

  return await structuredOutput(roleplayScenarioSchema, prompt, {
    model: "roleplayScenario",
    temperature: 0.7,
    name: "roleplay_scenario",
    accessPlanKey: profile.accessPlanKey,
  });
}
