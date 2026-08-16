// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReadingSelectionPopover } from "./selection-popover";

const mocks = vi.hoisted(() => ({
  addOrAppendMeaning: vi.fn(),
  getTermMeaning: vi.fn(),
  highlightDelete: vi.fn(),
  highlightGet: vi.fn(),
  highlightSet: vi.fn(),
  play: vi.fn(),
  playSound: vi.fn(),
  stop: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("convex/react", () => ({
  useAction: () => mocks.getTermMeaning,
  useMutation: () => mocks.addOrAppendMeaning,
}));

vi.mock("@/domains/identity/ui/auth-context", () => ({
  useAuth: () => ({ user: { uid: "learner-1" } }),
}));

vi.mock("@/domains/learning-profile/ui/language-context", () => ({
  useLanguage: () => ({ learningProfileId: "profile-1" }),
}));

vi.mock("@/platform/sensory/sound-effects", () => ({
  useSoundEffects: () => ({ playSound: mocks.playSound }),
}));

vi.mock("@/platform/audio/tts-context", () => ({
  useTTS: () => ({
    play: mocks.play,
    stop: mocks.stop,
    isPlaying: false,
    isLoading: false,
    currentText: null,
  }),
}));

vi.mock("sonner", () => ({
  toast: {
    error: mocks.toastError,
  },
}));

const meaning = {
  term: "riscrivere",
  translation: "to rewrite",
  grammaticalContext: "An infinitive used for writing something again.",
  contextTranslation: "She is rewriting the rules.",
};

function renderPopover() {
  return render(
    <ReadingSelectionPopover
      selectedText="riscrivere"
      contextSentence="Sta per riscrivere le regole."
      position={{ x: 300, top: 200, bottom: 224 }}
      onClose={vi.fn()}
    />,
  );
}

describe("ReadingSelectionPopover", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    let currentHighlight: unknown;
    mocks.highlightSet.mockImplementation((_name, highlight) => {
      currentHighlight = highlight;
    });
    mocks.highlightGet.mockImplementation(() => currentHighlight);
    mocks.highlightDelete.mockImplementation(() => {
      currentHighlight = undefined;
      return true;
    });
    mocks.getTermMeaning.mockResolvedValue(meaning);
    mocks.addOrAppendMeaning.mockResolvedValue({
      id: "term-1",
      created: true,
      duplicate: false,
      restored: false,
    });
    Object.defineProperty(globalThis, "CSS", {
      configurable: true,
      value: {
        highlights: {
          delete: mocks.highlightDelete,
          get: mocks.highlightGet,
          set: mocks.highlightSet,
        },
      },
    });
    Object.defineProperty(globalThis, "Highlight", {
      configurable: true,
      value: class TestHighlight {},
    });
  });

  afterEach(cleanup);

  it("preserves the selected range while the shared action popover is open", () => {
    const source = document.createElement("p");
    source.textContent = "Voglio riscrivere questa frase.";
    document.body.appendChild(source);
    const textNode = source.firstChild;
    if (!textNode) throw new Error("Missing selection text");
    const range = document.createRange();
    range.setStart(textNode, 7);
    range.setEnd(textNode, 17);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);

    const view = renderPopover();

    expect(mocks.highlightSet).toHaveBeenCalledWith(
      "l2-text-selection",
      expect.any(Highlight),
    );

    view.unmount();
    expect(mocks.highlightDelete).toHaveBeenCalledWith("l2-text-selection");
    source.remove();
  });

  it("pronounces the learning-language Term from the expanded explanation", async () => {
    renderPopover();
    fireEvent.click(screen.getByRole("button", { name: "Explain" }));
    await screen.findByText("to rewrite");

    fireEvent.click(screen.getByRole("button", { name: "Listen to riscrivere" }));

    expect(mocks.play).toHaveBeenCalledWith("riscrivere");
  });

  it("saves a selected Term directly from the compact pill", async () => {
    renderPopover();

    fireEvent.click(screen.getByRole("button", { name: "Save riscrivere" }));

    await waitFor(() => expect(mocks.addOrAppendMeaning).toHaveBeenCalledWith({
      learningProfileId: "profile-1",
      term: "riscrivere",
      meaning: {
        translation: "to rewrite",
        grammaticalContext: "An infinitive used for writing something again.",
        contextPhrase: "Sta per riscrivere le regole.",
        contextTranslation: "She is rewriting the rules.",
      },
    }));
  });

  it("finishes the save interaction before the network work completes", () => {
    mocks.getTermMeaning.mockReturnValue(new Promise(() => {}));
    renderPopover();

    fireEvent.click(screen.getByRole("button", { name: "Save riscrivere" }));

    expect(screen.getByRole("button", { name: "riscrivere saved" })).toBeTruthy();
  });

  it("notifies the learner if the optimistic save later fails", async () => {
    mocks.addOrAppendMeaning.mockRejectedValue(new Error("Save failed"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    renderPopover();

    fireEvent.click(screen.getByRole("button", { name: "Save riscrivere" }));

    expect(screen.getByRole("button", { name: "riscrivere saved" })).toBeTruthy();
    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith(
        "Term wasn’t saved. Select it to try again.",
      );
    });
    consoleError.mockRestore();
  });
});
