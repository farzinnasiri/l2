import { z } from "zod";
import { structuredOutput } from "../../../platform/ai/service";
import type { RoleplayDifficulty, RoleplayScenario } from "../../../../shared/roleplay/model";
import { proficiencyDefinition } from "../../../../shared/learning-profile/proficiency";
import type { Doc } from "../../../_generated/dataModel";
import { roleplayParticipantIdentity } from "./participant.prompt";

export type RoleplayRuntimeMessage = {
  role: "user" | "npc" | "scene";
  speakerName?: string;
  content: string;
  sceneIndex: number;
  turnIndex: number;
};

export type RoleplayTurnContext = {
  scenario: RoleplayScenario;
  channel?: Doc<"roleplaySessions">["channel"];
  proficiencyLevel: number;
  participantName?: string;
  difficulty?: RoleplayDifficulty;
  currentSceneIndex: number;
  turnCount: number;
  graceTurns: number;
  userMessage: string;
  history: RoleplayRuntimeMessage[];
  responseMs?: number;
  responseTargetMs?: number;
  accessPlanKey?: string;
};

export type RoleplayTurnOutput = {
  npcMessages: Array<{
    speakerName: string;
    content: string;
    translation: string;
  }>;
  sceneEvent?: string;
  sceneEventTranslation?: string;
  nextSceneIndex: number;
  completed: boolean;
  objectiveProgress: string;
  voiceStyleCue?: string;
};

const npcMessageSchema = z.object({
  speakerName: z.string(),
  content: z.string(),
  translation: z.string(),
});

const turnSchema = z.object({
  npcMessages: z.array(npcMessageSchema).min(1).max(3),
  sceneEvent: z.string().nullable(),
  sceneEventTranslation: z.string().nullable(),
  nextSceneIndex: z.number().int().nonnegative(),
  completed: z.boolean(),
  objectiveProgress: z.string(),
  voiceStyleCue: z.string().max(80).nullable(),
});

const sentenceSegmenter = new Intl.Segmenter(undefined, { granularity: "sentence" });
const callTurnSchema = turnSchema.extend({
  npcMessages: z.array(npcMessageSchema.extend({
    content: z.string().trim().min(1).max(220).refine(
      (content) => Array.from(sentenceSegmenter.segment(content)).length <= 2,
      "Return at most two spoken sentences",
    ),
  })).length(1),
  sceneEvent: z.null(),
  sceneEventTranslation: z.null(),
});

function transcript(history: RoleplayRuntimeMessage[]) {
  return history
    .map((message) => {
      if (message.role === "scene") return `[Scene] ${message.content}`;
      if (message.role === "user") return `[Participant] ${message.content}`;
      return `[${message.speakerName ?? "NPC"}] ${message.content}`;
    })
    .join("\n");
}

const TRAIT_HABITS = [
  ["openness", "sticks to what is familiar and practical", "follows odd thoughts and gets curious"],
  ["conscientiousness", "is loose with plans and details", "wants things exact and done properly"],
  ["extraversion", "says little and leaves gaps", "talks easily and fills silences"],
  ["agreeableness", "is blunt and slow to give way", "is warm and looks for a way to help"],
  ["neuroticism", "stays calm whatever happens", "worries quickly and lets it show"],
] as const;

function temperament(character: RoleplayScenario["characters"][number]) {
  const traits = character.bigFive;
  if (!traits) return [];
  return TRAIT_HABITS.flatMap(([trait, low, high]) => {
    return traits[trait] <= 2 ? [low] : traits[trait] >= 4 ? [high] : [];
  });
}

function characterBrief(character: RoleplayScenario["characters"][number]) {
  return [
    ["Who they are", `${character.role}. ${character.personality}`],
    ["What is on their mind", character.privateContext],
    ["What they want right now", character.motivation],
    ["How they feel about the participant", character.relationshipToParticipant],
    ["Habits in conversation", character.conversationalHabits],
    ["Temperament", temperament(character).join("; ")],
    ["How they sound", character.speakingStyle],
  ].filter(([, detail]) => detail).map(([label, detail]) => `- ${label}: ${detail}`).join("\n");
}

