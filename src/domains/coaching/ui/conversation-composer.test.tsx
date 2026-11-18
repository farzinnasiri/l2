// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ConversationComposer } from "./conversation-composer";

vi.mock("@/platform/sensory/sound-effects", () => ({ useSoundEffects: () => ({ playSound: () => {} }) }));
beforeAll(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  window.matchMedia = vi.fn().mockReturnValue({ matches: true, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
});
afterEach(cleanup);
const props = { value: "Un caffè", onChange: vi.fn(), onSend: vi.fn(), language: "it", onInsertCharacter: vi.fn(), onVoice: vi.fn(), onCancelRecording: vi.fn() };

describe("sending from the shared conversation composer", () => {
  it("reserves Enter during composition and Shift Enter for writing, then sends an ordinary Enter", () => {
    const onSend = vi.fn();
    render(<ConversationComposer {...props} onSend={onSend} />);
    const editor = screen.getByRole("textbox");
    fireEvent.keyDown(editor, { key: "Enter", isComposing: true });
    fireEvent.keyDown(editor, { key: "Enter", shiftKey: true });
    expect(onSend).not.toHaveBeenCalled();
    fireEvent.keyDown(editor, { key: "Enter" });
    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it("blocks both keyboard and button sends while help requires learner input or a turn is pending", () => {
    const onSend = vi.fn();
    const { rerender } = render(<ConversationComposer {...props} onSend={onSend} sendBlocked />);
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: /^Send$/ }));
    rerender(<ConversationComposer {...props} onSend={onSend} sending />);
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
    expect(onSend).not.toHaveBeenCalled();
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).disabled).toBe(false);
  });
});
