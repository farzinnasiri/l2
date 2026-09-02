import { describe, expect, it } from "vitest";
import { parseOpenRouterImageResponse } from "./image_generation";

describe("OpenRouter image response parsing", () => {
  it("returns a bounded image and rejects a response without image data", () => {
    expect(parseOpenRouterImageResponse({ data: [{ b64_json: "YWJj" }] }, 200, "image-model"))
      .toEqual({ base64: "YWJj", mediaType: "image/png", model: "image-model" });
    expect(() => parseOpenRouterImageResponse({ data: [] }, 200, "image-model"))
      .toThrow("OpenRouter returned no generated image");
  });
});
