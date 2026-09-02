import { describe, expect, it } from "vitest";
import { buildThemeColorBootstrapScript } from "./theme-color-bootstrap";

function runBootstrap(cachedColor: string | null, pathname = "/chat") {
  const dataset: Record<string, string> = {};
  const window = { location: { pathname }, localStorage: { getItem: () => cachedColor } };
  const document = { documentElement: { dataset } };
  new Function("window", "document", buildThemeColorBootstrapScript())(window, document);
  return dataset;
}

describe("theme color bootstrap", () => {
  it("handles valid, missing, invalid, and public-page color state", () => {
    const cases = [
      ["valid cache", "orange", "/chat", { themeColor: "orange" }],
      ["missing cache", null, "/chat", { themeColor: "blue", themeColorPending: "true" }],
      ["invalid cache", "purple", "/chat", { themeColor: "blue", themeColorPending: "true" }],
      ["public page", null, "/", { themeColor: "blue" }],
    ] as const;

    for (const [label, cachedColor, pathname, expected] of cases) {
      expect(runBootstrap(cachedColor, pathname), label).toEqual(expected);
    }
  });
});
