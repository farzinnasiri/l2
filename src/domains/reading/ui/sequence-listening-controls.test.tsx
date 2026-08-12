// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Speed } from "@/platform/audio/model";
import { SequenceListeningControls } from "./sequence-listening-controls";

const mocks = vi.hoisted(() => ({
  pause: vi.fn(),
  playSequence: vi.fn(),
  resume: vi.fn(),
  stop: vi.fn(),
}));

vi.mock("@/platform/audio/tts-context", () => ({
  useTTS: () => ({
    playSequence: mocks.playSequence,
    pause: mocks.pause,
    resume: mocks.resume,
    stop: mocks.stop,
    speed: Speed.Normal,
    isPlaying: true,
    isPaused: false,
    isLoading: false,
    currentSpeed: Speed.Normal,
    activeSegmentId: "sentence-1",
    activeSourceSegmentId: "sentence-1",
    sequenceIndex: 0,
  }),
}));

describe("SequenceListeningControls", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it("keeps a speaker control available to stop and collapse an expanded player", () => {
    render(
      <SequenceListeningControls
        label="reading"
        segments={[
          { id: "sentence-1", text: "Uno." },
          { id: "sentence-2", text: "Due." },
        ]}
      />,
    );

    expect(screen.getByRole("button", { name: "Pause reading audio" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Stop and collapse reading audio" }));

    expect(mocks.stop).toHaveBeenCalledOnce();
  });
});
