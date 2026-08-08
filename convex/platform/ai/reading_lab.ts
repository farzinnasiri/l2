import { z } from "zod";
import { INTEREST_AREA_LABELS } from "@/domains/learning-profile/profile-options";
import { selectReadingLabScenario } from "@/domains/reading/lab/director";
import { structuredOutput } from "./service";
import type { CoachProfile } from "@/domains/coaching/model-runtime";
import { isLanguageCode, LANGUAGES } from "@/domains/learning-profile/languages";
import { readingMarkdownToPlainText, reconcileReadingMarkdown } from "@/domains/reading/markdown";
import {
  buildReadingLabAuditPrompt,
  buildReadingLabDraftPrompt,
  buildReadingLabFinalPrompt,
  buildReadingLabPlanPrompt,
  buildReadingLabRepairPrompt,
  buildReadingLabReviewPrompt,
  readingLabOrientationInstructions,
} from "../../domains/reading/prompts/reading-lab.prompt";
import {
  readingLevelPolicy,
  targetReadingLevel,
  validateReadingLevelFit,
  type ReadingLabDifficulty,
} from "../../domains/reading/reading_level_policy";

export type ReadingLabFormat = "essay" | "article" | "dialogue" | "letter";
export type ReadingLabLength = "short" | "medium" | "long";
export type { ReadingLabDifficulty } from "../../domains/reading/reading_level_policy";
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
    markdown?: string;
    translation: string;
    sentences: Array<{ text: string; translation: string; index: number }>;
    index: number;
  }>;
  orientation: {
    targetLanguage: string;
    english: string;
  };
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

const auditSchema = z.object({
  passesLevelPolicy: z.boolean(),
  passesReaderQuality: z.boolean(),
  levelViolations: z.array(z.string()).max(8),
  qualityViolations: z.array(z.string()).max(8),
  repairBrief: z.string(),
});

const finalSchema = z.object({
  title: z.string(),
  topic: z.string(),
  hook: z.string(),
  paragraphs: z.array(z.object({
    markdown: z.string(),
    translation: z.string(),
    sentences: z.array(z.object({
      text: z.string(),
      translation: z.string(),
    })).min(1),
  })).min(1),
  coachPrompt: z.string(),
});

