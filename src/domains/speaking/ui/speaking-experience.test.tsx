// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { getFunctionName } from "convex/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Id } from "../../../../convex/_generated/dataModel";
import { SpeakingExperience } from "./speaking-experience";

const server = vi.hoisted(() => ({
  end: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/platform/sensory/sound-effects", () => ({
  useSoundEffects: () => ({ playSound: vi.fn() }),
}));

vi.mock("convex/react", () => ({
  useAction: () => vi.fn(),
  useMutation: (reference: Parameters<typeof getFunctionName>[0]) =>
    getFunctionName(reference).endsWith(":end") ? server.end : vi.fn(),
  useQuery: (reference: Parameters<typeof getFunctionName>[0]) => {
    const name = getFunctionName(reference);
    if (name.endsWith(":availability")) return { canStart: false };
    if (name.endsWith(":get")) {
      return {
        id: "speaking-history",
        lifecycle: "quarantined",
        startsAt: Date.now() - 120_000,
        hardDeadlineAt: Date.now(),
      };
    }
    if (name.endsWith(":transcript")) {
      return [{
        fragments: [{
          speaker: "learner",
          eventId: "learner-1",
          delta: "Vorrei un caffè.",
          startMs: 0,
          endMs: 1_000,
          receiverSequence: 1,
        }],
      }];
    }
    return undefined;
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Speaking history", () => {
  it("keeps incomplete history read-only and lets the learner return to Chat", () => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: { getItem: vi.fn(() => null), setItem: vi.fn() },
    });
    const onExit = vi.fn();
    const view = render(
      <SpeakingExperience
        learningProfileId={"profile" as Id<"learningProfiles">}
        existingSessionId={"speaking-history" as Id<"speakingSessions">}
        voice="meridian"
        onExit={onExit}
      />,
    );

    expect(document.querySelector('[data-speaking-experience="history"]')).not.toBeNull();
    expect(screen.getByText("Final time is still being confirmed")).toBeTruthy();
    expect(screen.getByText("Vorrei un caffè.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /End/ })).toBeNull();
    screen.getByRole("button", { name: "Back to Chat" }).click();
    expect(onExit).toHaveBeenCalledOnce();

    view.unmount();
    expect(server.end).not.toHaveBeenCalled();
  });
});
