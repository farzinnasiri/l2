import { describe, expect, it, vi } from "vitest";
import { dispatchReminderCandidates } from "./commitment_reminder_dispatch";

describe("dispatchReminderCandidates", () => {
  it("keeps later independent candidates after the first send fails", async () => {
    const send = vi.fn(async (item: { learningProfileId: string; id: string }) => {
      if (item.id === "first") throw new Error("provider unavailable");
      if (item.id === "second") return "enqueued" as const;
      return "skipped" as const;
    });

    const summary = await dispatchReminderCandidates(
      [
        { learningProfileId: "profile-a", id: "first" },
        { learningProfileId: "profile-b", id: "second" },
        { learningProfileId: "profile-c", id: "third" },
      ],
      send,
    );

    expect(send).toHaveBeenCalledTimes(3);
    expect(summary).toMatchObject({
      attempted: 3,
      enqueued: 1,
      skipped: 1,
      alreadyEnqueued: 0,
      failed: 1,
      firstFailedProfileId: "profile-a",
      firstFailedPhase: "send",
      firstError: "provider unavailable",
    });
  });
});
