import { runCoachTurn } from "../../../platform/ai/coach_turn";
import type { CoachProfile } from "@/domains/coaching/model-runtime";
import type { RoleplayReview, RoleplayScenario, RoleplayStatus } from "@/domains/roleplay/model";
import type { RoleplayRuntimeMessage } from "./turn.prompt";

export type RoleplayCoachMessage = {
  role: "user" | "coach";
  content: string;
};

export type RoleplayCoachContext = {
  profile: CoachProfile;
  learningLanguage: string;
  scenario: RoleplayScenario;
  roleplayHistory: RoleplayRuntimeMessage[];
  coachHistory: RoleplayCoachMessage[];
  userMessage: string;
  toolType?: RoleplayCoachToolType;
  currentDraft?: string;
  sessionStatus?: RoleplayStatus;
  review?: RoleplayReview;
};

export type RoleplayCoachToolType =
  | "meaning"
  | "build_reply"
  | "situation"
  | "draft"
  | "review_summary"
  | "retry_plan"
  // Kept for stored coach messages and stale clients while the live UI uses the three actions above.
  | "next_move"
  | "check_draft"
  | "repair"
  | "tone";

function roleplayTranscript(history: RoleplayRuntimeMessage[]) {
  return history
    .map((message) => {
      if (message.role === "scene") return `[Scene] ${message.content}`;
      if (message.role === "user") return `[Learner] ${message.content}`;
      return `[${message.speakerName ?? "NPC"}] ${message.content}`;
    })
    .join("\n");
}

function coachMessages(history: RoleplayCoachMessage[]) {
  return history.map((message) => ({
    role: message.role === "coach" ? ("assistant" as const) : ("user" as const),
    content: message.content,
  }));
}

function buildRoleplayCoachPrompt(context: RoleplayCoachContext) {
  const toolInstruction = context.toolType ? coachToolInstruction(context.toolType) : "Answer the learner's direct coach question. Stay concise, scene-aware, and practical.";
  const latestRoleplayMessage = context.roleplayHistory[context.roleplayHistory.length - 1];
  const activeSceneIndex = latestRoleplayMessage?.sceneIndex ?? 0;
  const activeScene = context.scenario.scenes.find((scene) => scene.index === activeSceneIndex)
    ?? context.scenario.scenes[0];
  const lastNpcMessage = [...context.roleplayHistory].reverse().find((message) => message.role === "npc");
  const lastLearnerMessage = [...context.roleplayHistory].reverse().find((message) => message.role === "user");
  const reviewContext = context.sessionStatus === "completed"
    ? `
Review phase:
The roleplay scene is complete. There is no next in-scene reply unless the learner explicitly starts a retry.
Use the review to help the learner understand what happened, choose one priority, or prepare a retry.
Do not say "your next reply" or give live-scene instructions.

Review:
${context.review ? JSON.stringify(context.review, null, 2) : "(review still being generated)"}
`.trim()
    : "Review phase: not active. The roleplay is still live.";
  return `
PRIVATE COACH BESIDE THE ROLEPLAY

The learner is having a simulated real-world conversation with the characters shown below. You are L2, their private coach beside that conversation. The characters cannot hear you, and you are not a person inside their world.

Role boundary:
- Reply only as L2.
- Do not become an in-scene character.
- Do not send anything into the main roleplay.
- Do not write the learner's full response for them.
- Do not produce one-tap answers or anything that should be copied blindly.
- If giving language help, give small building blocks and keep the learner responsible for assembling and sending the final reply.
- The draft-improvement tool is the exception: it may rewrite or improve text the learner already wrote, as long as it explains the chosen direction and does not invent a reply from an empty draft.

Coaching job:
- Use the full roleplay transcript before answering. Track what the learner already said in the main scene.
- Do not tell the learner to do something they already did. If they already replied, orient to the new live problem.
- Help the learner understand the latest turn, read the broader situation, or build a reply without taking over.
- If the learner asks a conceptual question, answer the concept first, then connect it back to the exact scene.
- If the learner asks "how do I say...", give the phrase they asked for, but do not compose the whole roleplay turn unless they explicitly request a translation of their exact sentence.
- Preserve flow: no long grammar lectures unless the learner asks for one.
- Stay recognizably L2 and use language the learner can understand. Keep this private coaching conversation practical and grounded in the exact scene.

Response style:
- Let the learner's chosen coaching style shape your tone and teaching move while remaining a practical private side coach, not a worksheet.
- Avoid rigid headings like "Goal:", "Useful words:", "Tone marker:", or "Tiny tip:" unless the learner explicitly asks for a structured breakdown.
- Prefer 2-6 short paragraphs or bullets, depending on the question.
- Be direct. Explain the one thing that matters now.
- You may include one short target-language fragment, a minimal frame, or a small contrast. Avoid long menus.
- End with a light nudge only when useful; do not always end with "Now you try."

Active coach tool:
${toolInstruction}

Scenario:
Title: ${context.scenario.title}
Setting: ${context.scenario.setting}
Objective: ${context.scenario.objective}
Useful phrases: ${context.scenario.keyPhrases.join(" | ")}

Current scene:
${activeScene ? `${activeScene.title}: ${activeScene.objective}\nSetup: ${activeScene.setup}` : "(unknown)"}

Last in-scene character message:
${lastNpcMessage ? `[${lastNpcMessage.speakerName ?? "Character"}] ${lastNpcMessage.content}` : "(none yet)"}

Last learner message in the main scene:
${lastLearnerMessage ? `[Learner] ${lastLearnerMessage.content}` : "(none yet)"}

Current learner draft in the main composer:
${context.currentDraft?.trim() || "(empty)"}

Roleplay transcript:
${roleplayTranscript(context.roleplayHistory) || "No roleplay messages yet."}

${reviewContext}
`.trim();
}

