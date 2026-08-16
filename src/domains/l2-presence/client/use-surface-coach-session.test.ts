import { describe, expect, it } from "vitest";

import { resolvePendingSurfaceCoachMessages } from "./use-surface-coach-session";

describe("resolvePendingSurfaceCoachMessages", () => {
  it("keeps the pending bubble identity while revealing the reply", () => {
    const messages = resolvePendingSurfaceCoachMessages(
      [
        { id: "pending-user:turn", speaker: "learner", text: "sei fame" },
        { id: "pending-l2:turn", speaker: "l2", text: "", pending: true },
      ],
      "pending-user:turn",
      "pending-l2:turn",
      {
        userMessage: { content: "sei fame" },
        assistantMessage: { content: "Here is the explanation.", expression: "thinking" },
      },
    );

    expect(messages).toEqual([
      { id: "pending-user:turn", speaker: "learner", text: "sei fame" },
      {
        id: "pending-l2:turn",
        speaker: "l2",
        text: "Here is the explanation.",
        expression: "thinking",
        pending: false,
      },
    ]);
  });
});
