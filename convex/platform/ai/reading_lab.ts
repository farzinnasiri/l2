import { z } from "zod";
import { INTEREST_AREA_LABELS, PROFICIENCY_LEVELS } from "@/domains/learning-profile/profile-options";
import { selectReadingLabScenario } from "@/domains/reading/lab/director";
import { structuredOutput } from "@/platform/ai/service";
import type { CoachProfile } from "@/domains/coaching/model-runtime";
import { isLanguageCode, LANGUAGES } from "@/domains/learning-profile/languages";

export type ReadingLabFormat = "essay" | "article" | "dialogue" | "letter";
export type ReadingLabLength = "short" | "medium" | "long";
export type ReadingLabDifficulty = "simple" | "adaptive" | "challenge";
export type ReadingLabTopicSource = "interest" | "adjacent" | "custom" | "surprise";

export type ReadingLabGenerationInput = {
  format: ReadingLabFormat;
  topic: string;
  topicSource: ReadingLabTopicSource;
  interestAreaId?: string;
  length: ReadingLabLength;
  difficulty: ReadingLabDifficulty;
  language: string;
  vocabularySeeds?: string[];
};

export type ReadingLabScenarioMeta = {
  topic: string;
  interestAreaId: string;
  isExploration: boolean;
  angle: string;
  take: string;
  tone: string;
  targetWordCount: number;
  targetLevel: number;
  entropyNonce: string;
};

export type GeneratedReadingLabContent = {
  title: string;
  topic: string;
  hook: string;
  paragraphs: Array<{
    text: string;
    translation: string;
    sentences: Array<{ text: string; translation: string; index: number }>;
    index: number;
  }>;
  coachPrompt: string;
  scenario: ReadingLabScenarioMeta;
};

const planSchema = z.object({
  plans: z.array(z.object({
    plan: z.string(),
  })).length(3),
});

const draftSchema = z.object({
  title: z.string(),
  paragraphs: z.array(z.object({ text: z.string() })).min(1).max(8),
});

const reviewSchema = z.object({
  verdict: z.string(),
  revisionBrief: z.string(),
  requiredChanges: z.array(z.string()).min(2).max(8),
});

const finalSchema = z.object({
  title: z.string(),
  topic: z.string(),
  hook: z.string(),
  paragraphs: z.array(z.object({
    text: z.string(),
    translation: z.string(),
    sentences: z.array(z.object({
      text: z.string(),
      translation: z.string(),
    })).min(1),
  })).min(1),
  coachPrompt: z.string(),
});

const lengthTargets: Record<ReadingLabLength, { words: number; paragraphs: number }> = {
  short: { words: 120, paragraphs: 2 },
  medium: { words: 220, paragraphs: 3 },
  long: { words: 380, paragraphs: 5 },
};

const minimumWordRatio: Record<ReadingLabLength, number> = {
  short: 0.8,
  medium: 0.78,
  long: 0.72,
};

function entropyNonce() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function targetLevel(profileLevel: number, difficulty: ReadingLabDifficulty) {
  const base = clamp(profileLevel || 1, 1, 6);
  if (difficulty === "simple") return clamp(base - 1, 1, 6);
  if (difficulty === "challenge") return clamp(base + 1, 1, 6);
  return base;
}

function difficultyInstruction(difficulty: ReadingLabDifficulty, profileLevel: number) {
  if (difficulty === "simple") {
    return "Make the language accessible, but never childish or choppy. Use clear syntax, familiar vocabulary, and natural paragraph flow.";
  }
  if (difficulty === "challenge") {
    return "Make it more challenging than the default: richer syntax, a few native turns of phrase, and denser argument flow without becoming obscure.";
  }
  if (profileLevel <= 2) {
    return "Adaptive default: keep the language readable for an early learner, but preserve the genre. Avoid sentence drills and baby prose.";
  }
  return "Adaptive default: sit clearly but safely outside comfort, with native phrasing and controlled complexity.";
}

function formatInstruction(format: ReadingLabFormat) {
  switch (format) {
    case "article":
      return "Write as an article: a concrete lead, useful context, one clear line of explanation, and a closing turn. It should feel like a short magazine/newspaper explainer, not advice notes.";
    case "dialogue":
      return "Write as a dialogue scene embedded in prose. Use named speakers and quoted speech inside paragraphs, but never use transcript labels like A:, B:, Speaker 1:, or chat-log formatting. Keep the same structure from beginning to end.";
    case "letter":
      return "Write as a personal note with a distinct voice and emotional logic.";
    case "essay":
    default:
      return "Write as an essay: a thesis or tension in the opening, development of the idea, and a final turn. It must read as paragraphs of thought, not a scene, list, diary note, or article.";
  }
}

