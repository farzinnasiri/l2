import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const manifest = JSON.parse(readFileSync("public/manifest.json", "utf8")) as {
  id?: string;
  start_url?: string;
  scope?: string;
  display?: string;
  icons?: Array<{ sizes?: string; purpose?: string }>;
};

describe("PWA configuration", () => {
  it("defines a stable, standalone app identity", () => {
    expect(manifest).toMatchObject({
      id: "/",
      start_url: "/",
      scope: "/",
      display: "standalone",
    });
  });

  it("provides install icons that can be masked", () => {
    expect(manifest.icons?.map((icon) => icon.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(manifest.icons?.every((icon) => icon.purpose?.includes("maskable"))).toBe(true);
  });

  it("keeps the manifest available before app authentication", () => {
    const proxySource = readFileSync("src/proxy.ts", "utf8");
    expect(proxySource).toContain('"/manifest.json"');
  });
});
