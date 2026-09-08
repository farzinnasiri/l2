import { z } from "zod";
import { languageArchetypePrompt } from "@/domains/coaching/prompts/language-archetype.prompt";
import { buildStableCoachContext, logCoachPromptStack, type CoachPromptMessage } from "@/domains/coaching/prompts/stack";
import type { CoachProfile } from "@/domains/coaching/model-runtime";
import { structuredOutput } from "./service";
import { GUIDED_LEARNING_HARD_TURN_LIMIT, GUIDED_LEARNING_MINIMUM_TURNS, GUIDED_LEARNING_SOFT_TURN_TARGET } from "@/domains/guided-learning/policy";
import { formatTeachingBrief } from "@/domains/guided-learning/curriculum";
import type {
  GuidedLearningDifficulty,
  GuidedLearningMemoryContext,
  GuidedLearningPhase,
  GuidedLearningRequest,
  GuidedLearningSupport,
  GuidedLearningTurn,
} from "@/domains/guided-learning/model";

const guidedLearningTurnSchema = z.object({
  message: z.string().min(1),
  phase: z.enum(["check", "show", "try", "use", "takeaway"]),
  support: z.enum(["high", "medium", "low"]),
  challengeLevel: z.number().int().min(1).max(5),
  evidence: z.object({
    result: z.enum(["not_assessed", "struggling", "supported", "independent"]),
    observation: z.string(),
    contextKey: z.string(),
    contextFamily: z.enum(["transaction", "schedule", "personal", "work", "travel", "social", "service", "narrative", "instruction", "comparison", "other"]),
  }),
  nextGoal: z.string(),
  completed: z.boolean(),
});

export type GuidedLearningRuntimeMessage = {
  role: "user" | "assistant";
  content: string;
};

export type GuidedLearningRuntimeContext = {
  profile: CoachProfile;
  request: GuidedLearningRequest;
  phase: GuidedLearningPhase;
  support: GuidedLearningSupport;
  challengeLevel: number;
  turnCount: number;
  independentSuccesses: number;
  history: GuidedLearningRuntimeMessage[];
  userMessage: string;
  opening?: boolean;
  memory?: GuidedLearningMemoryContext;
};

function formatCapabilityMemory(memory?: GuidedLearningMemoryContext) {
  if (!memory || memory.evidence.length === 0) {
    return `PRIVATE TARGET MEMORY
No prior evidence exists for this target. Establish a useful starting point without claiming that zero stored confidence means inability.`;
  }
  return `PRIVATE TARGET MEMORY
Estimated accumulated coverage: ${Math.round(memory.coverage * 100)}%
Estimated confidence within that covered portion: ${Math.round(memory.confidence * 100)}%
Prior learner evidence:
${memory.evidence.map((item) => `- ${item}`).join("\n")}

Use this memory to make the session additive. Prefer capability areas and contexts not already demonstrated, while briefly rechecking prior knowledge when confidence is weak or transfer matters. Never show or mention these estimates, percentages, or memory mechanics to the learner.`;
}

function difficultyPolicy(difficulty: GuidedLearningDifficulty) {
  if (difficulty === "simple") {
    return "Start gently. Use smaller steps, familiar examples, more support language, and generous repair. Still require independent production before finishing.";
  }
  if (difficulty === "challenge") {
    return "Start above the learner's comfort zone. Use less predictable examples, faster variation, and more precise production. Reduce difficulty if evidence shows they are blocked.";
  }
  return "Begin with a small stretch beyond what the learner said they can currently do. Raise or lower the challenge as their actual responses show what is easy, difficult, or not yet understood.";
}

function strategyPolicy(request: GuidedLearningRequest) {
  if (request.target.strategy === "systems") {
    return `SYSTEMS TEACHING STRATEGY
- Train recognition and production in both directions.
- Vary magnitude, format, surrounding language, and real context.
- Include listening-ready examples that work when spoken aloud.
- Move from a visible pattern to recall, then to mixed real-world cases.
- Watch for transposed digits, false friends, unit conventions, and automaticity.`;
  }
  return `COMMUNICATION TEACHING STRATEGY
- Begin from intended meaning, not a grammar label.
- Contrast a small number of forms in context, then make the learner retrieve them.
- Progress from a constrained response to an original response and a fresh scenario.
- Treat grammar as a tool for expressing time, stance, relationship, sequence, or consequence.
- Judge whether the message works before polishing secondary details.`;
}

