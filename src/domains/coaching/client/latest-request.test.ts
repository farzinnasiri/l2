import { describe, expect, it } from "vitest";
import { createLatestRequestGate } from "./latest-request";

describe("createLatestRequestGate", () => {
  it("keeps only the latest request current", () => {
    const gate = createLatestRequestGate();
    const first = gate.start();
    const second = gate.start();

    expect(first.isCurrent()).toBe(false);
    expect(second.isCurrent()).toBe(true);
  });

  it("invalidates in-flight requests so stale results can be ignored", () => {
    const gate = createLatestRequestGate();
    const pending = gate.start();
    gate.invalidate();

    expect(pending.isCurrent()).toBe(false);
    expect(gate.start().isCurrent()).toBe(true);
  });
});
