import { describe, expect, it } from "vitest";
import { LANGUAGE_CODES } from "../languages";
import {
  fillGreetingPlaceholders,
  HOME_GREETING_COPY,
  resolveHomeGreeting,
} from "./home";

describe("Home greeting copy", () => {
  it("has complete language coverage with matching interpolation tokens", () => {
    for (const [id, phrase] of Object.entries(HOME_GREETING_COPY)) {
      const sourceTokens = [...phrase.en.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]).sort();
      for (const language of LANGUAGE_CODES) {
        const translation = phrase.translations[language];
        expect(translation, `${id} is missing ${language}`).toBeTruthy();
        expect([...translation.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]).sort()).toEqual(sourceTokens);
        expect(resolveHomeGreeting(id as keyof typeof HOME_GREETING_COPY, language, 6).languageTag).toBe(language);
      }
    }
  });

  it("fills repeated greeting placeholders", () => {
    expect(fillGreetingPlaceholders("Hey {name}, {name}: {lang}", {
      name: "Farzin",
      lang: "Italiano",
    })).toBe("Hey Farzin, Farzin: Italiano");
  });
});
