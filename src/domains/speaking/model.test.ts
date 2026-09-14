import { describe, expect, it } from "vitest";
import { groupCaptionFragments, type CaptionFragment } from "./model";

function fragment(input: Partial<CaptionFragment> & Pick<CaptionFragment, "eventId" | "delta" | "receiverSequence">): CaptionFragment {
  return {
    speaker: "learner",
    startMs: input.receiverSequence * 100,
    endMs: input.receiverSequence * 100 + 90,
    ...input,
  };
}

describe("groupCaptionFragments", () => {
  it("preserves exact deltas while grouping nearby fragments from one speaker", () => {
    const blocks = groupCaptionFragments([
      fragment({ eventId: "one", delta: "Vor", receiverSequence: 1 }),
      fragment({ eventId: "two", delta: "rei...", receiverSequence: 2 }),
      fragment({ eventId: "three", delta: " un caffè", receiverSequence: 3 }),
    ]);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]?.text).toBe("Vorrei... un caffè");
    expect(blocks[0]?.fragments.map((item) => item.eventId)).toEqual(["one", "two", "three"]);
  });

  it("keeps overlapping speakers in separate stable blocks", () => {
    const blocks = groupCaptionFragments([
      fragment({ eventId: "learner", delta: "Un attimo", receiverSequence: 1, startMs: 0, endMs: 800 }),
      fragment({ eventId: "l2", delta: "Certo.", receiverSequence: 2, speaker: "l2", startMs: 500, endMs: 900 }),
      fragment({ eventId: "learner-2", delta: " Vorrei...", receiverSequence: 3, startMs: 700, endMs: 1_100 }),
    ]);
    expect(blocks.map((block) => [block.id, block.speaker, block.text])).toEqual([
      ["learner", "learner", "Un attimo"],
      ["l2", "l2", "Certo."],
      ["learner-2", "learner", " Vorrei..."],
    ]);
  });
});