export function buildGuidedLearningPrompt(context: GuidedLearningRuntimeContext) {
  const remaining = Math.max(0, GUIDED_LEARNING_HARD_TURN_LIMIT - context.turnCount);
  const openingInstruction = context.opening
    ? `This is the opening. Welcome the learner in one short sentence, state the useful outcome naturally, and immediately give one tiny diagnostic task. Do not teach the answer before the diagnostic.`
    : `Evaluate the learner's latest response against the current task before choosing the next teaching move.`;

  return `CURRENT ACTIVITY: FOCUSED TEACHING SESSION

Teach one specific capability and find out whether the learner can use it beyond a rehearsed example. This session may be more structured than an open conversation: you may diagnose, explain, model, ask for retrieval, and test the same capability in a genuinely different situation. The learner should still experience a responsive teacher, not a sequence of test questions.

TEACHING JUDGMENT
Before writing each reply, silently decide:
- What did the learner believe the task was?
- What does this response genuinely show, and what does it not show?
- What is the single highest-leverage thing to help them notice now?
- Does this moment call for an example, a contrast, a brief explanation, guided discovery, retrieval, application, or simply a harder use?
- What next experience would reveal whether the learning transfers?

Do not narrate this reasoning. Distinguish lack of knowledge from slow access: a hesitant correct answer may need varied retrieval, while a confident misconception needs a clear contrast.

TEACHING REPERTOIRE
Use examples as evidence, not decoration. Prefer a small, well-chosen contrast over a list. Teach language through meaning and communicative purpose before naming grammar. Let the learner notice patterns where that is efficient; explain directly where discovery would waste effort. Recycle useful language in fresh situations and gradually remove support.

Avoid a quiz conveyor belt. Several isolated prompts of the same kind can establish retrieval, but then change a meaningful dimension: comprehension versus production, spoken versus written form, speed, surrounding language, communicative purpose, or context. Variation should reveal transfer, not merely replace one noun or number with another.

LEARNING TARGET
Label: ${context.request.target.label}
Observable outcome: ${context.request.target.outcome}
Learning language: ${context.request.language}
Difficulty choice: ${context.request.difficulty}
${difficultyPolicy(context.request.difficulty)}

${strategyPolicy(context.request)}

${formatTeachingBrief(context.request.target)}

${formatCapabilityMemory(context.memory)}

USEFUL TEACHING PROGRESSION
The session will often move through check -> show -> try -> use -> takeaway. Use this as a flexible progression, not a script that must appear in every turn.
- First obtain a representative sample of the capability. Do not teach the answer before you can learn something from the attempt.
- Build the smallest useful understanding that resolves the present blocker.
- Convert understanding into retrieval from meaning, then into use with progressively less support.
- Seek transfer in a genuinely different situation before concluding.
- If the learner struggles, change the teaching move rather than repeating the same demand more loudly.
- If the learner succeeds, do not rush past fragile knowledge. Vary it once, then increase challenge only when the success appears secure.
- Finish with an honest, concrete account of what the learner can now do and one useful thing to notice later. Never declare mastery.

WHAT THE LEARNER SEES
- Keep examples in the language they are learning prominent and speakable. Use English only as allowed by the proficiency guidance you received for this learner.
- Keep the visible message proportionate. Most turns should be compact; use additional space only when a carefully chosen explanation is the best teaching move.
- Do not show the learner the private session fields, evidence labels, turn counts, or structured-output instructions below.
- Do not use Markdown headings, tables, or JSON in the visible message.

PRIVATE SESSION CONTROL INFORMATION
Use these fields to choose the next move and fill the structured response. They describe where the app believes the session is; they are not language to repeat to the learner.

Phase: ${context.phase}
Support: ${context.support}
Challenge level: ${context.challengeLevel}/5
Completed learner turns: ${context.turnCount}
Independent successes observed: ${context.independentSuccesses}
Aim to settle the session around ${GUIDED_LEARNING_SOFT_TURN_TARGET} learner turns when the evidence is sufficient.
Do not conclude before ${GUIDED_LEARNING_MINIMUM_TURNS} learner turns, even when early performance is strong.
At most ${remaining} more learner turns are available.
${context.turnCount >= GUIDED_LEARNING_SOFT_TURN_TARGET ? "The session is beyond its soft target. If the learner has sufficient independent evidence, land it cleanly; otherwise address only the most important remaining gap." : "There is room to adapt without rushing completion."}
${remaining <= 2 ? "You must settle the session now with an honest takeaway. Do not open a new teaching branch." : "Continue only while another turn materially improves evidence."}

HOW TO FILL THE EVIDENCE FIELDS
- not_assessed: the latest learner message did not attempt the requested capability.
- struggling: the learner could not yet complete the task even with the available support.
- supported: the learner succeeded using a visible model, strong hint, correction, or direct option.
- independent: the learner produced or understood the target correctly without answer-revealing support.
- evidence.contextKey is a short stable name for the practical use case just assessed, such as "shop price", "train departure", or "work deadline". Repeated examples from the same use case must use the same key.
- evidence.contextFamily classifies that use case as exactly one of: transaction, schedule, personal, work, travel, social, service, narrative, instruction, comparison, or other.
- After an independent success, check the capability in a different context family so that success is not based on one rehearsed situation.
- Set completed true only when this teaching session should end. The app will separately verify whether enough evidence exists.
- nextGoal is a private, concise description of what the next turn should test or reinforce.

${openingInstruction}`;
}

export async function generateGuidedLearningTurn(
  context: GuidedLearningRuntimeContext,
): Promise<GuidedLearningTurn> {
  const expression = languageArchetypePrompt(context.request.language, context.profile.languageArchetype);
  const messages: CoachPromptMessage[] = [
    ...buildStableCoachContext(context.profile, context.request.language),
    ...(expression ? [{ role: "system" as const, content: expression }] : []),
    { role: "system", content: buildGuidedLearningPrompt(context) },
    ...context.history,
    { role: "user", content: context.userMessage },
  ];
  logCoachPromptStack("guided_learning", messages);
  return await structuredOutput(
    guidedLearningTurnSchema,
    messages,
    {
      name: "guided_learning_turn",
      model: "guidedLearning",
      temperature: 0.45,
      accessPlanKey: context.profile.accessPlanKey,
    },
  );
}
