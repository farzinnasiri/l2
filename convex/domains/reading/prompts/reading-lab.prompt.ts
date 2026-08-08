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

export function buildReadingLabPlanPrompt(input: {
  context: ReadingRequestContext;
  direction: EditorialDirection;
  nonce: string;
}) {
  return `
You are planning a Reading Lab text for an adult language learner. Plan in ${input.context.language}, but obey the learner language policy while deciding what the piece can realistically express.

${sharedRequest(input.context)}

EDITORIAL DIRECTION:
- Angle: ${input.direction.angle}
- Take: ${input.direction.take}
- Tone: ${input.direction.tone}
- Narrator: ${input.direction.narrator}
- Content form: ${input.direction.contentForm}

VARIATION KEY:
${input.nonce}

Return exactly three genuinely different editorial plans. Each plan must be one paragraph.

For level 1 or 2, plans must be driven by concrete people, actions, objects, places, and choices. A beginner essay is a concrete reflection, not an abstract argument. For every level, choose an interesting adult situation whose linguistic execution can remain inside the learner policy.

Do not write the reading yet.
`.trim();
}

export function buildReadingLabDraftPrompt(input: {
  context: ReadingRequestContext;
  plan: string;
  nonce: string;
}) {
  return `
You are writing the first Reading Lab draft in ${input.context.language}.

${sharedRequest(input.context)}

SELECTED PLAN:
${input.plan}

VARIATION KEY:
${input.nonce}

Write natural, connected ${input.context.format} prose that strictly follows the learner language policy.

Rules:
- The language policy is a ceiling, not a suggestion. Do not introduce advanced grammar to make the prose feel more adult or literary.
- Keep the adult quality in the situation, observations, and choices.
- At level 1 or 2, every sentence must carry one clear idea. Do not chain separate ideas with coordination merely to stay under the word limit.
- Preserve a single text structure from beginning to end.
- Do not use transcript labels or include English translations.
- Return only the requested structured fields.
`.trim();
}

export function buildReadingLabReviewPrompt(input: {
  context: ReadingRequestContext;
  plan: string;
  draft: unknown;
}) {
  return `
You are a strict language-learning editor. Review the draft for comprehensibility first, then genre and naturalness.

${sharedRequest(input.context)}

PLAN:
${input.plan}

DRAFT:
${JSON.stringify(input.draft, null, 2)}

Identify every place where vocabulary, grammar, sentence structure, abstraction, or discourse exceeds the learner policy. Do not approve sophisticated prose merely because it is natural for a native speaker. At level 1, compound tenses, conditional, subjunctive, passive voice, nested clauses, and unexplained abstract language require revision.

Also review:
- whether the requested format is respected;
- whether the piece remains interesting and dignified for an adult;
- whether saved Terms are used naturally;
- whether paragraphs are coherent at the sentence complexity this learner can understand.

Return revision instructions only, not a rewritten text.
`.trim();
}

export function readingLabArtifactInstructions(learningLanguage: string) {
  return `
MARKDOWN:
- Each paragraph has a markdown field containing the reader-visible ${learningLanguage} source.
- Markdown is available, not required. Plain prose is completely valid.
- Use standard Markdown only when it naturally improves the genre: paragraphs, line breaks, headings, lists, blockquotes, bold, italics, links, or thematic breaks.
- Never add formatting merely to demonstrate support. Do not use raw HTML.
- Sentence text is plain ${learningLanguage} without Markdown markers and must reconstruct the visible meaning of its paragraph in reading order.
`.trim();
}

export function buildReadingLabFinalPrompt(input: {
  context: ReadingRequestContext;
  plan: string;
  draft: unknown;
  review: unknown;
}) {
  return `
You are the final Reading Lab editor. Rewrite the draft into a reader-ready artifact using the review.

${sharedRequest(input.context)}

PLAN:
${input.plan}

DRAFT:
${JSON.stringify(input.draft, null, 2)}

REVIEW:
${JSON.stringify(input.review, null, 2)}

${readingLabArtifactInstructions(input.context.language)}

Non-negotiable rules:
- The final source remains inside the learner language policy. Never preserve an elegant sentence that exceeds it.
- Preserve one ${input.context.format} structure throughout.
- Main text is ${input.context.language}; paragraph and sentence translations are English.
- Sentence objects reconstruct the plain visible text of paragraph markdown in order.
- For dialogue, use quoted speech inside prose paragraphs and never transcript labels.
- coachPrompt is one short, level-appropriate instruction shown after the reading.
- Return only the requested structured fields.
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

export function buildReadingLabRepairPrompt(input: {
  context: ReadingRequestContext;
  artifact: unknown;
  issues: string[];
}) {
  return `
You are repairing a Reading Lab artifact that failed its proficiency and quality gates. Return a corrected artifact without explaining your work.

${sharedRequest(input.context)}

ISSUES THAT MUST BE FIXED:
${input.issues.map((issue) => `- ${issue}`).join("\n")}

CURRENT ARTIFACT:
${JSON.stringify(input.artifact, null, 2)}

${readingLabArtifactInstructions(input.context.language)}

Non-negotiable rules:
- Rewrite every violating sentence; do not merely shorten one clause while retaining advanced grammar or vocabulary.
- Independently recheck the entire source text against the learner language policy. Fix violations even if the issue list did not name them individually.
- Keep the adult subject and requested format, but simplify how ideas are expressed.
- Preserve one structure throughout.
- Main text is ${input.context.language}; paragraph and sentence translations are English.
- Sentence objects reconstruct the plain visible text of paragraph markdown in order.
- Return only the requested structured fields.
`.trim();
}

export function readingLabOrientationInstructions(learningLanguage: string, policy: ReadingLevelPolicy) {
  return `
Create a short before-you-read orientation for a ${policy.label} learner reading in ${learningLanguage}.

- targetLanguage: one or two clear sentences in ${learningLanguage}, following the same learner language policy, that introduce the topic or central question.
- english: one or two concise English sentences that make the orientation accessible.
- Do not summarize the conclusion, explain vocabulary, teach grammar, or list details.
- Preserve the reason to read. Keep both fields substantially shorter than the reading.
`.trim();
}
