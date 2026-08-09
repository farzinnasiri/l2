import { describe, expect, it } from "vitest";
import {
  fallbackReadingLabOrientation,
  finalAuditBlockingIssues,
  finalAuditRepairIssues,
  normalizeReadingLabParagraphs,
  readingLabOrientationSchema,
  withReadingLabOrientationFallback,
} from "./reading_lab";

describe("Reading Lab quality gate", () => {
  it("blocks failed audits even when the model omits violation details", () => {
    expect(finalAuditRepairIssues({
      passesLevelPolicy: false,
      passesReaderQuality: false,
      levelViolations: [],
      qualityViolations: [],
      repairBrief: "",
    })).toEqual([
      "The proficiency audit failed without identifying the sentence-level violations.",
      "The reader-quality audit failed without identifying the coherence or format violations.",
    ]);
  });

  it("accepts only an explicit clean audit", () => {
    expect(finalAuditRepairIssues({
      passesLevelPolicy: true,
      passesReaderQuality: true,
      levelViolations: [],
      qualityViolations: [],
      repairBrief: "",
    })).toEqual([]);
  });

  it("blocks explicit material reader-quality violations after repair", () => {
    const audit = {
      passesLevelPolicy: true,
      passesReaderQuality: false,
      levelViolations: [],
      qualityViolations: ["The conclusion contradicts the opening."],
      repairBrief: "Resolve the contradiction.",
    };

    expect(finalAuditRepairIssues(audit)).toEqual([
      "The conclusion contradicts the opening.",
      "Resolve the contradiction.",
    ]);
    expect(finalAuditBlockingIssues(audit)).toEqual(["The conclusion contradicts the opening."]);
  });

  it("does not fail a repaired reading on an unsupported reader-quality boolean", () => {
    expect(finalAuditBlockingIssues({
      passesLevelPolicy: true,
      passesReaderQuality: false,
      levelViolations: [],
      qualityViolations: [],
      repairBrief: "",
    })).toEqual([]);
  });

  it("continues to block explicit and detail-free proficiency failures", () => {
    expect(finalAuditBlockingIssues({
      passesLevelPolicy: true,
      passesReaderQuality: false,
      levelViolations: ["Sentence 2 exceeds the target grammar."],
      qualityViolations: [],
      repairBrief: "",
    })).toEqual(["Sentence 2 exceeds the target grammar."]);

    expect(finalAuditBlockingIssues({
      passesLevelPolicy: false,
      passesReaderQuality: true,
      levelViolations: [],
      qualityViolations: [],
      repairBrief: "",
    })).toEqual([
      "The proficiency audit failed without identifying the sentence-level violations.",
    ]);
  });

  it("reconciles malformed decoration and reports the fallback", () => {
    const normalized = normalizeReadingLabParagraphs({
      paragraphs: [
        {
          markdown: "## Testo diverso",
          translation: "A useful choice.",
          sentences: [{ text: "Una scelta utile.", translation: "A useful choice." }],
        },
        {
          markdown: "Una scelta **chiara**.",
          translation: "A clear choice.",
          sentences: [{ text: "Una scelta chiara.", translation: "A clear choice." }],
        },
      ],
    });

    expect(normalized.markdownReconciliationCount).toBe(1);
    expect(normalized.paragraphs.map((paragraph) => paragraph.markdown)).toEqual([
      "Una scelta utile.",
      "Una scelta **chiara**.",
    ]);
  });

  it("requires both generated orientation fields to contain text", () => {
    expect(readingLabOrientationSchema.safeParse({
      targetLanguage: "   ",
      english: "Read for the main idea.",
    }).success).toBe(false);
    expect(readingLabOrientationSchema.safeParse({
      targetLanguage: "Leggi per capire la scelta.",
      english: "   ",
    }).success).toBe(false);
  });

  it("keeps a usable orientation when its model request fails", async () => {
    const artifact = {
      title: "Una scelta difficile",
      paragraphs: [{
        markdown: "Marta deve scegliere.",
        translation: "Marta must choose.",
        sentences: [{ text: "Marta deve scegliere.", translation: "Marta must choose." }],
      }],
    };

    await expect(withReadingLabOrientationFallback(
      async () => { throw new Error("orientation unavailable"); },
      artifact,
    )).resolves.toEqual({
      orientation: fallbackReadingLabOrientation(artifact),
      fallbackUsed: true,
    });
  });
});
