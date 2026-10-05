// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { getFunctionName } from "convex/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Id } from "../../../../convex/_generated/dataModel";
import { SpeakingExperience } from "./speaking-experience";

const server = vi.hoisted(() => ({
  end: vi.fn().mockResolvedValue(null),
  prepare: vi.fn(),
  admit: vi.fn(),
  canStart: false,
}));

vi.mock("@/platform/audio/openai-live-webrtc", () => ({
  prepareOpenAILiveWebRtc: server.prepare,
}));

vi.mock("@/platform/sensory/l2-face/l2-face", () => ({
  L2Face: () => <div />,
}));

vi.mock("@/platform/sensory/sound-effects", () => ({
  useSoundEffects: () => ({ playSound: vi.fn() }),
}));

vi.mock("convex/react", () => ({
  useAction: () => vi.fn(),
  useMutation: (reference: Parameters<typeof getFunctionName>[0]) =>
    getFunctionName(reference).endsWith(":end") ? server.end : server.admit,
  useQuery: (reference: Parameters<typeof getFunctionName>[0], args: unknown) => {
    if (args === "skip") return undefined;
    const name = getFunctionName(reference);
    if (name.endsWith(":availability")) return { canStart: server.canStart };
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
  vi.unstubAllGlobals();
  server.canStart = false;
});

describe("Speaking history", () => {
  it("waits for a deliberate voice choice before requesting the microphone or admitting a paid call", async () => {
    vi.stubGlobal("ResizeObserver", class {
      observe() {}
      unobserve() {}
      disconnect() {}
    });
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: { getItem: vi.fn(() => null), setItem: vi.fn() },
    });
    server.canStart = true;
    server.prepare.mockRejectedValue(new DOMException("Microphone denied", "NotAllowedError"));
    render(<SpeakingExperience learningProfileId={"profile" as Id<"learningProfiles">} voice="meridian" onExit={vi.fn()} />);
    expect(server.prepare).not.toHaveBeenCalled();
    expect(server.admit).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Use my own AI" })).toBeTruthy();
    const help = screen.getByRole("button", { name: "About using your own AI" });
    fireEvent.pointerDown(help, { pointerType: "touch" });
    fireEvent.click(help);
    await screen.findByRole("tooltip");
    expect(server.prepare).not.toHaveBeenCalled();
    expect(server.admit).not.toHaveBeenCalled();
    fireEvent.click(help);
    await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Start in L2" }));
    await waitFor(() => expect(server.prepare).toHaveBeenCalledOnce());
    await screen.findByRole("alert");
    expect(server.admit).not.toHaveBeenCalled();
  });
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