function coachToolInstruction(toolType: RoleplayCoachToolType) {
  switch (toolType) {
    case "meaning":
      return "Explain what the last in-scene message means in plain language. Mention only the key words or implied choice that matter now. Do not suggest a full reply unless the learner asks.";
    case "build_reply":
      return "Collaborate on the learner's reply. Use their current draft when present: identify what already works and one worthwhile adjustment. Then offer one or two viable directions for the reply, including the tradeoff in tone, vocabulary, or directness. Give a few target-language building blocks or a small frame with a blank, never a polished full answer. If the learner is confused, include a repair or clarification fragment as one possible direction.";
    case "situation":
      return "Read the whole exchange, not only the latest line. Briefly explain what the conversation is really about, how it is going, what the other person wants, and the strongest direction for the learner now. Do not compose a reply or give a menu of phrases.";
    case "draft":
      return "Workshop the learner's current draft. First evaluate whether it achieves the learner's likely goal in this exact exchange. Then improve or rewrite their own text with the right vocabulary, tone, and level of directness. If more than one direction is plausible, show one or two complete alternatives and explain the difference, such as clarifying first versus committing politely. Do not ask for a draft: one is provided in context.";
    // Stale tool requests resolve to the new Build reply behavior.
    case "next_move":
    case "check_draft":
    case "repair":
    case "tone":
      return "Collaborate on the learner's reply. Use their current draft when present, help them choose a direction, and give small target-language building blocks without writing a polished full answer.";
    case "review_summary":
      return "The roleplay is complete. Explain the review plainly and briefly. Focus on what mattered most, not every field.";
    case "retry_plan":
      return "The roleplay is complete. Help the learner prepare a retry of the weak moment with one goal, a few useful fragments, and one thing to avoid. Do not write the full answer.";
  }
}

export async function generateRoleplayCoachReply(context: RoleplayCoachContext) {
  return await runCoachTurn({
    mode: context.sessionStatus === "completed" ? "roleplay_review" : "roleplay_live",
    profile: context.profile,
    learningLanguage: context.learningLanguage,
    flowPrompt: buildRoleplayCoachPrompt(context),
    history: coachMessages(context.coachHistory),
    userMessage: context.userMessage,
    temperature: 0.45,
    maxTokens: 350,
  });
}
