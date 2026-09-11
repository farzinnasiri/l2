import { describe, expect, it } from "vitest";
import { LANGUAGE_CODES } from "@/domains/learning-profile/languages";
import { composerIdlePromptPool } from "./composer-idle-prompts";

describe("composerIdlePromptPool", () => {
  it("keeps each language's sendable first lines isolated from the others", () => {
    const pools = Object.fromEntries(
      LANGUAGE_CODES.map((language) => [language, composerIdlePromptPool({ name: null, language })]),
    );
    for (const language of LANGUAGE_CODES) {
      for (const other of LANGUAGE_CODES) {
        if (language === other) continue;
        expect(pools[language].some((prompt) => pools[other].includes(prompt))).toBe(false);
      }
    }
  });

  it("adds named lines without replacing the shared pool", () => {
    const unnamed = composerIdlePromptPool({ name: null, language: "it" });
    const named = composerIdlePromptPool({ name: "Test", language: "it" });
    expect(named.length).toBeGreaterThan(unnamed.length);
    expect(unnamed.every((prompt) => named.includes(prompt))).toBe(true);
    expect(named.some((prompt) => prompt.includes("Test") && !unnamed.includes(prompt))).toBe(true);
  });
});
