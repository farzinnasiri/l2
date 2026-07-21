"use node";

import { PDFDocument } from "pdf-lib";
import { makeFunctionReference } from "convex/server";
import { v } from "convex/values";
import { internalAction } from "../../_generated/server";
import { internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import { READING_IMPORT_LIMITS } from "../../../src/domains/reading/import-config";
import { aiModelRoute } from "../../platform/ai/models";
import { languageValidator } from "../../schemaValidators";
import { extractCanonicalReading } from "../../platform/ai/reading_import";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";

const importSourceValidator = v.union(
  v.object({ kind: v.literal("text"), text: v.string() }),
  v.object({ kind: v.literal("images"), storageIds: v.array(v.id("_storage")) }),
  v.object({ kind: v.literal("pdf"), storageId: v.id("_storage"), filename: v.string() }),
);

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

const processImport = internalAction({
  args: {
    userId: v.id("users"),
    learningProfileId: v.id("learningProfiles"),
    learningLanguage: languageValidator,
    source: importSourceValidator,
  },
  returns: v.id("digestItems"),
  handler: async (ctx, args): Promise<Id<"digestItems">> => {
    const accessPlanKey: string = await ctx.runQuery(internal.domains.access.access_plans_interface.getAccessPlanForUser, {
      userId: args.userId,
    });
    const importModel: string = aiModelRoute("readingImport", accessPlanKey).primary.model;
    const event = createConvexWideEvent("reading_import")
      .setUser(String(args.userId))
      .set("import.kind", args.source.kind)
      .set("import.target_language", args.learningLanguage)
      .startTiming("total");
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

      const reading = await withL2AiTrace({
        actorId: String(args.userId),
        feature: "reading_import",
        properties: {
          "import.kind": source.kind,
          "import.target_language": args.learningLanguage,
        },
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        return await extractCanonicalReading({
          source,
          learningLanguage: args.learningLanguage,
          accessPlanKey,
        });
      });
      const readingId: Id<"digestItems"> = await ctx.runMutation(saveCanonicalReading, {
        userId: args.userId,
        learningProfileId: args.learningProfileId,
        kind: source.kind,
        model: importModel,
        ...reading,
      });
      event.endTiming("total").set("content.id", String(readingId)).success();
      await scheduleWideEvent(ctx, event);
      return readingId;
    } catch (error) {
      event.endTiming("total").failure(error instanceof Error ? error : "Reading import failed");
      await scheduleWideEvent(ctx, event);
      throw error;
    } finally {
      await Promise.all(storageIds.map((storageId) => ctx.storage.delete(storageId)));
    }
  },
});

export {
  processImport,
};
