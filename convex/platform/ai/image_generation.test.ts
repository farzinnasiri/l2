import { describe, expect, it } from "vitest";
import { parseOpenRouterImageResponse } from "./image_generation";

describe("OpenRouter image response parsing", () => {
  it("accepts one bounded base64 image and defaults its media type", () => {
    expect(parseOpenRouterImageResponse({ data: [{ b64_json: "YWJj" }] }, 200, "image-model"))
      .toEqual({ base64: "YWJj", mediaType: "image/png", model: "image-model" });
  });

  it("rejects a successful response without image data", () => {
    expect(() => parseOpenRouterImageResponse({ data: [] }, 200, "image-model"))
      .toThrow("OpenRouter returned no generated image");
  });
});
