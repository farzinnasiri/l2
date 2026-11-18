import { describe, expect, it } from "vitest";
import type { CoachMessage } from "@/domains/coaching/model";
import { buildRecentMovesPrompt, emojiEveryReply, repeatedOpener, shouldInterveneInQuestionCadence } from "./general-conversation.prompt";

function coachMessage(role: "user" | "assistant", content: string): CoachMessage {
  return { id: `${role}:${content}`, role, content, createdAt: new Date(0) };
}

describe("general conversation question cadence", () => {
  it("intervenes only after back-to-back questions", () => {
    expect(shouldInterveneInQuestionCadence([
      coachMessage("assistant", "Come va?"),
      coachMessage("user", "Bene"),
      coachMessage("assistant", "Che hai fatto oggi?"),
    ])).toBe(true);

    // A question, then a reaction: the learner's next news (salsa tonight!) deserves a question again.
    expect(shouldInterveneInQuestionCadence([
      coachMessage("assistant", "Come va?"),
      coachMessage("user", "Bene"),
      coachMessage("assistant", "Che hai fatto oggi?"),
      coachMessage("user", "Ho lavorato"),
      coachMessage("assistant", "Ah, giornata lunga."),
    ])).toBe(false);
  });
});

describe("recent texture nudges", () => {
  const chat = (...replies: string[]) => replies.flatMap((reply) => [coachMessage("user", `ok ${reply}`), coachMessage("assistant", reply)]);

  it("notices the same opener twice in the last three replies", () => {
    expect(repeatedOpener(chat("eh, giornata lunga", "ahah classico", "eh dai, bene"))).toBe("eh");
    expect(repeatedOpener(chat("eh, giornata lunga", "ahah classico", "chi??"))).toBeUndefined();
  });

  it("notices an emoji on every recent reply", () => {
    expect(emojiEveryReply(chat("chi?? 👀", "nooo 😳", "ahah 😂"))).toBe(true);
    expect(emojiEveryReply(chat("chi?? 👀", "nooo", "ahah 😂"))).toBe(false);
  });

  it("stays silent when nothing repeats", () => {
    expect(buildRecentMovesPrompt(chat("chi??", "nooo 😳", "ahah ok"))).toBeUndefined();
  });
});
