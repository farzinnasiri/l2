import { describe, expect, it } from "vitest";
import type { CoachMessage } from "@/domains/coaching/model";
import { shouldInterveneInQuestionCadence } from "./general-conversation.prompt";

function coachMessage(role: "user" | "assistant", content: string): CoachMessage {
  return { id: `${role}:${content}`, role, content, createdAt: new Date(0) };
}

describe("general conversation question cadence", () => {
  it("intervenes only after an interview-like run", () => {
    const interviewRun = shouldInterveneInQuestionCadence([
      coachMessage("assistant", "Come va?"),
      coachMessage("user", "Bene"),
      coachMessage("assistant", "Che hai fatto oggi?"),
      coachMessage("user", "Ho lavorato"),
      coachMessage("assistant", "Ah, giornata lunga."),
    ]);
    expect(interviewRun).toBe(true);

    expect(shouldInterveneInQuestionCadence([
      coachMessage("assistant", "Come va?"),
      coachMessage("assistant", "Ah, giornata lunga."),
      coachMessage("assistant", "Ci sta. Prenditi una serata tranquilla."),
    ])).toBe(false);
  });
});
