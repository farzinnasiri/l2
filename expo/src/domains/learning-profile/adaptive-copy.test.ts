import { describe, expect, it } from "vitest";
import { LANGUAGE_CODES } from "@shared/learning-profile/languages";
import {
  ADAPTIVE_COPY,
  ADAPTIVE_PLURAL_COPY,
  resolveAdaptivePhrase,
  resolveAdaptivePluralPhrase,
  type AdaptiveCopyId,
  type AdaptivePluralCopyId,
} from "./adaptive-copy";

const ids = Object.keys(ADAPTIVE_COPY) as AdaptiveCopyId[];
const pluralIds = Object.keys(ADAPTIVE_PLURAL_COPY) as AdaptivePluralCopyId[];

function interpolationTokens(value: string) {
  return [...value.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]).sort();
}

describe("adaptive copy registry", () => {
  it("keeps every entry valid and resolvable", () => {
    for (const id of ids) {
      const phrase = ADAPTIVE_COPY[id];
      expect(phrase.minLevel, id).toBeGreaterThanOrEqual(1);
      expect(phrase.minLevel, id).toBeLessThanOrEqual(6);
      for (const language of LANGUAGE_CODES) {
        for (let level = 1; level <= 6; level += 1) {
          const resolved = resolveAdaptivePhrase(id, language, level);
          expect(resolved.text.trim(), `${id}:${language}:${level}`).not.toBe("");
          expect(resolved.english.trim(), `${id}:en`).not.toBe("");
        }
      }
    }

    for (const id of pluralIds) {
      const phrase = ADAPTIVE_PLURAL_COPY[id];
      expect(phrase.minLevel, id).toBeGreaterThanOrEqual(1);
      expect(phrase.minLevel, id).toBeLessThanOrEqual(6);
      for (const language of LANGUAGE_CODES) {
        for (const count of [0, 1, 2]) {
          const resolved = resolveAdaptivePluralPhrase(id, count, language, 6);
          expect(resolved.text.trim(), `${id}:${language}:${count}`).not.toBe("");
        }
      }
    }
  });

  it("keeps translations complete with matching interpolation tokens", () => {
    for (const id of ids) {
      const phrase = ADAPTIVE_COPY[id];
      const sourceTokens = interpolationTokens(phrase.en);
      for (const language of LANGUAGE_CODES) {
        const translation = phrase.translations[language];
        expect(translation, `${id} is missing ${language}`).toBeTruthy();
        expect(interpolationTokens(translation), `${id} has mismatched ${language} placeholders`)
          .toEqual(sourceTokens);
      }
    }

    for (const id of pluralIds) {
      const phrase = ADAPTIVE_PLURAL_COPY[id];
      for (const form of ["one", "other"] as const) {
        const sourceTokens = interpolationTokens(phrase.en[form]);
        for (const language of LANGUAGE_CODES) {
          const translation = phrase.translations[language][form];
          expect(interpolationTokens(translation), `${id}.${form} has mismatched ${language} placeholders`)
            .toEqual(sourceTokens);
        }
      }
    }
  });
});
