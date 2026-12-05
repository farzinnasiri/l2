import { describe, expect, it } from "vitest";
import {
  normalizedReadingText,
  readingMarkdownToPlainText,
  reconcileReadingMarkdown,
} from "./markdown";

describe("readingMarkdownToPlainText", () => {
  it("keeps language while removing standard editorial Markdown", () => {
    const markdown = [
      "## Una scelta",
      "",
      "> **Poca acqua**, ma *molta energia*.",
      "",
      "1. [Un orto](https://example.com)",
      "2. `Una fattoria`",
    ].join("\n");

    expect(readingMarkdownToPlainText(markdown)).toBe(
      "Una scelta Poca acqua, ma molta energia. Un orto Una fattoria",
    );
  });

  it("normalizes sentence alignment whitespace", () => {
    expect(normalizedReadingText("  Una\n scelta   utile. ")).toBe("Una scelta utile.");
  });

  it("preserves valid formatting and falls back when optional Markdown changes canonical text", () => {
    expect(reconcileReadingMarkdown("Una scelta **utile**.", ["Una scelta utile."])).toBe(
      "Una scelta **utile**.",
    );

    expect(reconcileReadingMarkdown("## Una scelta\n\nTesto diverso.", ["Una scelta utile."])).toBe(
      "Una scelta utile.",
    );
  });

  it("preserves realistic headings, quotes, and lists when sentence text reconstructs them", () => {
    const markdown = [
      "## Una scelta",
      "",
      "> **Poca acqua**, ma *molta energia*.",
      "",
      "- Un orto",
      "- Una fattoria",
    ].join("\n");

    expect(reconcileReadingMarkdown(markdown, [
      "Una scelta",
      "Poca acqua, ma molta energia.",
      "Un orto",
      "Una fattoria",
    ])).toBe(markdown);
  });
});
