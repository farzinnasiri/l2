import { convexTest } from "convex-test";
import { makeFunctionReference } from "convex/server";
import { describe, expect, it } from "vitest";
import schema from "../../schema";
import { installDeterministicTestClock } from "../../platform/testing/test_clock.fixture";
import type { Id } from "../../_generated/dataModel";

const modules = import.meta.glob("/convex/**/*.*s");

installDeterministicTestClock();

const saveCanonicalReading = makeFunctionReference<
  "mutation",
  {
    userId: Id<"users">;
    learningProfileId: Id<"learningProfiles">;
    kind: "text" | "images" | "pdf";
    model: string;
    title: string;
    topic: string;
    paragraphs: Array<{
      text: string;
      translation: string;
      index: number;
      sentences: Array<{ text: string; translation: string; index: number }>;
    }>;
  },
  Id<"digestItems">
>("domains/reading/import_interface:saveCanonicalReading");

describe("reading imports", () => {
  it("persists only canonical reader content and import provenance", async () => {
    const t = convexTest(schema, modules);
    const { userId, learningProfileId } = await t.run(async (ctx) => {
      const now = Date.now();
      const userId = await ctx.db.insert("users", {
        role: "learner",
        tokenIdentifier: "test|reading-import",
        clerkUserId: "reading-import",
        createdAt: now,
        updatedAt: now,
      });
      const learningProfileId = await ctx.db.insert("learningProfiles", {
        userId,
        language: "it",
        setupStatus: "completed",
        createdAt: now,
        updatedAt: now,
      });
      return { userId, learningProfileId };
    });

    const readingId = await t.mutation(saveCanonicalReading, {
      userId,
      learningProfileId,
      kind: "images",
      model: "google/gemini-3.1-flash-lite",
      title: "Una lettura",
      topic: "Vita quotidiana",
      paragraphs: [{
        text: "Questa è una frase.",
        translation: "This is a sentence.",
        index: 0,
        sentences: [{
          text: "Questa è una frase.",
          translation: "This is a sentence.",
          index: 0,
        }],
      }],
    });

    const reading = await t.run(async (ctx) => ctx.db.get(readingId));
    expect(reading).toMatchObject({
      origin: "imported",
      importKind: "images",
      importModel: "google/gemini-3.1-flash-lite",
      title: "Una lettura",
      wordCount: 4,
      status: "unread",
    });
    expect(reading).not.toHaveProperty("sourceFile");
  });
});
