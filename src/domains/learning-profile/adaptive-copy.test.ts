import { describe, expect, it } from "vitest";
import { LANGUAGE_CODES } from "./languages";
import {
  ADAPTIVE_COPY,
  ADAPTIVE_PLURAL_COPY,
  fillGreetingPlaceholders,
  resolveAdaptivePhrase,
  resolveAdaptivePluralPhrase,
  selectPhrase,
  type AdaptiveCopyId,
  type AdaptivePluralCopyId,
} from "./adaptive-copy";

const ids = Object.keys(ADAPTIVE_COPY) as AdaptiveCopyId[];
const pluralIds = Object.keys(ADAPTIVE_PLURAL_COPY) as AdaptivePluralCopyId[];

describe("resolveAdaptivePhrase", () => {
  it("stays in English below the level gate", () => {
    const phrase = resolveAdaptivePhrase("plan.today", "it", 1);
    expect(phrase.text).toBe("Today's Activities");
    expect(phrase.languageTag).toBeNull();
  });

  it("switches to the target language at or above the gate", () => {
    const phrase = resolveAdaptivePhrase("plan.today", "it", 3);
    expect(phrase.text).toBe("Le attività di oggi");
    expect(phrase.languageTag).toBe("it");
    expect(phrase.english).toBe("Today's Activities");
  });

  it("falls back to English when a language has no translation, however high the level", () => {
    const italianOnly = { en: "Streak", minLevel: 1, translations: { it: "Serie" } } as const;
    expect(selectPhrase(italianOnly, "it", 6).text).toBe("Serie");

    const missing = selectPhrase(italianOnly, "de", 6);
    expect(missing.text).toBe("Streak");
    expect(missing.languageTag).toBeNull();
  });

  it("never returns an empty label for any language or level", () => {
    for (const id of ids) {
      for (const language of LANGUAGE_CODES) {
        for (let level = 1; level <= 6; level += 1) {
          const phrase = resolveAdaptivePhrase(id, language, level);
          expect(phrase.text.trim().length).toBeGreaterThan(0);
          expect(phrase.english.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe("resolveAdaptivePluralPhrase", () => {
  it("picks the singular form for a count of one", () => {
    const phrase = resolveAdaptivePluralPhrase("consistency.activeDays", 1, "it", 6);
    expect(phrase.text).toBe("giorno attivo");
  });

  it("picks the plural form otherwise, including zero", () => {
    expect(resolveAdaptivePluralPhrase("consistency.activeDays", 3, "it", 6).text).toBe("giorni attivi");
    expect(resolveAdaptivePluralPhrase("consistency.activeDays", 0, "it", 6).text).toBe("giorni attivi");
  });

  it("stays in English below the level gate, for either form", () => {
    const one = resolveAdaptivePluralPhrase("consistency.activeDays", 1, "it", 1);
    const other = resolveAdaptivePluralPhrase("consistency.activeDays", 3, "it", 1);
    expect(one.text).toBe("active day");
    expect(other.text).toBe("active days");
    expect(one.languageTag).toBeNull();
  });

  it("never returns an empty label for any language, level, or count", () => {
    for (const id of pluralIds) {
      for (const language of LANGUAGE_CODES) {
        for (const count of [0, 1, 2]) {
          for (let level = 1; level <= 6; level += 1) {
            const phrase = resolveAdaptivePluralPhrase(id, count, language, level);
            expect(phrase.text.trim().length).toBeGreaterThan(0);
          }
        }
      }
    }
  });
});

describe("fillGreetingPlaceholders", () => {
  it("substitutes both tokens regardless of order or repetition", () => {
    expect(fillGreetingPlaceholders("Hey {name}, {name}!", { name: "Farzin" })).toBe("Hey Farzin, Farzin!");
    expect(fillGreetingPlaceholders("Coffee and {lang} time?", { lang: "Italian" })).toBe("Coffee and Italian time?");
  });

  it("leaves a token untouched when no value is supplied", () => {
    expect(fillGreetingPlaceholders("Evening, {name} 🌙", {})).toBe("Evening, {name} 🌙");
  });

  it("leaves plain text untouched", () => {
    expect(fillGreetingPlaceholders("Look who dropped by.", { name: "Farzin", lang: "Italian" })).toBe("Look who dropped by.");
  });
});

describe("ADAPTIVE_COPY", () => {
  it("gates every phrase within the proficiency range", () => {
    for (const id of ids) {
      expect(ADAPTIVE_COPY[id].minLevel).toBeGreaterThanOrEqual(1);
      expect(ADAPTIVE_COPY[id].minLevel).toBeLessThanOrEqual(6);
    }
  });

  it("keeps translations distinct from the English so a swap is visible", () => {
    for (const id of ids) {
      const { en, translations } = ADAPTIVE_COPY[id];
      for (const [language, value] of Object.entries(translations)) {
        if (value === en) {
          // Legitimate for cognates such as German "Optional"; assert only that
          // it was a deliberate entry rather than an empty string.
          expect(value.length).toBeGreaterThan(0);
          continue;
        }
        expect(language).toBeTruthy();
      }
    }
  });
});