function formatQualityInstruction(format: ReadingLabFormat) {
  switch (format) {
    case "essay":
      return [
        "ESSAY QUALITY BAR:",
        "- The piece must make an argument or reflection, not merely describe a scene.",
        "- Each paragraph should develop an idea with connected sentences.",
        "- Avoid one-line paragraph rhythm. Avoid a chain of simple observations.",
        "- Concrete images are allowed only when they serve the argument.",
      ].join("\n");
    case "article":
      return [
        "ARTICLE QUALITY BAR:",
        "- The piece must explain something concrete with context and a point of view.",
        "- Include a lead, context, and consequence. Do not write generic tips.",
        "- Avoid one-line paragraph rhythm. Avoid a chain of simple observations.",
      ].join("\n");
    case "dialogue":
      return [
        "DIALOGUE QUALITY BAR:",
        "- The dialogue must sound like plausible people in a specific situation.",
        "- Give the speakers a reason to disagree, misunderstand, joke, or change their mind.",
        "- Avoid repetitive call-and-response.",
      ].join("\n");
    case "letter":
      return [
        "LETTER QUALITY BAR:",
        "- The letter must have a clear relationship, motive, and emotional direction.",
        "- It should feel addressed to someone, not like a generic explanation.",
      ].join("\n");
  }
}

function languageName(profile: CoachProfile, input: ReadingLabGenerationInput) {
  if (input.language) return input.language;
  if (isLanguageCode(profile.learningLanguage)) return LANGUAGES[profile.learningLanguage].label;
  throw new Error("Learning profile language is missing");
}

function levelName(level: number) {
  return PROFICIENCY_LEVELS.find((entry) => entry.id === level)?.title ?? `Level ${level}`;
}

function vocabularySeedSection(seeds: string[] | undefined) {
  if (!seeds || seeds.length === 0) return "No saved vocabulary seeds were selected for this run.";
  return [
    "SAVED VOCABULARY SEEDS:",
    "Use several of these naturally when they fit. Keep the exact target-language term intact when used, but do not force awkward usage.",
    ...seeds.map((seed) => `- ${seed}`),
  ].join("\n");
}

function normalizeParagraphs(parsed: z.infer<typeof finalSchema>) {
  return parsed.paragraphs.map((paragraph, paragraphIndex) => ({
    text: paragraph.text,
    translation: paragraph.translation,
    index: paragraphIndex,
    sentences: paragraph.sentences.map((sentence, sentenceIndex) => ({
      text: sentence.text,
      translation: sentence.translation,
      index: sentenceIndex,
    })),
  }));
}

function countWords(text: string) {
  return text.split(/\s+/).filter(Boolean).length;
}

function flattenText(parsed: z.infer<typeof finalSchema>) {
  return parsed.paragraphs.map((paragraph) => paragraph.text).join("\n\n");
}

function validateFinalArtifact(
  parsed: z.infer<typeof finalSchema>,
  input: ReadingLabGenerationInput,
  length: { words: number; paragraphs: number },
) {
  const issues: string[] = [];
  const text = flattenText(parsed);
  const wordCount = countWords(text);
  const minimumWords = Math.floor(length.words * minimumWordRatio[input.length]);

  if (wordCount < minimumWords) {
    issues.push(`Too short: ${wordCount} words. Target about ${length.words}; minimum acceptable ${minimumWords}.`);
  }

  if (input.format !== "dialogue" && /[«"].+?[»"]/.test(text) && parsed.paragraphs[0]?.text.includes("dice")) {
    issues.push(`Format drift: requested ${input.format}, but the piece opens like dialogue. Use the requested format.`);
  }

  if (input.format === "essay" || input.format === "article") {
    const sentenceTexts = parsed.paragraphs.flatMap((paragraph) => paragraph.sentences.map((sentence) => sentence.text));
    const averageSentenceWords = wordCount / Math.max(sentenceTexts.length, 1);
    const shortFragments = sentenceTexts.filter((sentence) => countWords(sentence) <= 3).length;
    if (averageSentenceWords < 7) {
      issues.push(`${input.format} reads like sentence drills: average sentence length is ${averageSentenceWords.toFixed(1)} words.`);
    }
    if (shortFragments >= 3) {
      issues.push(`${input.format} has too many fragment sentences. Connect ideas into prose.`);
    }
  }

  for (const [paragraphIndex, paragraph] of parsed.paragraphs.entries()) {
    const reconstructed = paragraph.sentences.map((sentence) => sentence.text.trim()).join(" ").replace(/\s+/g, " ").trim();
    const paragraphText = paragraph.text.replace(/\s+/g, " ").trim();
    if (reconstructed !== paragraphText) {
      issues.push(`Paragraph ${paragraphIndex + 1} sentence objects do not reconstruct the paragraph text exactly.`);
    }
  }

  return issues;
}

