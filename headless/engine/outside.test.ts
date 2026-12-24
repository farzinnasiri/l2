import { expect, it, vi } from "vitest";
import { fenceNetwork, type Tape } from "./outside";

async function askedTwice(tape: Tape) {
  const live = { tape, capUsd: 1, allows: () => true, usd: () => 0.01 };
  const network = fenceNetwork({ answer: () => undefined, live });
  const ask = async () => await (await fetch("https://ai.test/", { method: "POST", body: "same question" })).json() as number;
  const answers = [await ask(), await ask()];
  network.release();
  return answers;
}

it("tapes a repeated live request separately, so a second attempt is not handed the answer that was just rejected", async () => {
  let calls = 0;
  const real = vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(calls += 1));
  const tape: Tape = {};
  expect(await askedTwice(tape)).toEqual([1, 2]);
  expect(await askedTwice(tape)).toEqual([1, 2]);
  expect(calls).toBe(2);
  real.mockRestore();
});
