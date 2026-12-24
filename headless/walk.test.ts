import { expect, it } from "vitest";
import { describeBroken, walk } from "./engine/walk";
import { open, rules } from "./project";

it("keeps every rule while someone uses L2 at random", async () => {
  const { broken, used } = await walk({ open, rules, walks: 40 });
  expect(broken && describeBroken(broken)).toBeNull();
  expect(Object.keys(used)).toEqual(expect.arrayContaining(["zone", "pick", "fill", "type", "send", "help", "skip", "finish", "more", "chat", "say", "retry", "discard", "reopen", "connection-drops"]));
}, 60_000);
