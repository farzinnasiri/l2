import { describe, expect, it } from "vitest";
import { buildThemeColorBootstrapScript } from "./theme-color-bootstrap";

function runBootstrap(cachedColor: string | null, pathname = "/chat") {
    const dataset: Record<string, string> = {};
    const window = {
        location: { pathname },
        localStorage: {
            getItem: () => cachedColor,
        },
    };
    const document = { documentElement: { dataset } };

    new Function("window", "document", buildThemeColorBootstrapScript())(window, document);
    return dataset;
}

describe("theme color bootstrap", () => {
    it("uses a valid cached color before the first paint", () => {
        expect(runBootstrap("orange")).toEqual({ themeColor: "orange" });
    });

    it("uses blue and holds the UI when no color is cached", () => {
        expect(runBootstrap(null)).toEqual({ themeColor: "blue", themeColorPending: "true" });
    });

    it("treats an invalid cached value as unresolved", () => {
        expect(runBootstrap("purple")).toEqual({ themeColor: "blue", themeColorPending: "true" });
    });

    it("does not hide the public landing page while auth and theme state resolve", () => {
        expect(runBootstrap(null, "/")).toEqual({ themeColor: "blue" });
    });
});
