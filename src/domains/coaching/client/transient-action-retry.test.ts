import { describe, expect, it, vi } from "vitest";
import { isTransientActionError, runWithOneTransientRetry } from "./transient-action-retry";

describe("transient action retry", () => {
  it("retries a transient server failure once", async () => {
    const action = vi.fn()
      .mockRejectedValueOnce(new Error("[CONVEX A(domains/coaching/actions_interface:sendTurn)] Server Error"))
      .mockResolvedValueOnce("saved turn");

    await expect(runWithOneTransientRetry(action, 0)).resolves.toBe("saved turn");
    expect(action).toHaveBeenCalledTimes(2);
  });

  it("does not retry a domain conflict", async () => {
    const error = new Error("[CONVEX A(domains/coaching/actions_interface:sendTurn)] Server Error: COACH_TURN_CONFLICT");
    const action = vi.fn().mockRejectedValue(error);

    await expect(runWithOneTransientRetry(action, 0)).rejects.toBe(error);
    expect(action).toHaveBeenCalledTimes(1);
  });

  it("recognizes browser transport failures", () => {
    expect(isTransientActionError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isTransientActionError(new Error("ArgumentValidationError"))).toBe(false);
  });
});
