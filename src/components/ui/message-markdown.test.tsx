import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MessageMarkdown } from "./message-markdown";

describe("MessageMarkdown", () => {
  it("does not render model-supplied HTML", () => {
    const html = renderToStaticMarkup(
      <MessageMarkdown>{"Before <script>alert('no')</script> after"}</MessageMarkdown>,
    );

    expect(html).not.toContain("<script>");
    expect(html).not.toContain("alert('no')");
  });
});
