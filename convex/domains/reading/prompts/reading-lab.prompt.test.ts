import { describe, expect, it } from "vitest";
import {
  buildReadingLabAuditPrompt,
  buildReadingLabDraftPrompt,
  buildReadingLabFinalPrompt,
  buildReadingLabOrientationPrompt,
  buildReadingLabPlanPrompt,
  readingLabArtifactInstructions,
} from "./reading-lab.prompt";
import { readingLevelPolicy } from "../reading_level_policy";

describe("readingLabArtifactInstructions", () => {
  it("allows natural Markdown without requiring decorative formatting", () => {
    const prompt = readingLabArtifactInstructions("Italian");

    expect(prompt).toContain("Markdown is available, not required");
    expect(prompt).toContain("Never add formatting merely to demonstrate");
    expect(prompt).toContain("standard Markdown");
  });

  it("orients the learner without spoiling or teaching the reading", () => {
    const policy = readingLevelPolicy(3);
    const prompt = buildReadingLabOrientationPrompt({
      learningLanguage: "Italian",
      policy,
      title: "Una scelta",
      reading: "Marta guarda due strade.",
    });

    expect(prompt).toContain("B1 - The Eavesdropper");
    expect(prompt).toContain("Una scelta");
    expect(prompt).toContain("Marta guarda due strade.");
    expect(prompt).toContain("Do not summarize the conclusion");
    expect(prompt).toContain("Preserve the reason to read");
  });

  it("folds draft review into final structuring without generating orientation", () => {
    const prompt = buildReadingLabFinalPrompt({
      context: {
        language: "Italian",
        format: "letter",
        topic: "Dating",
        topicSource: "custom",
        domain: "Social Life",
        targetWords: 120,
        targetParagraphs: 2,
        difficulty: "simple",
        policy: readingLevelPolicy(1),
      },
      plan: "A concrete message between Marta and Luca.",
      draft: { title: "Un messaggio", paragraphs: [{ text: "Marta legge." }] },
    });

    expect(prompt).toContain("First review the draft silently");
    expect(prompt).toContain("participant references");
    expect(prompt).toContain("Comprehensibility comes first");
    expect(prompt).not.toContain("Create a short before-you-read orientation");
  });

  it("gives the planner the concrete beginner ceiling", () => {
    const policy = readingLevelPolicy(1);
    const prompt = buildReadingLabPlanPrompt({
      context: {
        language: "Italian",
        format: "letter",
        topic: "Dating",
        topicSource: "custom",
        domain: "Social Life",
        targetWords: 120,
        targetParagraphs: 2,
        difficulty: "simple",
        policy,
      },
      direction: {
        angle: "a clear choice",
        take: "direct",
        tone: "reflective",
        narrator: "first person",
        contentForm: "personal note",
      },
      nonce: "test",
    });

    expect(prompt).toContain("A1 - Total Stranger");
    expect(prompt).toContain("Use present tense");
    expect(prompt).toContain("5-8 words");
    expect(prompt).toContain("Avoid compound tenses, conditional, subjunctive");
    expect(prompt).toContain("not an abstract argument");
  });

  it("makes the final audit conservative for early learners", () => {
    const prompt = buildReadingLabAuditPrompt({
      context: {
        language: "Italian",
        format: "letter",
        topic: "Dating",
        topicSource: "custom",
        domain: "Social Life",
        targetWords: 120,
        targetParagraphs: 2,
        difficulty: "simple",
        policy: readingLevelPolicy(1),
      },
      artifact: { title: "Una risposta chiara" },
    });

    expect(prompt).toContain("final proficiency and reader-quality gate");
    expect(prompt).toContain("compound tenses");
    expect(prompt).toContain("idea density per sentence");
    expect(prompt).toContain("ordinary concrete nouns");
    expect(prompt).toContain("adult topic must still use beginner language");
    expect(prompt).toContain("passesReaderQuality");
    expect(prompt).toContain("levelViolations");
    expect(prompt).toContain("qualityViolations");
    expect(prompt).toContain("temporal logic");
    expect(prompt).toContain("rather than a checklist");
    expect(prompt).toContain("optional copy-editing");
  });

  it("requires one idea per sentence in beginner drafts", () => {
    const policy = readingLevelPolicy(1);
    const prompt = buildReadingLabDraftPrompt({
      context: {
        language: "Italian",
        format: "letter",
        topic: "Dating",
        topicSource: "custom",
        domain: "Social Life",
        targetWords: 120,
        targetParagraphs: 2,
        difficulty: "simple",
        policy,
      },
      plan: "A concrete message between Marta and Luca.",
      nonce: "test",
    });

    expect(prompt).toContain("every sentence must carry one clear idea");
    expect(prompt).toContain("Do not chain separate ideas");
  });
});