export async function generateReadingLabContent(
  profile: CoachProfile,
  input: ReadingLabGenerationInput,
  onProgress?: (status: "planning" | "drafting" | "reviewing" | "structuring", scenario?: ReadingLabScenarioMeta) => Promise<void>,
): Promise<GeneratedReadingLabContent> {
  const nonce = entropyNonce();
  const level = targetLevel(profile.proficiencyLevel, input.difficulty);
  const length = lengthTargets[input.length];
  const scenario = selectReadingLabScenario(
    profile,
    Math.floor(Math.random() * 1000),
    {
      topic: input.topic,
      interestAreaId: input.interestAreaId,
      isExploration: input.topicSource === "adjacent" || input.topicSource === "surprise",
    },
    `reading-lab-${nonce}`,
  );
  const lang = languageName(profile, input);
  const domainLabel = INTEREST_AREA_LABELS[scenario.topicInterestAreaId]?.label ?? scenario.topicInterestAreaId;
  const levelTitle = levelName(level);
  const scenarioMeta: ReadingLabScenarioMeta = {
    topic: scenario.topic,
    interestAreaId: scenario.topicInterestAreaId,
    isExploration: scenario.isExploration,
    angle: scenario.angleDirective.label,
    take: scenario.take.label,
    tone: scenario.tone.label,
    targetWordCount: length.words,
    targetLevel: level,
    entropyNonce: nonce,
  };

  await onProgress?.("planning", scenarioMeta);
  const planOptions = await structuredOutput(
    planSchema,
    `
You are an expert ${lang} writer and editor. You understand storytelling, argument, scene, rhythm, cultural references, and the way ${lang} speakers, writers, journalists, and thinkers talk about public and private life.

Think in ${lang}. Plan for a piece that should feel like it belongs in ${lang}, not like a translated exercise.

NON-DETERMINISM NONCE:
${nonce}

REQUEST:
- Learning language: ${lang}
- Format: ${input.format}
- Topic: ${input.topic}
- Topic source: ${input.topicSource}
- Domain: ${domainLabel}
- Length: ${input.length}, about ${length.words} words and ${length.paragraphs} paragraphs

ENTROPY / DIRECTOR PACKAGE:
- Angle: ${scenario.angleDirective.label}: ${scenario.angleDirective.instruction}
- Take: ${scenario.take.label}: ${scenario.take.description}
- Tone: ${scenario.tone.label}: ${scenario.tone.description}
- Narrator: ${scenario.narratorMode.label}: ${scenario.narratorMode.instruction}
- Content form: ${scenario.contentForm.label}: ${scenario.contentForm.instruction}

${vocabularySeedSection(input.vocabularySeeds)}

Return exactly 3 different possible editorial plans.

Each plan must be one paragraph. Do not use bullet points inside the plan.
Each plan should take a real opinion, lens, or narrative angle. Prefer concrete, interesting, culturally plausible approaches over generic summaries.
Think about what ${lang} speakers, writers, journalists, or thinkers might find sharp, funny, tense, humane, controversial, or worth saying about this topic.
Do not write the final piece yet.
`.trim(),
    { model: "readingPlanner", temperature: 0.85, name: "reading_lab_plan", accessPlanKey: profile.accessPlanKey },
  );
  const plan = planOptions.plans[Math.floor(Math.random() * planOptions.plans.length)] ?? planOptions.plans[0];

  await onProgress?.("drafting", scenarioMeta);
  const draft = await structuredOutput(
    draftSchema,
    `
You are the Reading Lab writer. Write the first full draft in ${lang}.

NON-DETERMINISM NONCE:
${nonce}

FORMAT:
${formatInstruction(input.format)}

${formatQualityInstruction(input.format)}

PLAN:
${plan.plan}

${vocabularySeedSection(input.vocabularySeeds)}

CONSTRAINTS:
- Target topic: ${input.topic}
- Target length: about ${length.words} words, ${length.paragraphs} paragraphs
- Readability target: ${level}/6 (${levelTitle})
- ${difficultyInstruction(input.difficulty, profile.proficiencyLevel)}
- Use the plan, but do not sound formulaic.
- If you use a saved vocabulary seed, preserve its exact target-language term.
- Write real prose. Do not make each sentence stand alone as a teaching example.
- Keep one text structure for the whole piece. Do not start as a transcript and then switch into prose.
- Do not use speaker labels like A:, B:, Speaker 1:, or chat-log formatting.
- Do not include English translations yet.

Return only the requested structured fields.
`.trim(),
    { model: "readingWriter", temperature: 0.9, name: "reading_lab_draft", accessPlanKey: profile.accessPlanKey },
  );

  await onProgress?.("reviewing", scenarioMeta);
  const review = await structuredOutput(
    reviewSchema,
    `
You are a strict ${lang} editor. Review this draft for genre integrity, native quality, and readable prose.

USER TARGET:
- Language: ${lang}
- Readability target: ${level}/6 (${levelTitle})
- Difficulty mode: ${input.difficulty}
- Format: ${input.format}
- Topic: ${input.topic}

PLAN:
${plan.plan}

DRAFT:
${JSON.stringify(draft, null, 2)}

${vocabularySeedSection(input.vocabularySeeds)}

Review for:
- grammar and naturalness in ${lang}
- whether the requested format is truly respected
- whether it has a real opinion, tension, or explanatory value
- whether the language is accessible without becoming childish or choppy
- whether saved vocabulary seeds are used naturally and preserved exactly when present
- whether paragraphs read as connected prose rather than isolated sentence drills

Return revision instructions only, not a rewritten piece.
`.trim(),
    { model: "readingReviewer", temperature: 0.35, name: "reading_lab_review", accessPlanKey: profile.accessPlanKey },
  );

  await onProgress?.("structuring", scenarioMeta);
  let final = await structuredOutput(
    finalSchema,
    `
You are the final Reading Lab editor and structurer.

TASK:
Revise the draft using the review, then return the final reader-ready artifact.

LANGUAGE:
- Main text: ${lang}
- Translations: English

REQUEST:
- Format: ${input.format}
- Topic: ${input.topic}
- Length: about ${length.words} words
- Readability target: ${level}/6 (${levelTitle})
- ${difficultyInstruction(input.difficulty, profile.proficiencyLevel)}

${formatQualityInstruction(input.format)}

PLAN:
${plan.plan}

DRAFT:
${JSON.stringify(draft, null, 2)}

REVIEW:
${JSON.stringify(review, null, 2)}

${vocabularySeedSection(input.vocabularySeeds)}

OUTPUT RULES:
- Preserve the final text in ${lang}.
- Produce real ${input.format} prose. The reader may see sentence translations later, but the source text itself must not be written as disconnected teaching sentences.
- Keep one text structure for the whole piece. Do not mix transcript, essay, and notes formats.
- Never use speaker labels like A:, B:, Speaker 1:, or chat-log formatting.
- If the requested format is dialogue, structure it as a scene with quoted speech inside normal paragraphs.
- Preserve any saved vocabulary seed terms that survived the draft unless the review explicitly says they are awkward or wrong.
- Provide paragraph translations in English.
- Break every paragraph into sentence objects with sentence-level English translations.
- Sentence text must reconstruct the paragraph text in order.
- coachPrompt should be one short instruction the coach can say after showing the reading.
- Do not include markdown.
`.trim(),
    { model: "readingStructurer", temperature: 0.45, name: "reading_lab_final", accessPlanKey: profile.accessPlanKey },
  );

  const validationIssues = validateFinalArtifact(final, input, length);
  if (validationIssues.length > 0) {
    final = await structuredOutput(
      finalSchema,
      `
You are repairing a Reading Lab artifact that failed deterministic validation.

Return a corrected final artifact. Do not explain the changes.

LANGUAGE:
- Main text: ${lang}
- Translations: English

REQUEST:
- Format: ${input.format}
- Topic: ${input.topic}
- Target length: about ${length.words} words, ${length.paragraphs} paragraphs
- Readability target: ${level}/6 (${levelTitle})
- ${difficultyInstruction(input.difficulty, profile.proficiencyLevel)}

${formatQualityInstruction(input.format)}

VALIDATION ISSUES TO FIX:
${validationIssues.map((issue) => `- ${issue}`).join("\n")}

CURRENT ARTIFACT:
${JSON.stringify(final, null, 2)}

${vocabularySeedSection(input.vocabularySeeds)}

NON-NEGOTIABLE OUTPUT RULES:
- Keep one structure for the whole piece.
- Essays must have a clear argument, not a dialogue scene.
- Articles must read like an article/explainer with concrete context, not generic advice.
- The source text must read as connected prose, not isolated sentence drills.
- Dialogues must use named speakers and quoted speech inside prose paragraphs, never A:/B: labels.
- Sentence objects must reconstruct paragraph text exactly in order.
- Provide sentence-level and paragraph-level English translations.
- Do not include markdown.
`.trim(),
      { model: "readingStructurer", temperature: 0.45, name: "reading_lab_repair", accessPlanKey: profile.accessPlanKey },
    );

    const remainingIssues = validateFinalArtifact(final, input, length);
    if (remainingIssues.length > 0) {
      throw new Error(`Reading failed quality validation: ${remainingIssues.join(" ")}`);
    }
  }

  return {
    title: final.title,
    topic: final.topic || input.topic,
    hook: final.hook,
    paragraphs: normalizeParagraphs(final),
    coachPrompt: final.coachPrompt,
    scenario: scenarioMeta,
  };
}
