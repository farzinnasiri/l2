"use node";

import { PDFDocument } from "pdf-lib";
import { makeFunctionReference } from "convex/server";
import { v } from "convex/values";
import { internalAction } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { READING_IMPORT_LIMITS, READING_IMPORT_MODEL } from "../src/constants/reading-import";
import { extractCanonicalReading } from "../src/lib/reading-import";

const importSourceValidator = v.union(
  v.object({ kind: v.literal("text"), text: v.string() }),
  v.object({ kind: v.literal("images"), storageIds: v.array(v.id("_storage")) }),
  v.object({ kind: v.literal("pdf"), storageId: v.id("_storage"), filename: v.string() }),
);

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

export const processImport = internalAction({
  args: {
    userId: v.id("users"),
    targetLanguage: v.union(v.literal("it"), v.literal("de"), v.literal("es")),
    source: importSourceValidator,
  },
  returns: v.id("digestItems"),
  handler: async (ctx, args) => {
    const storageIds = args.source.kind === "images"
      ? args.source.storageIds
      : args.source.kind === "pdf" ? [args.source.storageId] : [];

    try {
      let source:
        | { kind: "text"; text: string }
        | { kind: "images"; files: Array<{ bytes: Uint8Array; mimeType: string }> }
        | { kind: "pdf"; file: { bytes: Uint8Array; mimeType: "application/pdf"; filename: string } };

      if (args.source.kind === "text") {
        source = args.source;
      } else if (args.source.kind === "images") {
        const files = await Promise.all(args.source.storageIds.map(async (storageId) => {
          const blob = await ctx.storage.get(storageId);
          if (!blob) throw new Error("Temporary image is unavailable.");
          return {
            bytes: new Uint8Array(await blob.arrayBuffer()),
            mimeType: blob.type || "image/jpeg",
          };
        }));
        source = { kind: "images", files };
      } else {
        const blob = await ctx.storage.get(args.source.storageId);
        if (!blob) throw new Error("Temporary PDF is unavailable.");
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const pdf = await PDFDocument.load(bytes);
        if (pdf.getPageCount() > READING_IMPORT_LIMITS.maxPdfPages) {
          throw new Error(`PDF must contain ${READING_IMPORT_LIMITS.maxPdfPages} pages or fewer.`);
        }
        source = {
          kind: "pdf",
          file: { bytes, mimeType: "application/pdf", filename: args.source.filename },
        };
      }

      const reading = await extractCanonicalReading({ source, targetLanguage: args.targetLanguage });
      return await ctx.runMutation(saveCanonicalReading, {
        userId: args.userId,
        kind: source.kind,
        model: READING_IMPORT_MODEL,
        ...reading,
      });
    } finally {
      await Promise.all(storageIds.map((storageId) => ctx.storage.delete(storageId)));
    }
  },
});
