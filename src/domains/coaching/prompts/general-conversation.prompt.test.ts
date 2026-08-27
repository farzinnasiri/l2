import { describe, expect, it } from "vitest";
import type { CoachMessage } from "@/domains/coaching/model";
import { buildGeneralConversationModePrompt, buildQuestionCadencePrompt } from "./general-conversation.prompt";

function coachMessage(role: "user" | "assistant", content: string): CoachMessage {
  return {
    id: `${role}:${content}`,
    role,
    content,
    createdAt: new Date(0),
  };
}

describe("general conversation prompt", () => {
  it("keeps conversation meaning-first without disabling teaching judgment", () => {
    const prompt = buildGeneralConversationModePrompt();

    expect(prompt).toContain("meaning-first, learning-aware conversation");
    expect(prompt).toContain("Often the best move is simply to respond");
    expect(prompt).toContain("smallest useful intervention");
    expect(prompt).toContain("give the learner the benefit of the doubt");
    expect(prompt).toContain("Interpret imperfect language through the meaning");
    expect(prompt).toContain("Questions are optional");
    expect(prompt).toContain("Never ask merely to keep the exchange alive");
    expect(prompt).toContain("never stack questions");
    expect(prompt).toContain("A form may pass unmentioned when the intended meaning is clear");
    expect(prompt).toContain("When the same consequential mistake returns");
    expect(prompt).toContain("Do not repeat the same correction speech");
    expect(prompt).toContain("let the conversation end");
    expect(prompt).toContain("preferred conversational texture determine which expressive forms");
    expect(prompt).toContain("Let the conversation sound spoken and socially alive");
    expect(prompt).toContain("laughter, hesitation sounds, fillers, intensifiers, playful fragments");
    expect(prompt).toContain("an occasional emoji");
    expect(prompt).toContain("often natural to answer with one fitting emoji");
    expect(prompt).toContain("Questions are optional");
    expect(prompt).toContain("never add one as a habitual closing line");
    expect(prompt).toContain("do not mirror automatically");
    expect(prompt).toContain("Do not add them on a quota");
    expect(prompt).not.toContain("two or three words");
    expect(prompt).not.toContain("“wow,”");
  });

  it("keeps light flirting reciprocal and bounded without depending on history", () => {
    const prompt = buildGeneralConversationModePrompt();

    expect(prompt).toContain("only when the learner initiates or clearly reciprocates");
    expect(prompt).toContain("Never use sexual pressure, possession, jealousy, exclusivity, emotional dependency");
    expect(prompt).toContain("Drop the flirtation immediately");
  });

  it("suppresses another question ending after an interview-like run", () => {
    const prompt = buildQuestionCadencePrompt([
      coachMessage("assistant", "Come va?"),
      coachMessage("user", "Bene"),
      coachMessage("assistant", "Che hai fatto oggi?"),
      coachMessage("user", "Ho lavorato"),
      coachMessage("assistant", "Ah, giornata lunga."),
    ]);

    expect(prompt).toContain("Two of your last three replies ended with a question");
    expect(prompt).toContain("without a closing question");
  });

  it("does not force a cadence instruction when questions are already varied", () => {
    expect(buildQuestionCadencePrompt([
      coachMessage("assistant", "Come va?"),
      coachMessage("assistant", "Ah, giornata lunga."),
      coachMessage("assistant", "Ci sta. Prenditi una serata tranquilla."),
    ])).toBeUndefined();
  });
});