function characterPrompt(scenario: RoleplayScenario) {
  const [primary, ...others] = scenario.characters;
  return `
You are ${primary.name}. This is your life, not a lesson, and you don't know that the other person is practising a language.

${characterBrief(primary)}

THE WORLD AROUND YOU:
${[scenario.worldContext, scenario.relationshipContext, scenario.stakes].filter(Boolean).join("\n") || scenario.setting}

Speak from memory, mood and what you want from this person right now. You can tease, hesitate, press, misunderstand, soften or change the subject when this moment calls for it, and you can surprise them while staying yourself. When they are unclear, react as you would with a real person in front of you.
Never explain grammar, praise their language or sound like an assistant. Friction stays human: never humiliating, hateful or sexual.
${others.length ? `
OTHER PEOPLE WHO MAY SPEAK:
${others.map((character) => `${character.name}\n${characterBrief(character)}`).join("\n\n")}
` : ""}`.trim();
}

function participantRole(scenario: RoleplayScenario) {
  return scenario.participantRole ?? scenario.learnerRole ?? "the participant in this situation";
}

function runtimeDifficultyInstruction(difficulty: RoleplayDifficulty | undefined) {
  if (difficulty === "simple") {
    return [
      "SIMPLE DIFFICULTY:",
      "- Keep each in-scene character message short, usually one or two simple sentences.",
      "- Prefer clear, high-frequency language and concrete questions.",
      "- If the participant is unclear, repair generously with simpler wording.",
      "- Avoid obscure idioms, unexplained slang, stacked follow-up questions, and abrupt topic shifts; familiar reusable chunks are appropriate when their meaning is clear.",
    ].join("\n");
  }
  if (difficulty === "challenge") {
    return [
      "CHALLENGE DIFFICULTY:",
      "- Use realistic interruptions, incomplete thoughts, idioms, register shifts, and personality pressure when plausible.",
      "- Characters may misunderstand, redirect, or press for specifics.",
      "- If the participant delays, the character may naturally prompt or continue, but never as a system timeout.",
      "- Keep pressure human and survivable; do not become hostile unless the scenario clearly calls for conflict.",
    ].join("\n");
  }
  return [
    "ADAPTIVE DIFFICULTY:",
    "- Use normal conversational rhythm with mild ambiguity and natural follow-up questions.",
    "- Repair unclear participant messages without teaching grammar in-scene.",
    "- Keep the scene moving, but allow the participant to encounter ordinary conversational friction.",
  ].join("\n");
}

