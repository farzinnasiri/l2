import { describe, expect, it } from "vitest";
import { readingLevelPolicy, targetReadingLevel, validateReadingLevelFit } from "./reading_level_policy";

describe("ReadingLevelPolicy", () => {
  it("maps reading difficulty onto the supported proficiency range", () => {
    expect(targetReadingLevel(1, "simple")).toBe(1);
    expect(targetReadingLevel(3, "adaptive")).toBe(3);
    expect(targetReadingLevel(3, "challenge")).toBe(4);
    expect(targetReadingLevel(6, "challenge")).toBe(6);
    expect(targetReadingLevel(0, "simple")).toBe(0);
    expect(targetReadingLevel(0, "challenge")).toBe(1);
    expect(targetReadingLevel(9, "adaptive")).toBe(6);
    expect(targetReadingLevel(Number.NaN, "adaptive")).toBe(1);
  });

  it("accepts readable beginner text and rejects both complexity and drill-like fragments", () => {
    const policy = readingLevelPolicy(1);
    const complexIssues = validateReadingLevelFit([
      "Cara Marta, ieri mi hai detto che l'appuntamento era andato bene: avete riso, camminato a lungo, e lui sembrava voler rivederti.",
      "Stamattina, però, sul telefono c'era solo un Ciao.",
      "Hai lasciato il telefono capovolto sul tavolo.",
      "Il caffè si è raffreddato mentre scrivevi Buongiorno e poi cancellavi tutto.",
      "Capisco: rispondere può sembrare un rischio, mentre il silenzio ti protegge.",
      "Eppure penso che oggi il vero lusso non sia essere desiderati, ma essere chiari.",
      "Non capisco quel Ciao.",
      "Può essere timidezza, distrazione o poco interesse.",
      "Forse potresti rispondere: Ciao, ieri sono stata bene.",
      "Tu?",
      "Oppure: Non capisco se vuoi rivedermi.",
      "Non sarebbe una resa.",
      "Ma forse non sarebbe nemmeno la scelta giusta.",
      "Dipende da ciò che desideri.",
      "In ogni caso, una risposta sincera ti aiuterebbe a non restare sola con le domande.",
    ], policy);
    expect(complexIssues).toEqual(expect.arrayContaining([
      expect.stringContaining("hard limit"),
      expect.stringContaining("Too many sentences"),
    ]));

    expect(validateReadingLevelFit([
      "Marta guarda il suo telefono.",
      "Vede un messaggio di Luca.",
      "Il messaggio dice solo: Ciao.",
      "Marta pensa alla sua risposta.",
      "Poi scrive: Ciao, come stai?",
    ], policy)).toEqual([]);

    expect(validateReadingLevelFit([
      "Ciao.",
      "Sono Marta.",
      "Lui è Luca.",
      "Il telefono è qui.",
      "Marta legge il messaggio adesso.",
    ], policy)).toEqual(expect.arrayContaining([
      expect.stringContaining("Too many sentences fall below"),
    ]));
  });
});
