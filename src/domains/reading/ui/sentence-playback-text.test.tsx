// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Speed } from "@/platform/audio/model";
import { SentencePlaybackText } from "./sentence-playback-text";

const mocks = vi.hoisted(() => ({
  playSequence: vi.fn(),
}));

vi.mock("@/platform/audio/tts-context", () => ({
  useTTS: () => ({
    playSequence: mocks.playSequence,
    speed: Speed.Normal,
    currentSpeed: null,
    activeSourceSegmentId: null,
  }),
}));

describe("SentencePlaybackText", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("CSS", {});
    class TestPointerEvent extends MouseEvent {
      pointerType: string;

      constructor(type: string, init: PointerEventInit) {
        super(type, init);
        this.pointerType = init.pointerType ?? "";
      }
    }
    vi.stubGlobal("PointerEvent", TestPointerEvent);
    const range = {
      setStart: vi.fn(),
      setEnd: vi.fn(),
      getClientRects: () => [{ left: 100, right: 220, top: 100, bottom: 124, width: 120, height: 24 }],
      getBoundingClientRect: () => ({ left: 100, right: 220, top: 100, bottom: 124, width: 120, height: 24 }),
      startContainer: document.body,
    };
    vi.spyOn(document, "createRange").mockReturnValue(range as unknown as Range);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("plays a sentence when its highlight is clicked without selecting text", () => {
    render(
      <SentencePlaybackText segments={[{ id: "sentence-1", text: "Uno." }]}>
        <span>Uno.</span>
      </SentencePlaybackText>,
    );
    const container = screen.getByText("Uno.").parentElement;
    if (!container) throw new Error("Missing sentence playback container");

    const pointer = {
      pointerType: "mouse",
      clientX: 150,
      clientY: 112,
    };
    fireEvent.pointerMove(container, pointer);
    fireEvent.pointerUp(container, pointer);

    expect(mocks.playSequence).toHaveBeenCalledWith(
      [{ id: "sentence-1", text: "Uno." }],
      expect.objectContaining({ startIndex: 0 }),
    );
  });
});
