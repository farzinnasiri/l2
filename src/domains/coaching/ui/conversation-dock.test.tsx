import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConversationDockViewport } from "./conversation-dock";

describe("ConversationDockViewport", () => {
  it("caps long assistance and gives it an internal scroll viewport", () => {
    const html = renderToStaticMarkup(
      createElement(
        ConversationDockViewport,
        null,
        createElement("p", null, "A long coaching response"),
      ),
    );

    expect(html).toContain("data-conversation-dock-viewport");
    expect(html).toContain("max-h-[min(42dvh,22rem)]");
    expect(html).toContain("overflow-y-auto");
    expect(html).toContain("overscroll-contain");
  });
});
