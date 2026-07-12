import { convexTest } from "convex-test";
import { makeFunctionReference } from "convex/server";
import { describe, expect, it } from "vitest";
import schema from "./schema";
import type { Id } from "./_generated/dataModel";

const modules = import.meta.glob("./**/*.*s");

const saveCanonicalReading = makeFunctionReference<
  "mutation",
  {
    userId: Id<"users">;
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
>("readingImports:saveCanonicalReading");

describe("reading imports", () => {
  it("persists only canonical reader content and import provenance", async () => {
    const t = convexTest(schema, modules);
    const userId = await t.run(async (ctx) => ctx.db.insert("users", {
      tokenIdentifier: "test|reading-import",
      clerkUserId: "reading-import",
      targetLanguage: "it",
      onboardingStatus: "completed",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }));

    const readingId = await t.mutation(saveCanonicalReading, {
      userId,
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
