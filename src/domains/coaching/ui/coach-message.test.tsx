// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CoachMessageBubble } from "./coach-message";

describe("CoachMessageBubble", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("opens the shared selection interaction for learner-authored text", async () => {
    const onTextSelection = vi.fn();
    render(
      <CoachMessageBubble
        role="user"
        content="Voglio riscrivere questa frase."
        selectionContext={"L2: Che cosa vuoi fare?\nLearner: Voglio riscrivere questa frase."}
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
      context: "L2: Che cosa vuoi fare?\nLearner: Voglio riscrivere questa frase.",
      position: { x: 140, top: 120, bottom: 144 },
    }));
    const highlight = document.querySelector<HTMLElement>("[data-l2-selection-highlight]");
    expect(highlight?.style.left).toBe("100px");
    expect(highlight?.style.width).toBe("80px");
  });

  it("keeps a long conversational context bounded around the selection", async () => {
    const onTextSelection = vi.fn();
    render(
      <CoachMessageBubble
        role="ai"
        content="Qui puoi riscrivere la frase."
        selectionContext={`${"Prima. ".repeat(300)}L2: Qui puoi riscrivere la frase.${" Dopo.".repeat(300)}`}
        onTextSelection={onTextSelection}
      />,
    );

    const selectedParagraph = screen.getByText("Qui puoi riscrivere la frase.");
    const textNode = selectedParagraph.firstChild;
    if (!textNode) throw new Error("Missing L2 message text");
    const range = document.createRange();
    range.setStart(textNode, 9);
    range.setEnd(textNode, 19);
    Object.defineProperty(range, "getBoundingClientRect", {
      value: () => ({ left: 0, width: 10, top: 0, bottom: 10 }),
    });
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);

    fireEvent.pointerUp(selectedParagraph);

    await waitFor(() => expect(onTextSelection).toHaveBeenCalledOnce());
    const context = onTextSelection.mock.calls[0][0].context as string;
    expect(context).toContain("riscrivere");
    expect(context.length).toBeLessThanOrEqual(1600);
  });
});
