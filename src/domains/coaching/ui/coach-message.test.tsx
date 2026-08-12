// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CoachMessageBubble } from "./coach-message";

describe("CoachMessageBubble", () => {
  afterEach(cleanup);

  it("opens the shared selection interaction for learner-authored text", async () => {
    const onTextSelection = vi.fn();
    render(
      <CoachMessageBubble
        role="user"
        content="Voglio riscrivere questa frase."
        onTextSelection={onTextSelection}
      />,
    );

    const message = screen.getByText("Voglio riscrivere questa frase.");
    const textNode = message.firstChild;
    if (!textNode) throw new Error("Missing learner message text");
    const range = document.createRange();
    range.setStart(textNode, 7);
    range.setEnd(textNode, 17);
    Object.defineProperty(range, "getBoundingClientRect", {
      value: () => ({ left: 100, width: 80, top: 120, bottom: 144 }),
    });
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);

    fireEvent.pointerUp(message);

    await waitFor(() => expect(onTextSelection).toHaveBeenCalledWith({
      text: "riscrivere",
      context: "Voglio riscrivere questa frase.",
      position: { x: 140, top: 120, bottom: 144 },
    }));
  });
});
