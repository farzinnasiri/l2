import { expect, it } from "vitest";
import { episodeServiceError } from "./errors";
it("turns a save conflict into a reload action without exposing server diagnostics", () => {
  const error = new Error("[CONVEX M(checkpoint)] Request ID secret; Uncaught ConvexError: Day changed in another tab. at handler (/internal/file.ts:78)");
  const friendly = episodeServiceError(error);
  expect(friendly.reload).toBe(true);
  expect(friendly.message).not.toMatch(/CONVEX|Request ID|secret|handler|file\.ts/);
  const unknown = episodeServiceError(new Error("provider failure: secret"));
  expect(unknown.message).not.toContain("secret");
  expect(unknown.reload).toBe(false);
});
