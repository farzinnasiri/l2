import { v } from "convex/values";
import { internal } from "../../_generated/api";
import { internalMutation, internalQuery, type MutationCtx } from "../../_generated/server";
import { ZONE_PHOTO_PREMISES } from "./catalog/photos";
import { shuffled } from "./topics";

const RETRY_AFTER_MS = 86_400_000;

export const photoPremise = (key: string) => ZONE_PHOTO_PREMISES.find((premise) => premise.key === key) ?? null;

/**
 * A photo this learner hasn't seen and that is ready to show now, if there is one. Each call also starts drawing one
 * premise the pool lacks, so photos are ready long before a learner is offered them.
 */
export async function readyPhoto(ctx: MutationCtx, input: { seen: string[]; accessPlanKey?: string; now: number }) {
  const pool = await Promise.all(ZONE_PHOTO_PREMISES.map(async (premise) => ({ premise: premise.key, photo: await pooled(ctx, premise.key) })));
  const stale = (photo: { createdAt: number }) => input.now - photo.createdAt > RETRY_AFTER_MS;
  const drawing = pool.some(({ photo }) => photo?.status === "drawing" && !stale(photo));
  const lacking = pool.find(({ photo }) => !photo || (photo.status !== "ready" && stale(photo)));
  if (!drawing && lacking) {
    const photoId = lacking.photo?._id ?? await ctx.db.insert("zonePhotos", { premise: lacking.premise, status: "drawing", createdAt: input.now });
    if (lacking.photo) await ctx.db.patch(photoId, { status: "drawing", createdAt: input.now });
    await ctx.scheduler.runAfter(0, internal.domains.zone.photo_actions.draw, { photoId, accessPlanKey: input.accessPlanKey });
  }
  const [ready] = shuffled(pool.flatMap(({ premise, photo }) =>
    photo?.status === "ready" && photo.storageId && !input.seen.includes(premise) ? [{ premise, storageId: photo.storageId }] : []), Math.random);
  return ready ?? null;
}

async function pooled(ctx: MutationCtx, premise: string) {
  return await ctx.db.query("zonePhotos").withIndex("by_premise", (q) => q.eq("premise", premise)).first();
}

export const toDraw = internalQuery({
  args: { photoId: v.id("zonePhotos") },
  handler: async (ctx, args) => {
    const photo = await ctx.db.get(args.photoId);
    return photo?.status === "drawing" ? photoPremise(photo.premise) : null;
  },
});

export const drawn = internalMutation({
  args: { photoId: v.id("zonePhotos"), storageId: v.union(v.id("_storage"), v.null()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const photo = await ctx.db.get(args.photoId);
    if (photo?.status !== "drawing") {
      if (args.storageId) await ctx.storage.delete(args.storageId);
      return null;
    }
    await ctx.db.patch(args.photoId, args.storageId ? { status: "ready", storageId: args.storageId } : { status: "failed" });
    return null;
  },
});
