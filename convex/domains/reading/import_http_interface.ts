import { makeFunctionReference } from "convex/server";
import { httpAction } from "../../_generated/server";
import type { Id } from "../../_generated/dataModel";
import type { LanguageCode } from "../../../src/domains/learning-profile/languages";
import { READING_IMPORT_LIMITS } from "../../../src/domains/reading/import-config";

const profileForImport = makeFunctionReference<
  "query",
  { tokenIdentifier: string; learningProfileId: Id<"learningProfiles"> },
  { userId: Id<"users">; learningProfileId: Id<"learningProfiles">; learningLanguage: LanguageCode } | null
>("domains/reading/import_interface:profileForImport");

const processImport = makeFunctionReference<
  "action",
  {
    userId: Id<"users">;
    learningProfileId: Id<"learningProfiles">;
    learningLanguage: LanguageCode;
    source:
      | { kind: "text"; text: string }
      | { kind: "images"; storageIds: Array<Id<"_storage">> }
      | { kind: "pdf"; storageId: Id<"_storage">; filename: string };
  },
  Id<"digestItems">
>("domains/reading/import_actions_interface:processImport");

const responseHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...responseHeaders, "Content-Type": "application/json" },
  });
}

function requestError(message: string) {
  return json({ error: message }, 400);
}

function filesFrom(form: FormData, name: string) {
  return form.getAll(name).filter((value): value is File => value instanceof File);
}

const importReading = httpAction(async (ctx, request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers: responseHeaders });

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > READING_IMPORT_LIMITS.maxRequestBytes) {
    return requestError("Import is larger than 20 MB.");
  }

  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return json({ error: "Not authenticated" }, 401);
  const temporaryStorageIds: Array<Id<"_storage">> = [];
  let handedToProcessor = false;
  try {
    const form = await request.formData();
    const learningProfileId = String(form.get("learningProfileId") ?? "") as Id<"learningProfiles">;
    const profile = await ctx.runQuery(profileForImport, {
      tokenIdentifier: identity.tokenIdentifier,
      learningProfileId,
    });
    if (!profile) return json({ error: "Complete this language setup before importing a reading." }, 403);
    const kind = form.get("kind");
    let source:
      | { kind: "text"; text: string }
      | { kind: "images"; storageIds: Array<Id<"_storage">> }
      | { kind: "pdf"; storageId: Id<"_storage">; filename: string };

    if (kind === "text") {
      const text = String(form.get("text") ?? "").trim();
      if (!text) return requestError("Paste some text first.");
      if (text.length > READING_IMPORT_LIMITS.maxTextCharacters) {
        return requestError(`Text must be ${READING_IMPORT_LIMITS.maxTextCharacters.toLocaleString()} characters or fewer.`);
      }
      source = { kind, text };
    } else if (kind === "images") {
      const images = filesFrom(form, "files");
      if (images.length === 0) return requestError("Choose at least one image.");
      if (images.length > READING_IMPORT_LIMITS.maxImages) {
        return requestError(`Choose no more than ${READING_IMPORT_LIMITS.maxImages} images.`);
      }
      if (images.some((file) => !file.type.startsWith("image/") || file.size > READING_IMPORT_LIMITS.maxImageBytes)) {
        return requestError("Each image must be a supported image no larger than 5 MB.");
      }
      const storageIds: Array<Id<"_storage">> = [];
      for (const file of images) {
        const storageId = await ctx.storage.store(file);
        temporaryStorageIds.push(storageId);
        storageIds.push(storageId);
      }
      source = { kind, storageIds };
    } else if (kind === "pdf") {
      const [file] = filesFrom(form, "files");
      if (!file || file.type !== "application/pdf") return requestError("Choose one PDF file.");
      if (file.size > READING_IMPORT_LIMITS.maxPdfBytes) return requestError("PDF must be 15 MB or smaller.");
      const storageId = await ctx.storage.store(file);
      temporaryStorageIds.push(storageId);
      source = {
        kind,
        storageId,
        filename: file.name || "reading.pdf",
      };
    } else {
      return requestError("Unsupported import type.");
    }

    handedToProcessor = true;
    const readingId: Id<"digestItems"> = await ctx.runAction(
      processImport,
      {
        userId: profile.userId,
        learningProfileId: profile.learningProfileId,
        learningLanguage: profile.learningLanguage,
        source,
      },
    );
    return json({ readingId });
  } catch (error) {
    if (!handedToProcessor) {
      await Promise.all(temporaryStorageIds.map((storageId) => ctx.storage.delete(storageId)));
    }
    console.error("Reading import failed", error);
    const errorMessage = error instanceof Error ? error.message : "";
    const message = errorMessage.includes("PDF must contain")
      ? `PDF must contain ${READING_IMPORT_LIMITS.maxPdfPages} pages or fewer.`
      : errorMessage.toLowerCase().includes("encrypted")
        ? "Encrypted PDFs are not supported."
        : "We couldn't prepare this reading. Please try again.";
    return json({ error: message }, 500);
  }
});

const importReadingOptions = httpAction(async () =>
  new Response(null, { headers: responseHeaders }),
);

export {
  importReading,
  importReadingOptions,
};
