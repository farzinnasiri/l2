import { describe, expect, it } from "vitest";
import type { CoachMessage } from "@/domains/coaching/model";
import { buildNaturalSpeechPrompt } from "../prompts/natural-speech.prompt";
import { buildGeneralConversationModePrompt } from "../prompts/general-conversation.prompt";
import { conversationRotation, ROTATION_LEARNER_TURNS } from "./rotation";

function chat(learnerTurns: number, anchor = "first-message"): CoachMessage[] {
  return Array.from({ length: learnerTurns }, (_, turn) => [
    { id: turn === 0 ? anchor : `u${turn}`, role: "user" as const, content: `turn ${turn}`, createdAt: new Date(0) },
    { id: `a${turn}`, role: "assistant" as const, content: "ok", createdAt: new Date(0) },
  ]).flat();
}

describe("voice prompt rotation", () => {
  it("is stable within a window and changes across windows", () => {
    const start = buildNaturalSpeechPrompt("it", conversationRotation(chat(0), "ciao"));
    const sameWindow = buildNaturalSpeechPrompt("it", conversationRotation(chat(ROTATION_LEARNER_TURNS - 1, "ciao"), "x"));
    expect(conversationRotation(chat(ROTATION_LEARNER_TURNS - 1, "ciao"), "x").window).toBe(0);

    const prompts = new Set(Array.from({ length: 6 }, (_, window) =>
      buildNaturalSpeechPrompt("it", conversationRotation(chat(window * ROTATION_LEARNER_TURNS), "x"))));
    expect(prompts.size).toBeGreaterThan(4);
    expect(start).toBeDefined();
    expect(sameWindow).toBe(buildNaturalSpeechPrompt("it", conversationRotation(chat(ROTATION_LEARNER_TURNS - 1, "ciao"), "x")));
  });

  it("differs between conversations in the same window", () => {
    const a = buildNaturalSpeechPrompt("it", conversationRotation(chat(1, "conversation-a"), "x"));
    const b = buildNaturalSpeechPrompt("it", conversationRotation(chat(1, "conversation-b"), "x"));
    expect(a).not.toBe(b);
  });

  it("always teaches every rule and keeps the frequency table", () => {
    for (let window = 0; window < 8; window += 1) {
      const prompt = buildNaturalSpeechPrompt("it", conversationRotation(chat(window * ROTATION_LEARNER_TURNS), "x"))!;
      const rules = prompt.match(/^\d+\. /gm) ?? [];
      expect(rules).toHaveLength(10);
      expect(prompt).toContain("che (23 per 1,000 words)");
      expect(prompt).toContain("For this stretch of the chat, keep");
    }
  });

  it("rotates the move list but keeps every move", () => {
    const orders = new Set<string>();
    for (let window = 0; window < 6; window += 1) {
      const prompt = buildGeneralConversationModePrompt(conversationRotation(chat(window * ROTATION_LEARNER_TURNS), "x"));
      for (const move of ["react", "ask", "follow_thread", "tease", "opinion", "share", "callback"]) {
        expect(prompt).toContain(`- ${move}:`);
      }
      orders.add([...prompt.matchAll(/^- (\w+):/gm)].map((match) => match[1]).join(","));
    }
    expect(orders.size).toBeGreaterThan(3);
  });
});
