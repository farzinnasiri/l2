import { describe, expect, it } from "vitest";
import { taughtItems } from "./catalog";
import { advance } from "./conversation";
import { nextBrief } from "./cursor";
import { pickSlots, stageOf } from "./journey";
import type { ZoneFlow } from "./tables";

const DAY = 86_400_000;
const flow: ZoneFlow = {
  turn: 0, effort: "tap", calm: false, stretch: 0.5, answered: 0, restAt: 8, written: 0, judge: true,
  topic: 0, onTopic: 0, lastTeach: -9, offered: [], turnStartedAt: 0,
};
const never = () => 0.99;

describe("Zone memory", () => {
  it("owns an item only after recalls two days apart with no miss in between", () => {
    const recalled = (at: number) => ({ key: "x", event: "recalled" as const, at });
    expect(stageOf([{ key: "x", event: "chose", at: 0 }])).toBe("chose");
    expect(stageOf([recalled(0), recalled(DAY)])).toBe("recalled");
    expect(stageOf([recalled(0), recalled(3 * DAY)])).toBe("owned");
    expect(stageOf([recalled(0), { key: "x", event: "missed", at: DAY }, recalled(3 * DAY)])).toBe("recalled");
  });

  it("brings back a missed item before a new one, and only once it has rested", () => {
    const items = taughtItems("it");
    const missed = [{ key: "ore-piccole", event: "missed" as const, at: 0 }];
    expect(pickSlots({ items, traces: missed, maxLevel: 3, now: DAY / 2, random: never })[0]?.key).not.toBe("ore-piccole");
    expect(pickSlots({ items, traces: missed, maxLevel: 3, now: 2 * DAY, random: never })[0]).toMatchObject({ key: "ore-piccole", fresh: false });
  });
});

describe("Zone planning", () => {
  it("never moves the learner to the keyboard because they tap fast and right", () => {
    let current = flow;
    for (let turn = 0; turn < 12; turn += 1) current = advance(current, "tap", "right", current.turnStartedAt + 500);
    expect(current).toMatchObject({ effort: "tap", answered: 12 });
    expect(current.stretch).toBeGreaterThan(flow.stretch);
  });

  it("leaves a chat between lessons and waits before asking for a recall", () => {
    const agenda = { slots: [{ key: "ore-piccole", fresh: true, steps: ["introduce" as const, "use" as const, "recall" as const], done: 0, at: -9 }] };
    const brief = (state: Partial<ZoneFlow>, done = 0, at = -9) =>
      nextBrief({ flow: { ...flow, ...state }, agenda: { slots: [{ ...agenda.slots[0]!, done, at }] }, first: false, hour: "evening", random: never });
    expect(brief({ written: 1, onTopic: 1 })).toMatchObject({ beat: "introduce", item: "ore-piccole", offer: "explain" });
    expect(brief({ written: 2, onTopic: 2, lastTeach: 1 }, 1, 1)).toMatchObject({ beat: "chat" });
    expect(brief({ written: 3, onTopic: 3, lastTeach: 1 }, 1, 1)).toMatchObject({ beat: "use" });
    expect(brief({ written: 4, onTopic: 1, lastTeach: 3 }, 2, 3).beat).toBe("chat");
    expect(brief({ written: 5, onTopic: 2, lastTeach: 3 }, 2, 3)).toMatchObject({ beat: "recall", item: "ore-piccole" });
  });
});
