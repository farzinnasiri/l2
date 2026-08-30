// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Id } from "../../../../convex/_generated/dataModel";
import { AutoOverlayProvider } from "@/platform/browser/auto-overlay-provider";

vi.mock("convex/react", () => ({
  useMutation: () => vi.fn(),
}));

vi.mock("framer-motion", async (importOriginal) => {
  const original = await importOriginal<typeof import("framer-motion")>();
  return { ...original, useReducedMotion: () => true };
});

vi.mock("@/platform/sensory/sound-effects", () => ({
  useSoundEffects: () => ({ playSound: vi.fn() }),
}));

vi.mock("@/domains/vocabulary/ui/everyday-journey-start-dialog", () => ({
  EverydayJourneyStartDialog: () => null,
}));

vi.mock("@/domains/vocabulary/client/everyday-journey-observability", () => ({
  captureEverydayJourneyFailure: vi.fn(),
  captureEverydayJourneyInteraction: vi.fn(),
}));

import { EverydayJourneyCard } from "./everyday-journey-card";

const journey = {
  id: "journey-1",
  status: "active",
  activePriority: 1,
  canUnlockNext: false,
  bands: [
    { priority: 1, mastered: 0, introduced: 20, unlocked: true, active: true },
    { priority: 2, mastered: 0, introduced: 0, unlocked: false, active: false },
    { priority: 3, mastered: 0, introduced: 0, unlocked: false, active: false },
    { priority: 4, mastered: 0, introduced: 0, unlocked: false, active: false },
  ],
};

describe("EverydayJourneyCard", () => {
  afterEach(cleanup);

  it("renders the Journey progress supplied by Home without a second loading phase", () => {
    render(
      <AutoOverlayProvider priorities={{ everydayUnlock: 40 }}>
        <EverydayJourneyCard
          learningProfileId={"profile-1" as Id<"learningProfiles">}
          journey={journey}
        />
      </AutoOverlayProvider>,
    );

    expect(screen.getByText("Essential · 20/250 introduced")).toBeTruthy();
  });
});
