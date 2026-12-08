import { v } from "convex/values";
import { internal } from "../../../_generated/api";
import { internalMutation, mutation, query } from "../../../_generated/server";
import { requireCompletedLearningProfile } from "../../learning_profile/interface";
import {
  addNote,
  correctNote,
  deleteForgottenRecall,
  FORGET_RECALL_BATCH,
  forgetConversation,
  forgetEverything,
  forgetNote,
  importPreview,
  importWhatL2Knows,
  portraitDoc,
  whatL2KnowsExport,
  whatL2KnowsView,
} from "./knowledge";
import { learnerPortraitSectionValidator } from "./validators";

const profileArgs = { learningProfileId: v.id("learningProfiles") };

export const get = query({
  args: profileArgs,
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return whatL2KnowsView(await portraitDoc(ctx, learningProfile._id));
  },
});

export const correct = mutation({
  args: { ...profileArgs, section: learnerPortraitSectionValidator, from: v.string(), to: v.string() },
  returns: v.null(),
  handler: async (ctx, { learningProfileId, ...input }) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, learningProfileId);
    await correctNote(ctx, learningProfile._id, input);
    return null;
  },
});

export const add = mutation({
  args: { ...profileArgs, section: learnerPortraitSectionValidator, text: v.string() },
  returns: v.null(),
  handler: async (ctx, { learningProfileId, ...input }) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, learningProfileId);
    await addNote(ctx, learningProfile._id, input);
    return null;
  },
});

export const forget = mutation({
  args: { ...profileArgs, section: learnerPortraitSectionValidator, text: v.string() },
  returns: v.null(),
  handler: async (ctx, { learningProfileId, ...input }) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, learningProfileId);
    await forgetNote(ctx, learningProfile._id, input);
    return null;
  },
});

export const forgetRecentConversation = mutation({
  args: { ...profileArgs, date: v.string(), gist: v.string() },
  returns: v.null(),
  handler: async (ctx, { learningProfileId, ...input }) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, learningProfileId);
    await forgetConversation(ctx, learningProfile._id, input);
    return null;
  },
});

export const forgetAll = mutation({
  args: profileArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const now = Date.now();
    await forgetEverything(ctx, learningProfile._id, now);
    await ctx.scheduler.runAfter(0, internal.domains.coaching.portrait.knowledge_interface.deleteRecallBefore, {
      learningProfileId: learningProfile._id, before: now,
    });
    return null;
  },
});

export const deleteRecallBefore = internalMutation({
  args: { learningProfileId: v.id("learningProfiles"), before: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const deleted = await deleteForgottenRecall(ctx, args.learningProfileId, args.before);
    if (deleted === FORGET_RECALL_BATCH) {
      await ctx.scheduler.runAfter(0, internal.domains.coaching.portrait.knowledge_interface.deleteRecallBefore, args);
    }
    return null;
  },
});

export const exportAll = query({
  args: profileArgs,
  returns: v.object({ fileName: v.string(), json: v.string(), markdown: v.string() }),
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return whatL2KnowsExport(await portraitDoc(ctx, learningProfile._id), learningProfile.language, Date.now());
  },
});

export const previewImport = query({
  args: { ...profileArgs, json: v.string() },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return importPreview(await portraitDoc(ctx, learningProfile._id), args.json);
  },
});

export const importAll = mutation({
  args: { ...profileArgs, json: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    await importWhatL2Knows(ctx, learningProfile._id, args.json);
    return null;
  },
});
