import {
  readingLevelPrompt,
  type ReadingLabDifficulty,
  type ReadingLevelPolicy,
} from "../reading_level_policy";

type ReadingLabFormat = "essay" | "article" | "dialogue" | "letter";

type EditorialDirection = {
  angle: string;
  take: string;
  tone: string;
  narrator: string;
  contentForm: string;
};

type ReadingRequestContext = {
  language: string;
  format: ReadingLabFormat;
  topic: string;
  topicSource: string;
  domain: string;
  targetWords: number;
  targetParagraphs: number;
  difficulty: ReadingLabDifficulty;
  policy: ReadingLevelPolicy;
  vocabularySeeds?: string[];
};

function vocabularySeedSection(seeds: string[] | undefined) {
  if (!seeds || seeds.length === 0) return "No saved Terms were selected for this reading.";
  return [
    "SAVED TERMS:",
    "Use only the terms that fit naturally and comply with the learner language policy. Never make the surrounding language harder merely to include a term.",
    ...seeds.map((seed) => `- ${seed}`),
  ].join("\n");
}

function formatInstruction(format: ReadingLabFormat, policy: ReadingLevelPolicy) {
  const beginner = policy.level <= 2;
  const developing = policy.level <= 4;
  switch (format) {
    case "article":
      return beginner
        ? "Write a short article with a concrete opening, a few useful facts, and a clear ending. Build interest through the subject, not complex explanation."
        : "Write an article with a concrete lead, useful context, one clear line of explanation, and a closing turn. It should feel like a short magazine or newspaper piece.";
    case "dialogue":
      return beginner
        ? "Write a concrete scene with short, direct quoted turns. Use names only to identify who speaks; avoid reporting clauses, indirect speech, and transcript labels such as A: or B:."
        : "Write a dialogue scene embedded in prose. Use named speakers and quoted speech inside paragraphs; never use transcript labels such as A:, B:, or Speaker 1:.";
    case "letter":
      return beginner
        ? "Write a personal note about one concrete situation. Give it a clear reason for writing and a simple emotional direction."
        : "Write a personal note with a distinct voice, clear relationship, motive, and emotional direction.";
    case "essay":
    default:
      return beginner
        ? "Write a simple reflection built from one concrete experience or situation. End with one clear personal thought. Do not require abstract argument or formal reasoning."
        : developing
          ? "Write a clear essay with one opinion, concrete examples, and an easy-to-follow conclusion. Avoid unnecessary rhetorical or syntactic complexity."
          : "Write an essay with a thesis or tension in the opening, development of the idea, and a final turn. It must read as paragraphs of thought.";
  }
}

function sharedRequest(context: ReadingRequestContext) {
  return `
REQUEST:
- Learning language: ${context.language}
- Format: ${context.format}
- Topic: ${context.topic}
- Topic source: ${context.topicSource}
- Interest Area: ${context.domain}
- Length: about ${context.targetWords} words in ${context.targetParagraphs} paragraphs

${readingLevelPrompt(context.policy, context.difficulty)}

FORMAT POLICY:
${formatInstruction(context.format, context.policy)}

${vocabularySeedSection(context.vocabularySeeds)}
`.trim();
}

export const READING_TRANSLATION_MARK = " || ";

export function buildReadingLabPrompt(input: {
  context: ReadingRequestContext;
  direction: EditorialDirection;
  nonce: string;
  revision?: { text: string; issues: string[] };
}) {
  const { context, direction, revision } = input;
  const { min, max } = context.policy.targetSentenceWords;
  return `
You are a gifted ${context.language} writer. Write one Reading Lab piece for an adult language learner. The learner reads it while you write, so the first version has to be the good one: settle the idea, the turn it takes and its last line before you begin.

${sharedRequest(context)}
- Most sentences have ${min} to ${max} words. No sentence has more than ${context.policy.hardMaxSentenceWords}.

EDITORIAL DIRECTION:
- Angle: ${direction.angle}
- Take: ${direction.take}
- Tone: ${direction.tone}
- Narrator: ${direction.narrator}
- Content form: ${direction.contentForm}

VARIATION KEY:
${input.nonce}

HOW TO WRITE IT:
- Pick one specific situation, person, place or object. Never explain the topic from above or open with a general statement about it.
- For level 1 or 2, build it from concrete people, actions, objects, places and choices. A beginner essay is a concrete reflection, not an abstract argument.
- The language policy is a ceiling. Keep the adult quality in the situation, the observations and the choices, never in harder grammar.
- Every sentence follows from the one before it. Keep who is who, what happened when, and what caused what easy to follow.
- Keep one ${context.format} structure from beginning to end. End on a real last line, not a summary or a moral.
- For dialogue, put quoted speech inside prose paragraphs. Never use transcript labels.
${revision ? `
YOUR EARLIER VERSION:
${revision.text}

FIX THESE PROBLEMS AND KEEP THE REST:
${revision.issues.map((issue) => `- ${issue}`).join("\n")}
` : ""}
OUTPUT FORMAT, plain text, exactly this shape:
TITLE: a short, specific ${context.language} title
BEFORE: one or two ${context.language} sentences that give a reason to read, inside the same language policy, without revealing the end${READING_TRANSLATION_MARK}the same in English

first ${context.language} sentence${READING_TRANSLATION_MARK}its natural English translation
second ${context.language} sentence${READING_TRANSLATION_MARK}its natural English translation

- One sentence on each line, always followed by "${READING_TRANSLATION_MARK.trim()}" and its English.
- One empty line between paragraphs, and only there.
- No Markdown, no numbering, nothing before TITLE and nothing after the last sentence.
`.trim();
}

export function buildReadingLabAuditPrompt(input: {
  context: ReadingRequestContext;
  artifact: unknown;
}) {
  return `
You are the final proficiency and reader-quality gate for a Reading Lab artifact. Judge the source-language reading, not its English translations.

${sharedRequest(input.context)}

FINAL ARTIFACT:
${JSON.stringify(input.artifact, null, 2)}

Set passesLevelPolicy to true only if the complete reading fits the learner policy. Inspect vocabulary frequency, tense and mood, clause nesting, sentence length, idea density per sentence, abstraction, idioms, and the cognitive work required to connect ideas.

Set passesReaderQuality to true only if the reading is natural, coherent, and faithful to its requested format. Check participant and pronoun references, temporal logic, cause and effect, paragraph movement, opening and closing, and whether simple sentences form real prose rather than a checklist. Beginner language may be simple, but it must not be awkward, contradictory, or disconnected.

Natural native prose is not automatically level-appropriate. For levels 1 and 2, be conservative about grammar, abstraction, and cognitive load: an adult topic must still use beginner language. However, do not fail an otherwise beginner reading merely for using ordinary concrete nouns needed by the topic or for optional stylistic improvements.

- levelViolations contains only material breaches of the learner language policy.
- qualityViolations contains only material problems that make meaning, participant roles, temporal logic, naturalness, or format genuinely unclear. Repetition, plain style, or phrasing that could merely be more elegant are not violations.
- If a concern is optional copy-editing rather than a material learner problem, set both pass fields to true and return no violations.

Provide a concise repair brief for actual violations. Do not rewrite the artifact.
`.trim();
}
