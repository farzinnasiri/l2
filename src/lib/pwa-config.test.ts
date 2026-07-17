import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const manifest = JSON.parse(readFileSync("public/manifest.json", "utf8")) as {
  id?: string;
  start_url?: string;
  scope?: string;
  display?: string;
  name?: string;
  background_color?: string;
  theme_color?: string;
  icons?: Array<{ sizes?: string; purpose?: string }>;
};

describe("PWA configuration", () => {
  it("defines a stable, standalone app identity", () => {
    expect(manifest).toMatchObject({
      id: "/",
      start_url: "/home",
      scope: "/",
      display: "standalone",
      name: "L2",
      background_color: "#f4f8fc",
      theme_color: "#f4f8fc",
    });
  });

  it("provides regular and maskable install icons", () => {
    expect(manifest.icons?.map((icon) => icon.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(manifest.icons?.some((icon) => icon.purpose === "any")).toBe(true);
    expect(manifest.icons?.some((icon) => icon.purpose === "maskable")).toBe(true);
  });

  it("keeps the manifest available before app authentication", () => {
    const proxySource = readFileSync("src/proxy.ts", "utf8");
    expect(proxySource).toContain('"/manifest.json"');
  });
});
