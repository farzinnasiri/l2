import { describe, expect, it } from "vitest";
import {
  speakingActivityCredits,
  speakingActivityParticipation,
} from "./speaking_participation";
import type { SpeakingTranscriptFragment } from "../speaking/model";

function fragment(
  speaker: "learner" | "l2",
  eventId: string,
  delta: string,
  startMs: number,
  endMs: number,
  receiverSequence: number,
): SpeakingTranscriptFragment {
  return { speaker, eventId, delta, startMs, endMs, receiverSequence };
}

describe("Speaking Activity participation", () => {
  it("credits open conversation after thirty seconds of observed engagement without a linked activity", () => {
    const fragments = [
      fragment("learner", "u1", "Vorrei ordinare un caffè.", 0, 2_000, 1),
      fragment("l2", "a1", "Certo. Quale caffè?", 8_000, 10_000, 2),
      fragment("learner", "u2", "Un cappuccino piccolo, per favore.", 15_000, 17_000, 3),
      fragment("l2", "a2", "Altro?", 22_000, 23_000, 4),
      fragment("learner", "u3", "No grazie, quanto costa?", 27_000, 29_000, 5),
    ];
    const assess = (transcriptComplete = true) => speakingActivityParticipation({
      mode: "open_conversation",
      hasLinkedActivity: false,
      transcriptComplete,
      fragments,
    });
    expect(assess().qualifies).toBe(false);
    fragments.push(fragment("l2", "a3", "Sono tre euro.", 29_500, 30_000, 6));
    expect(assess()).toMatchObject({ qualifies: true, observedInteractionMs: 30_000 });
    expect(assess(false).qualifies).toBe(false);
    // Moving the last reply far away must not turn unattended time into engagement.
    fragments[5] = fragment("l2", "a3", "Sono tre euro.", 600_000, 601_000, 6);
    fragments[3] = fragment("l2", "a2", "Altro?", 55_000, 57_000, 4);
    fragments[4] = fragment("learner", "u3", "No grazie, quanto costa?", 60_000, 63_000, 5);
    expect(assess().observedInteractionMs).toBeLessThan(100_000);
  });

  it("scales battery credit with observed conversation time and caps long sessions", () => {
    expect(speakingActivityCredits(29_999)).toBe(0);
    expect(speakingActivityCredits(30_000)).toBe(0.75);
    expect(speakingActivityCredits(120_000)).toBe(1.5);
    expect(speakingActivityCredits(240_000)).toBe(2.5);
    expect(speakingActivityCredits(900_000)).toBe(2.5);
  });

  it("credits a sustained planned exchange without requiring continuous speech", () => {
    const result = speakingActivityParticipation({
      mode: "planned_practice",
      hasLinkedActivity: true,
      transcriptComplete: true,
      fragments: [
        fragment("learner", "u1", "Vorrei ordinare un caffè.", 0, 1_800, 1),
        fragment("l2", "a1", "Certo. Quale caffè?", 15_000, 18_000, 2),
        fragment("learner", "u2", "Un cappuccino piccolo, per favore.", 40_000, 42_000, 3),
        fragment("l2", "a2", "Altro?", 63_000, 64_000, 4),
        fragment("learner", "u3", "No grazie, quanto costa?", 91_000, 93_000, 5),
      ],
    });

    expect(result).toMatchObject({
      qualifies: true,
      meaningfulGroups: 3,
      meaningfulWords: 13,
      learnerSpeechMs: 5_800,
    });
  });

  it.each([
    ["fillers and backchannels", true, [
      fragment("learner", "u1", "ehm", 0, 1_000, 1),
      fragment("l2", "a1", "Sì?", 30_000, 31_000, 2),
      fragment("learner", "u2", "uh sì", 90_000, 91_000, 3),
      fragment("learner", "u2", "uh sì", 90_000, 91_000, 3),
    ]],
    ["two early answers followed by silence", true, [
      fragment("learner", "u1", "Vorrei un caffè.", 0, 1_500, 1),
      fragment("l2", "a1", "Certo.", 2_000, 2_500, 2),
      fragment("learner", "u2", "Quanto costa?", 3_000, 4_500, 3),
    ]],
    ["incomplete transcript coverage", false, [
      fragment("learner", "u1", "Vorrei ordinare un caffè.", 0, 2_000, 1),
      fragment("l2", "a1", "Certo.", 30_000, 32_000, 2),
      fragment("learner", "u2", "Un cappuccino piccolo per favore.", 55_000, 57_000, 3),
      fragment("l2", "a2", "Altro?", 75_000, 76_000, 4),
      fragment("learner", "u3", "No grazie, quanto costa?", 95_000, 97_000, 5),
    ]],
  ])("rejects %s", (_name, transcriptComplete, fragments) => {
    expect(speakingActivityParticipation({
      mode: "planned_practice",
      hasLinkedActivity: true,
      transcriptComplete: transcriptComplete as boolean,
      fragments: fragments as SpeakingTranscriptFragment[],
    }).qualifies).toBe(false);
  });
});
