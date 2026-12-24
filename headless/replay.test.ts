import { expect, it } from "vitest";
import { open } from "./project";
import type { Moment } from "./engine/app";

const STEPS = ["zone", "pick 1", "wait 9s", "pick 2", "ai-slow", "wait 30s", "home", "relaunch", "zone", "wait 2m"];

async function played(seed: number) {
  const app = await open({ seed, at: "21:40" });
  const trail: Pick<Moment, "did" | "at" | "state">[] = [];
  for (const step of STEPS) {
    const { did, at, state } = await app.perform(step);
    trail.push({ did, at, state });
  }
  await app.close();
  return trail;
}

it("plays the same steps the same way whatever ran before, so a failure it reports can be repeated", async () => {
  const alone = await played(5);
  await played(6);
  expect(await played(5)).toEqual(alone);
});
