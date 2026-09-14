import { describe, expect, it, vi } from "vitest";
import { createObserverWorkQueue, persistTranscriptPrefix } from "./observer_work";

describe("Live observer persistence isolation", () => {
  it("continues later writes after one operation exhausts its retries", async () => {
    const gap = vi.fn();
    const later = vi.fn().mockResolvedValue(undefined);
    const queue = createObserverWorkQueue(gap);
    queue.enqueue("USAGE_WRITE_FAILED", vi.fn().mockRejectedValue(new Error("database unavailable")));
    queue.enqueue("BACKEND_USAGE_WRITE_FAILED", later);

    await queue.drain();

    expect(gap).toHaveBeenCalledWith("USAGE_WRITE_FAILED");
    expect(later).toHaveBeenCalledOnce();
  });

  it("retains an unacknowledged transcript batch for a later flush", async () => {
    const pending = ["one", "two"];
    await expect(persistTranscriptPrefix({
      pending,
      maximumBatchSize: 100,
      persist: vi.fn().mockRejectedValue(new Error("database unavailable")),
    })).rejects.toThrow("database unavailable");
    expect(pending).toEqual(["one", "two"]);

    await persistTranscriptPrefix({
      pending,
      maximumBatchSize: 100,
      persist: vi.fn().mockResolvedValue(undefined),
    });
    expect(pending).toEqual([]);
  });
});
