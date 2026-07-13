import { describe, expect, it } from "vitest";
import { buildGeneralChatPersonality } from "./general-chat-prompt";
import { promptTimestamp } from "./coach-runtime";

describe("general chat prompt", () => {
  it("injects the selected onboarding persona without losing app awareness", () => {
    const prompt = buildGeneralChatPersonality({ persona: 3 } as Parameters<typeof buildGeneralChatPersonality>[0], "Italian");
    expect(prompt).toContain("curious");
    expect(prompt).toContain("language-learning application");
    expect(prompt).toContain("Italian");
  });

  it("makes casual conversation shorter and conversation-first", () => {
    const prompt = buildGeneralChatPersonality({ persona: 1 } as Parameters<typeof buildGeneralChatPersonality>[0], "Italian");
    expect(prompt).toContain("one or two short sentences");
    expect(prompt).toContain("Ignore harmless imperfections");
    expect(prompt).toContain("Treat greetings");
    expect(prompt).toContain("not a lesson loop");
  });

  it("formats transcript timestamps as an unambiguous date and time", () => {
    expect(promptTimestamp(new Date("2026-07-11T20:15:16.000Z"))).toBe("2026-07-11 20:15:16 UTC");
  });
});