const orientationSchema = z.object({
  targetLanguage: z.string(),
  english: z.string(),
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

function languageName(profile: CoachProfile, input: ReadingLabGenerationInput) {
  if (input.language) return input.language;
  if (isLanguageCode(profile.learningLanguage)) return LANGUAGES[profile.learningLanguage].label;
  throw new Error("Learning profile language is missing");
}

function normalizeParagraphs(parsed: z.infer<typeof finalSchema>) {
  return parsed.paragraphs.map((paragraph, paragraphIndex) => {
    const sentenceTexts = paragraph.sentences.map((sentence) => sentence.text);
    const markdown = reconcileReadingMarkdown(paragraph.markdown, sentenceTexts);

    return {
      text: readingMarkdownToPlainText(markdown),
      markdown,
      translation: paragraph.translation,
      index: paragraphIndex,
      sentences: paragraph.sentences.map((sentence, sentenceIndex) => ({
        text: sentence.text,
        translation: sentence.translation,
        index: sentenceIndex,
      })),
    };
  });
}

function countWords(text: string) {
  return text.split(/\s+/).filter(Boolean).length;
}

function flattenText(parsed: z.infer<typeof finalSchema>) {
  return parsed.paragraphs
    .map((paragraph) => paragraph.sentences.map((sentence) => sentence.text.trim()).join(" "))
    .join("\n\n");
}

function validateFinalArtifact(
  parsed: z.infer<typeof finalSchema>,
  input: ReadingLabGenerationInput,
  length: { words: number; paragraphs: number },
  policy: ReturnType<typeof readingLevelPolicy>,
) {
  const issues: string[] = [];
  const text = flattenText(parsed);
  const wordCount = countWords(text);
  const minimumWords = Math.floor(length.words * minimumWordRatio[input.length]);

  if (wordCount < minimumWords) {
    issues.push(`Too short: ${wordCount} words. Target about ${length.words}; minimum acceptable ${minimumWords}.`);
  }

  if (/(^|\n)\s*(?:A|B|Speaker\s+\d+)\s*:/imu.test(text)) {
    issues.push("Transcript labels are not supported. Use quoted speech inside prose paragraphs.");
  }

  if (input.format === "essay" || input.format === "article") {
    const sentenceTexts = parsed.paragraphs.flatMap((paragraph) => paragraph.sentences.map((sentence) => sentence.text));
    const averageSentenceWords = wordCount / Math.max(sentenceTexts.length, 1);
    const shortFragments = sentenceTexts.filter((sentence) => countWords(sentence) <= 3).length;
    if (policy.level >= 3 && averageSentenceWords < 7) {
      issues.push(`${input.format} reads like sentence drills: average sentence length is ${averageSentenceWords.toFixed(1)} words.`);
    }
    if (shortFragments >= 3) {
      issues.push(`${input.format} has too many fragment sentences. Connect ideas into prose.`);
    }
  }

  issues.push(...validateReadingLevelFit(
    parsed.paragraphs.flatMap((paragraph) => paragraph.sentences.map((sentence) => sentence.text)),
    policy,
  ));

  return issues;
}

function finalAuditRepairIssues(audit: z.infer<typeof auditSchema>) {
  if (
    audit.passesLevelPolicy
    && audit.passesReaderQuality
    && audit.levelViolations.length === 0
    && audit.qualityViolations.length === 0
  ) return [];
  return [...audit.levelViolations, ...audit.qualityViolations, audit.repairBrief]
    .map((issue) => issue.trim())
    .filter(Boolean);
}

function unresolvedLevelIssues(audit: z.infer<typeof auditSchema>) {
  if (audit.passesLevelPolicy && audit.levelViolations.length === 0) return [];
  return [...audit.levelViolations, audit.repairBrief].map((issue) => issue.trim()).filter(Boolean);
}

function uniqueIssues(issues: string[]) {
  return [...new Set(issues)];
}

export async function generateReadingLabContent(
  profile: CoachProfile,
  input: ReadingLabGenerationInput,
  onProgress?: (status: "planning" | "drafting" | "reviewing" | "structuring", scenario?: ReadingLabScenarioMeta) => Promise<void>,
): Promise<GeneratedReadingLabContent> {
  const nonce = entropyNonce();
  const level = targetReadingLevel(profile.proficiencyLevel, input.difficulty);
  const policy = readingLevelPolicy(level);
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
  const promptContext = {
    language: lang,
    format: input.format,
    topic: input.topic,
    topicSource: input.topicSource,
    domain: domainLabel,
    targetWords: length.words,
    targetParagraphs: length.paragraphs,
    difficulty: input.difficulty,
    policy,
    vocabularySeeds: input.vocabularySeeds,
  };
  const telemetryProperties = {
    "reading.level": level,
    "reading.difficulty": input.difficulty,
    "reading.format": input.format,
  };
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
    buildReadingLabPlanPrompt({
      context: promptContext,
      direction: {
        angle: `${scenario.angleDirective.label}: ${scenario.angleDirective.instruction}`,
        take: `${scenario.take.label}: ${scenario.take.description}`,
        tone: `${scenario.tone.label}: ${scenario.tone.description}`,
        narrator: `${scenario.narratorMode.label}: ${scenario.narratorMode.instruction}`,
        contentForm: `${scenario.contentForm.label}: ${scenario.contentForm.instruction}`,
      },
      nonce,
    }),
    {
      model: "readingPlanner",
      temperature: 0.85,
      name: "reading_lab_plan",
      accessPlanKey: profile.accessPlanKey,
      telemetryProperties: { ...telemetryProperties, "reading.stage": "plan" },
    },
  );
  const plan = planOptions.plans[Math.floor(Math.random() * planOptions.plans.length)] ?? planOptions.plans[0];

  await onProgress?.("drafting", scenarioMeta);
  const draft = await structuredOutput(
    draftSchema,
    buildReadingLabDraftPrompt({ context: promptContext, plan: plan.plan, nonce }),
    {
      model: "readingWriter",
      temperature: 0.9,
      name: "reading_lab_draft",
      accessPlanKey: profile.accessPlanKey,
      telemetryProperties: { ...telemetryProperties, "reading.stage": "draft" },
    },
  );

  await onProgress?.("reviewing", scenarioMeta);
  const review = await structuredOutput(
    reviewSchema,
    buildReadingLabReviewPrompt({ context: promptContext, plan: plan.plan, draft }),
    {
      model: "readingReviewer",
      temperature: 0.35,
      name: "reading_lab_review",
      accessPlanKey: profile.accessPlanKey,
      telemetryProperties: { ...telemetryProperties, "reading.stage": "review" },
    },
  );

  await onProgress?.("structuring", scenarioMeta);
  let final = await structuredOutput(
    finalSchema,
    buildReadingLabFinalPrompt({ context: promptContext, plan: plan.plan, draft, review }),
    {
      model: "readingStructurer",
      temperature: 0.45,
      name: "reading_lab_final",
      accessPlanKey: profile.accessPlanKey,
      telemetryProperties: { ...telemetryProperties, "reading.stage": "final" },
    },
  );

  let audit = await structuredOutput(
    auditSchema,
    buildReadingLabAuditPrompt({ context: promptContext, artifact: final }),
    {
      model: "readingReviewer",
      temperature: 0.2,
      name: "reading_lab_level_audit",
      accessPlanKey: profile.accessPlanKey,
      telemetryProperties: { ...telemetryProperties, "reading.stage": "audit" },
    },
  );
  let validationIssues = uniqueIssues([
    ...validateFinalArtifact(final, input, length, policy),
    ...finalAuditRepairIssues(audit),
  ]);

  for (let repairAttempt = 1; validationIssues.length > 0 && repairAttempt <= 2; repairAttempt += 1) {
    final = await structuredOutput(
      finalSchema,
      buildReadingLabRepairPrompt({ context: promptContext, artifact: final, issues: validationIssues }),
      {
        model: "readingStructurer",
        temperature: 0.35,
        name: repairAttempt === 1 ? "reading_lab_repair" : "reading_lab_repair_retry",
        accessPlanKey: profile.accessPlanKey,
        telemetryProperties: {
          ...telemetryProperties,
          "reading.stage": "repair",
          "reading.repair_attempt": repairAttempt,
        },
      },
    );

    audit = await structuredOutput(
      auditSchema,
      buildReadingLabAuditPrompt({ context: promptContext, artifact: final }),
      {
        model: "readingReviewer",
        temperature: 0.15,
        name: repairAttempt === 1 ? "reading_lab_repair_audit" : "reading_lab_repair_retry_audit",
        accessPlanKey: profile.accessPlanKey,
        telemetryProperties: {
          ...telemetryProperties,
          "reading.stage": "repair_audit",
          "reading.repair_attempt": repairAttempt,
        },
      },
    );
    validationIssues = uniqueIssues([
      ...validateFinalArtifact(final, input, length, policy),
      ...finalAuditRepairIssues(audit),
    ]);
    const blockingLevelIssues = uniqueIssues([
      ...validateFinalArtifact(final, input, length, policy),
      ...unresolvedLevelIssues(audit),
    ]);
    // A second high-reasoning repair is reserved for the proficiency invariant;
    // optional copy-editing must not turn reading creation into an unbounded loop.
    if (blockingLevelIssues.length === 0) break;
  }

  if (validationIssues.length > 0) {
    const blockingIssues = uniqueIssues([
      ...validateFinalArtifact(final, input, length, policy),
      ...unresolvedLevelIssues(audit),
    ]);
    if (blockingIssues.length > 0) {
      throw new Error(`Reading failed quality validation: ${blockingIssues.join(" ")}`);
    }
  }

  const normalizedParagraphs = normalizeParagraphs(final);
  const orientation = await structuredOutput(
    orientationSchema,
    `
You are preparing a learner to read a finished Reading Lab piece.

TITLE:
${final.title}

READING:
${normalizedParagraphs.map((paragraph) => paragraph.text).join("\n\n")}

${readingLabOrientationInstructions(lang, policy)}

Return only the requested structured fields.
`.trim(),
    {
      model: "readingOrientation",
      temperature: 0.25,
      name: "reading_lab_orientation",
      accessPlanKey: profile.accessPlanKey,
      telemetryProperties: { ...telemetryProperties, "reading.stage": "orientation" },
    },
  );

  return {
    title: final.title,
    topic: final.topic || input.topic,
    hook: final.hook,
    paragraphs: normalizedParagraphs,
    orientation,
    coachPrompt: final.coachPrompt,
    scenario: scenarioMeta,
  };
}
