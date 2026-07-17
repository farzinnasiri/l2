/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.*s");

describe("commitment narration assets", () => {
  it("serves the shared narration catalogue without requiring learner state", async () => {
    const t = convexTest(schema, modules);
    await expect(t.query(api.commitmentNarration.list, {})).resolves.toEqual([]);
  });

  it("replaces an asset in place and returns the orphaned storage id", async () => {
    const t = convexTest(schema, modules);
    const [firstStorageId, secondStorageId] = await t.run(async (ctx) => [
      await ctx.storage.store(new Blob(["first"], { type: "audio/mpeg" })),
      await ctx.storage.store(new Blob(["second"], { type: "audio/mpeg" })),
    ]);

    const common = {
      beatId: "honesty" as const,
      version: 1,
      voice: "female-1",
      model: "test-tts",
    };
    expect(await t.mutation(internal.commitmentNarration.saveGeneratedAsset, {
      ...common,
      storageId: firstStorageId,
      contentHash: "first",
    })).toBeNull();
    expect(await t.mutation(internal.commitmentNarration.saveGeneratedAsset, {
      ...common,
      storageId: secondStorageId,
      contentHash: "second",
    })).toBe(firstStorageId);

    const assets = await t.run(async (ctx) => ctx.db.query("commitmentNarrationAssets").collect());
    expect(assets).toHaveLength(1);
    expect(assets[0]).toMatchObject({ storageId: secondStorageId, contentHash: "second" });
  });
});