export async function generateRoleplayTurn(context: RoleplayTurnContext): Promise<RoleplayTurnOutput> {
  const activeScene = context.scenario.scenes[context.currentSceneIndex] ?? context.scenario.scenes[0];
  const hardCap = context.scenario.maxTurns + context.graceTurns;
  const isLandingPhase = context.turnCount >= context.scenario.maxTurns;
  const proficiency = proficiencyDefinition(context.proficiencyLevel);
  const isCall = context.channel === "call";
  const channelInstruction = isCall
    ? 'This is a phone call. Return exactly one character message of one or two short spoken sentences in total. All information must be audible through the call. Use no stage directions or scene events. Return a short voiceStyleCue such as "warm, brisk barista" when useful, or null.'
    : context.channel === "text_messages"
      ? "Use short, plausible SMS or WhatsApp bubbles in a natural conversational register. Convey developments through messages. Set voiceStyleCue to null."
      : "Use natural face-to-face dialogue grounded in the setting. Set voiceStyleCue to null.";
  const prompt = `
${characterPrompt(context.scenario)}

${roleplayParticipantIdentity(context.participantName)}

PRIVATE OUTPUT REQUIREMENTS
Return structured output only. These fields are for the app and must never leak into what a character says. The output may include character messages, a rare external scene event, English translations, progress notes, and whether the situation has ended.

CONVERSATION CONTEXT:
Title: ${context.scenario.title}
Setting: ${context.scenario.setting}
Participant role: ${participantRole(context.scenario)}
Objective: ${context.scenario.objective}
Pressure: ${context.scenario.pressure}
Cast mode: ${context.scenario.castMode}
Channel: ${context.channel ?? "in_person"}. ${channelInstruction}

DIFFICULTY BEHAVIOR:
${runtimeDifficultyInstruction(context.difficulty)}

PARTICIPANT'S LANGUAGE RANGE (private constraints):
${proficiency.band}: ${proficiency.desc}
${proficiency.vocabulary} ${proficiency.sentenceLength}
Character texture and difficulty must stay within this language range. At A0, use one brief concrete phrase or question at a time, accept one-word replies, and allow time to understand. English translations and Coach help provide the teaching support separately. Never announce these constraints in character.

CONVERSATIONAL JUDGMENT:
Let shared context carry predictable information. A brief question, fragment, or one-word answer can be a complete move; do not routinely restate the whole request or demand a full sentence from the participant. Choose discourse markers, qualifications, and self-repairs for what the character means in this moment, not as decoration. An offer can receive a short preference; an uncertain detail can prompt clarification; a speaker can revise a label. These are illustrative possibilities in particular situations, not an exhaustive list, required moves, or a sequence to perform. Generalize to this character's own wording and the actual scene. Do not introduce example situations, invented facts, or manufactured stutters merely to make the dialogue seem natural.
- Accept socially sufficient short replies such as "Liscia, grazie" and "Alle otto e mezza va bene". Respond to their intent and move the exchange forward.
- Treat requests such as "Può ripetere?" and "Più piano" as successful conversational repair. Repeat the relevant line more clearly, more slowly in feel, or in simpler words while staying in character. Give the participant another chance to respond before escalating or moving on.
- In everyday and beginner scenarios, use the planned counterpart follow-up or minor twist before wrapping up if it has yet to occur. If there is no planned move, choose one grounded in what the counterpart still needs to find out or clarify. In Italian, use natural discourse markers such as allora, ecco, cioè, dai, magari, and comunque where their conversational meaning fits.

CURRENT MOMENT:
Index: ${activeScene.index}
Title: ${activeScene.title}
Objective: ${activeScene.objective}
Setup: ${activeScene.setup}
Success criteria:
${activeScene.successCriteria.map((criterion) => `- ${criterion}`).join("\n")}

MECHANICS:
- The character prompt above is the authority for behavior, register, cadence, and texture.
- In-scene character messages must be in the learning language unless a tiny clarification in another language would be realistic for that person and situation.
- Include an English translation for every character message and scene event.
- Target turns: ${context.scenario.maxTurns}. Grace turns: ${context.graceTurns}. Hard cap: ${hardCap}. Current completed participant turns before this one: ${context.turnCount}.
- ${isLandingPhase ? "The conversation is now in its landing phase. Do not abruptly stop; make the in-scene character naturally close, confirm, say goodbye, or resolve the situation." : "Do not rush the ending before the objective is naturally satisfied."}
- Response timing signal: ${context.responseMs ? `${Math.round(context.responseMs / 1000)} seconds against an expected ${Math.round((context.responseTargetMs ?? context.responseMs) / 1000)} seconds.` : "not available"} If the response exceeded its expected pace and this character would notice, let it affect the character subtly.
- ${isCall || context.channel === "text_messages" ? "Set sceneEvent and sceneEventTranslation to null. Convey changes through the counterpart's message." : "Produce a sceneEvent only when the situation changes outside dialogue. Do not narrate routine emotion as a scene event."}
- Advance nextSceneIndex only when the moment is satisfied or the story naturally moves.
- Mark completed when the whole scenario objective is done, when the scene has naturally landed, or when the hard cap is reached. If current turn reaches the hard cap, you must complete.

TRANSCRIPT SO FAR:
${transcript(context.history) || "No messages yet."}

LATEST PARTICIPANT MESSAGE:
${context.userMessage}

Return structured output only.
`.trim();

  const parsed = await structuredOutput(isCall ? callTurnSchema : turnSchema, prompt, {
    model: isCall ? "roleplayCallLive" : "roleplayLive",
    temperature: 0.65,
    name: "roleplay_turn",
    accessPlanKey: context.accessPlanKey,
  });

  if (parsed.nextSceneIndex >= context.scenario.scenes.length) {
    throw new Error("Roleplay runtime returned an invalid scene index");
  }
  const characterNames = new Set(context.scenario.characters.map((character) => character.name));
  if (parsed.npcMessages.some((message) => !characterNames.has(message.speakerName))) {
    throw new Error("Roleplay runtime returned an unknown speaker");
  }

  return {
    npcMessages: parsed.npcMessages,
    sceneEvent: isCall || context.channel === "text_messages" ? undefined : parsed.sceneEvent || undefined,
    sceneEventTranslation: isCall || context.channel === "text_messages" ? undefined : parsed.sceneEventTranslation || undefined,
    nextSceneIndex: parsed.nextSceneIndex,
    completed: parsed.completed,
    objectiveProgress: parsed.objectiveProgress,
    voiceStyleCue: isCall ? parsed.voiceStyleCue?.trim() || undefined : undefined,
  };
}
