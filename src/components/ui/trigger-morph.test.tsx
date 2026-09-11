// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { TriggerMorph } from "./trigger-morph";

const presence = vi.hoisted(() => ({ present: true, remove: vi.fn() }));
vi.mock("framer-motion", () => ({
  usePresence: () => [presence.present, presence.remove],
  useReducedMotion: () => false,
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  presence.present = true;
  presence.remove.mockClear();
  delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
});

it("starts collapse without hiding the panel, including when opening is interrupted", () => {
  vi.useFakeTimers();
  const animations: Array<{ frames: Keyframe[]; playState: string; cancel: () => void; onfinish?: () => void }> = [];
  const animate = vi.fn((frames: Keyframe[]) => {
    const animation = { frames, playState: "running", cancel() { this.playState = "idle"; } };
    animations.push(animation);
    return animation;
  });
  // jsdom has no Web Animations implementation. Keep lifecycle and keyframes
  // observable while React runs the real presence effect.
  Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: animate });
  const trigger = document.createElement("button");
  const anchor = { current: trigger };
  const { getByTestId, rerender, unmount } = render(<TriggerMorph anchor={anchor} data-testid="panel" style={{ width: 300, height: 200 }}>Content</TriggerMorph>);
  act(() => vi.runOnlyPendingTimers());
  const panel = getByTestId("panel");
  expect(panel.style.visibility).toBe("visible");
  presence.present = false;
  rerender(<TriggerMorph anchor={anchor} data-testid="panel" style={{ width: 300, height: 200 }}>Content</TriggerMorph>);
  expect(panel.style.visibility).toBe("visible");
  expect(animations).toHaveLength(4);
  expect(trigger.style.visibility).toBe("hidden");
  act(() => animations[2].onfinish?.());
  expect(presence.remove).toHaveBeenCalled();
  unmount();
  expect(trigger.style.visibility).toBe("");
});
