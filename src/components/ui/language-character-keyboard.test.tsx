// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LanguageCharacterKeyboard } from "./language-character-keyboard";

describe("LanguageCharacterKeyboard", () => {
  afterEach(cleanup);

  it("offers the active language characters and inserts the selected character", () => {
    const onInsert = vi.fn();
    render(<LanguageCharacterKeyboard language="it" onInsert={onInsert} />);

    fireEvent.click(screen.getByRole("button", { name: "Italian special characters" }));
    fireEvent.click(screen.getByRole("button", { name: "è" }));

    expect(onInsert).toHaveBeenCalledWith("è");
    expect(screen.queryByRole("button", { name: "ß" })).toBeNull();
  });
});
