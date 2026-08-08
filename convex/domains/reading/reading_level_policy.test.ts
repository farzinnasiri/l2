import { describe, expect, it } from "vitest";
import {
  readingLevelPolicy,
  targetReadingLevel,
  validateReadingLevelFit,
} from "./reading_level_policy";

describe("ReadingLevelPolicy", () => {
  it("keeps Simple and Adaptive at the learner level and advances Challenge once", () => {
    expect(targetReadingLevel(1, "simple")).toBe(1);
    expect(targetReadingLevel(3, "adaptive")).toBe(3);
    expect(targetReadingLevel(3, "challenge")).toBe(4);
    expect(targetReadingLevel(6, "challenge")).toBe(6);
  });

  it("rejects invalid proficiency state instead of silently generating for level 1", () => {
    expect(() => targetReadingLevel(0, "simple")).toThrow("Invalid proficiency level");
    expect(() => targetReadingLevel(Number.NaN, "adaptive")).toThrow("Invalid proficiency level");
  });

  it("allows concrete topic vocabulary without turning the source into a lesson", () => {
    const policy = readingLevelPolicy(1);

    expect(policy.vocabulary).toContain("concrete topic nouns");
    expect(policy.features).toContain("Do not interrupt the source text with teaching explanations");
    expect(policy.contentStrategy).toContain("at most two named people");
    expect(policy.contentStrategy).toContain("narrated naturally in the present");
  });

  it("rejects the reported Italian reading as level 1 by sentence length", () => {
    const sentences = [
      "Cara Marta, ieri mi hai detto che l’appuntamento era andato bene: avete riso, camminato a lungo, e lui sembrava voler rivederti.",
      "Stamattina, però, sul telefono c’era solo un «Ciao».",
      "Hai lasciato il telefono capovolto sul tavolo.",
      "Il caffè si è raffreddato mentre scrivevi «Buongiorno» e poi cancellavi tutto.",
      "Capisco: rispondere può sembrare un rischio, mentre il silenzio ti protegge.",
      "Eppure penso che oggi il vero lusso non sia essere desiderati, ma essere chiari.",
      "Non capisco quel «Ciao».",
      "Può essere timidezza, distrazione o poco interesse.",
      "Forse potresti rispondere: «Ciao, ieri sono stata bene.",
      "Tu?»",
      "Oppure: «Non capisco se vuoi rivedermi».",
      "Non sarebbe una resa.",
      "Ma forse non sarebbe nemmeno la scelta giusta.",
      "Dipende da ciò che desideri.",
      "In ogni caso, una risposta sincera ti aiuterebbe a non restare sola con le domande.",
    ];

    const issues = validateReadingLevelFit(sentences, readingLevelPolicy(1));

    expect(issues).toEqual(expect.arrayContaining([
      expect.stringContaining("hard limit"),
      expect.stringContaining("Too many sentences"),
    ]));
  });

  it("accepts a compact beginner passage", () => {
    const issues = validateReadingLevelFit([
      "Marta guarda il suo telefono.",
      "Vede un messaggio di Luca.",
      "Il messaggio dice solo: Ciao.",
      "Marta pensa alla sua risposta.",
      "Poi scrive: Ciao, come stai?",
    ], readingLevelPolicy(1));

    expect(issues).toEqual([]);
  });

  it("rejects sentence-drill rhythm when most sentences are below the target", () => {
    const issues = validateReadingLevelFit([
      "Ciao.",
      "Sono Marta.",
      "Lui è Luca.",
      "Il telefono è qui.",
      "Marta legge il messaggio adesso.",
    ], readingLevelPolicy(1));

    expect(issues).toEqual(expect.arrayContaining([expect.stringContaining("Too many sentences fall below")]));
  });
});
