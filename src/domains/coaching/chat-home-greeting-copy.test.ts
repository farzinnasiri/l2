import { describe, expect, it } from "vitest";
import { LANGUAGE_CODES } from "@/domains/learning-profile/languages";
import { CHAT_HOME_GREETING_COPY, resolveChatHomeGreeting } from "./chat-home-greeting-copy";

describe("Chat Home greeting copy", () => {
  it("keeps complete language coverage with matching interpolation tokens", () => {
    for (const [id, phrase] of Object.entries(CHAT_HOME_GREETING_COPY)) {
      const sourceTokens = [...phrase.en.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]).sort();
      for (const language of LANGUAGE_CODES) {
        const translation = phrase.translations[language];
        expect(translation, `${id} is missing ${language}`).toBeTruthy();
        expect([...translation.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]).sort()).toEqual(sourceTokens);
        expect(resolveChatHomeGreeting(id as keyof typeof CHAT_HOME_GREETING_COPY, language, 6).languageTag).toBe(language);
      }
    }
  });
});
