import { v } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import { internalMutation, internalQuery } from "../../_generated/server";
import { scenePhotoDetailsValidator } from "../../schemaValidators";
import { assignedAccessPlanKey } from "../access/plans";

const source = { id: v.id("sceneDescriptionSessions"), imageStorageId: v.id("_storage") };

function awaitingDetails(session: Doc<"sceneDescriptionSessions"> | null, imageStorageId: Id<"_storage">) {
  return session?.imageStorageId === imageStorageId && session.photoDetails === undefined
    && (session.status === "ready" || session.status === "completed");
}

export const photoContext = internalQuery({
  args: source,
  handler: async (ctx, { id, imageStorageId }) => {
    const session = await ctx.db.get(id);
    if (!session || !awaitingDetails(session, imageStorageId)) return null;
    const profile = await ctx.db.get(session.learningProfileId);
    if (!profile) return null;
    return {
      actorId: profile.userId,
      language: session.request.language,
      accessPlanKey: await assignedAccessPlanKey(ctx, profile.userId),
    };
  },
});

export const saveDetails = internalMutation({
  args: { ...source, details: scenePhotoDetailsValidator },
  handler: async (ctx, { id, imageStorageId, details }) => {
    if (!awaitingDetails(await ctx.db.get(id), imageStorageId)) return;
    await ctx.db.patch(id, { photoDetails: details });
  },
});
