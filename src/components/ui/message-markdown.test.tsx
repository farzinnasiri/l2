import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MessageMarkdown } from "./message-markdown";

describe("MessageMarkdown", () => {
  it("renders conversational Markdown structure", () => {
    const html = renderToStaticMarkup(
      <MessageMarkdown>{"A **useful phrase**:\n\n- *Vediamo...*\n- `Fammi pensare...`"}</MessageMarkdown>,
    );

    expect(html).toContain("<strong");
    expect(html).toContain("<ul");
    expect(html).toContain("<em>");
    expect(html).toContain("<code");
  });

  it("does not render model-supplied HTML", () => {
    const html = renderToStaticMarkup(
      <MessageMarkdown>{"Before <script>alert('no')</script> after"}</MessageMarkdown>,
    );

    expect(html).not.toContain("<script>");
    expect(html).not.toContain("alert('no')");
  });
});
