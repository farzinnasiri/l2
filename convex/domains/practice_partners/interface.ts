import { paginationOptsValidator } from "convex/server";
import { ConvexError, v } from "convex/values";
import { internalMutation, internalQuery, mutation, query } from "../../_generated/server";
import type { Doc } from "../../_generated/dataModel";
import { partnerAccessoryValidator, partnerContextValidator, partnerExpressionValidator, partnerGenderValidator, partnerHairColorValidator, partnerHairValidator, partnerKindValidator, partnerLookValidator } from "../../schemaValidators";
import { requireCompletedLearningProfile } from "../learning_profile/ownership";
import { requireUserId } from "../identity/interface";
import { partnerEligibility, validTimeZone } from "./policy";
import { emitSuccess } from "../../platform/observability/wide_events";
import { partnerPersonalityProfileValidator, samplePersonalityProfile } from "./personality";

export const appearanceValidator = v.object({
  kind: partnerKindValidator, name: v.string(), gender: partnerGenderValidator,
  personality: v.string(), context: partnerContextValidator, expression: partnerExpressionValidator,
  look: partnerLookValidator, ringLook: v.union(partnerLookValidator, v.null()),
  innerLook: v.union(partnerLookValidator, v.null()), hair: partnerHairValidator,
  hairColor: partnerHairColorValidator, accessory: partnerAccessoryValidator,
});

function publicPartner(partner: Doc<"partners">) {
  const { backstory, textingStyle, personalityProfile, generationRequestId, pendingTurnId, pendingTurnAt, userId, ...visible } = partner;
  void backstory; void textingStyle; void personalityProfile; void generationRequestId; void pendingTurnId; void pendingTurnAt; void userId;
  return { ...visible, isReplying: Boolean(partner.pendingTurnId) };
}

export const list = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, { learningProfileId }) => {
    const { userId } = await requireCompletedLearningProfile(ctx, learningProfileId);
    const eligibility = await partnerEligibility(ctx, userId, Date.now());
    return { partners: eligibility.partners.map(publicPartner), remainingKinds: eligibility.remainingKinds,
      unlocked: eligibility.unlocked, activeDays: eligibility.activeDays,
      requiredDays: eligibility.requiredDays, unlockDate: eligibility.unlockDate };
  },
});

export const messages = query({
  args: { partnerId: v.id("partners"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { partnerId, paginationOpts }) => {
    const userId = await requireUserId(ctx);
    const partner = await ctx.db.get(partnerId);
    if (!partner || partner.userId !== userId) throw new ConvexError("Partner not found");
    return await ctx.db.query("partnerMessages")
      .withIndex("by_partnerId_and_createdAt", (q) => q.eq("partnerId", partnerId))
      .order("desc").paginate(paginationOpts);
  },
});

export const getForAction = internalQuery({
  args: { partnerId: v.id("partners") },
  handler: async (ctx, { partnerId }) => {
    const userId = await requireUserId(ctx);
    const partner = await ctx.db.get(partnerId);
    if (!partner || partner.userId !== userId) throw new ConvexError("Partner not found");
    return partner;
  },
});

export const historyPage = internalQuery({
  args: { partnerId: v.id("partners"), cursor: v.union(v.string(), v.null()) },
  handler: async (ctx, { partnerId, cursor }) => {
    const userId = await requireUserId(ctx);
    const partner = await ctx.db.get(partnerId);
    if (!partner || partner.userId !== userId) throw new ConvexError("Partner not found");
    return await ctx.db.query("partnerMessages")
      .withIndex("by_partnerId_and_createdAt", (q) => q.eq("partnerId", partnerId))
      .paginate({ cursor, numItems: 100 });
  },
});

export const reserve = internalMutation({
  args: { learningProfileId: v.id("learningProfiles"), requestId: v.string(), timeZone: v.string(), values: appearanceValidator },
  handler: async (ctx, { learningProfileId, requestId, timeZone, values }) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, learningProfileId);
    if (!validTimeZone(timeZone)) throw new ConvexError("Invalid time zone");
    const name = values.name.trim();
    if (!name || name.length > 80 || values.personality.trim().length > 120) throw new ConvexError("Invalid Partner details");
    const existing = await ctx.db.query("partners")
      .withIndex("by_userId_and_generationRequestId", (q) => q.eq("userId", userId).eq("generationRequestId", requestId)).unique();
    if (existing) return existing;
    const eligibility = await partnerEligibility(ctx, userId, Date.now());
    if (!eligibility.unlocked || !eligibility.remainingKinds.includes(values.kind)) throw new ConvexError("This Partner slot is locked or already used");
    const now = Date.now();
    const id = await ctx.db.insert("partners", { userId, learningProfileId, language: learningProfile.language,
      ...values, name, personality: values.personality.trim(), muted: false, status: "pending", generationRequestId: requestId,
      personalityProfile: samplePersonalityProfile(values.personality),
      setupStep: "saving",
      timeZone, turnCount: 0, createdAt: now, updatedAt: now });
    await emitSuccess(ctx, "partner_created", String(userId), { "partner.kind": values.kind, "partner.language": learningProfile.language });
    return (await ctx.db.get(id))!;
  },
});

export const advanceSetup = internalMutation({
  args: { partnerId: v.id("partners"), requestId: v.string(), step: v.union(v.literal("generating"), v.literal("opening")) },
  handler: async (ctx, { partnerId, requestId, step }) => {
    const userId = await requireUserId(ctx);
    const partner = await ctx.db.get(partnerId);
    if (!partner || partner.userId !== userId || partner.generationRequestId !== requestId || partner.status === "ready")
      throw new ConvexError("Partner setup is no longer current");
    await ctx.db.patch(partnerId, { status: "pending", setupStep: step,
      personalityProfile: partner.personalityProfile ?? samplePersonalityProfile(partner.personality), updatedAt: Date.now() });
    return (await ctx.db.get(partnerId))!;
  },
});

export const finishSetup = internalMutation({
  args: { partnerId: v.id("partners"), requestId: v.string(), backstory: v.string(), textingStyle: v.string(), opener: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const partner = await ctx.db.get(args.partnerId);
    if (!partner || partner.userId !== userId || partner.generationRequestId !== args.requestId) throw new ConvexError("Partner setup is no longer current");
    if (partner.status === "ready") return publicPartner(partner);
    const now = Date.now();
    await ctx.db.insert("partnerMessages", { partnerId: args.partnerId, role: "partner", content: args.opener, createdAt: now });
    await ctx.db.patch(args.partnerId, { backstory: args.backstory, textingStyle: args.textingStyle, opener: args.opener,
      status: "ready", lastMessagePreview: args.opener.slice(0, 180), lastMessageAt: now, updatedAt: now });
    await emitSuccess(ctx, "partner_setup_completed", String(userId), { "partner.id": String(args.partnerId) });
    return publicPartner((await ctx.db.get(args.partnerId))!);
  },
});

export const failSetup = internalMutation({
  args: { partnerId: v.id("partners"), requestId: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const partner = await ctx.db.get(args.partnerId);
    if (partner && partner.userId === userId && partner.generationRequestId === args.requestId && partner.status === "pending")
      await ctx.db.patch(args.partnerId, { status: "failed", updatedAt: Date.now() });
  },
});

export const finishEdit = internalMutation({
  args: { partnerId: v.id("partners"), expectedUpdatedAt: v.number(), values: appearanceValidator,
    backstory: v.optional(v.string()), textingStyle: v.optional(v.string()),
    personalityProfile: v.optional(partnerPersonalityProfileValidator) },
  handler: async (ctx, { partnerId, expectedUpdatedAt, values, backstory, textingStyle, personalityProfile }) => {
    const userId = await requireUserId(ctx);
    const partner = await ctx.db.get(partnerId);
    if (!partner || partner.userId !== userId) throw new ConvexError("Partner not found");
    if (partner.updatedAt !== expectedUpdatedAt) throw new ConvexError("Partner changed while editing; reopen customization");
    if (values.kind !== partner.kind) throw new ConvexError("A Partner's type cannot change");
    const name = values.name.trim();
    if (!name || name.length > 80 || values.personality.trim().length > 120) throw new ConvexError("Invalid Partner details");
    await ctx.db.patch(partnerId, { ...values, name, personality: values.personality.trim(),
      ...(backstory !== undefined ? { backstory } : {}),
      ...(textingStyle !== undefined ? { textingStyle } : {}),
      ...(personalityProfile ? { personalityProfile } : {}), updatedAt: Date.now() });
    await emitSuccess(ctx, "partner_edited", String(userId), { "partner.id": String(partnerId) });
  },
});

export const setMuted = mutation({
  args: { partnerId: v.id("partners"), muted: v.boolean() },
  handler: async (ctx, { partnerId, muted }) => {
    const userId = await requireUserId(ctx);
    const partner = await ctx.db.get(partnerId);
    if (!partner || partner.userId !== userId) throw new ConvexError("Partner not found");
    await ctx.db.patch(partnerId, { muted, updatedAt: Date.now() });
  },
});

export const beginTurn = internalMutation({
  args: { partnerId: v.id("partners"), clientTurnId: v.string(), content: v.string() },
  handler: async (ctx, { partnerId, clientTurnId, content }) => {
    const userId = await requireUserId(ctx);
    const partner = await ctx.db.get(partnerId);
    if (!partner || partner.userId !== userId || partner.status !== "ready") throw new ConvexError("Partner is not ready");
    if (!clientTurnId || clientTurnId.length > 100) throw new ConvexError("Invalid message id");
    const text = content.trim();
    if (!text || text.length > 2000) throw new ConvexError("Message must be 1–2000 characters");
    const existing = await ctx.db.query("partnerMessages")
      .withIndex("by_partnerId_and_clientTurnId", (q) => q.eq("partnerId", partnerId).eq("clientTurnId", clientTurnId)).unique();
    if (existing) {
      const response = await ctx.db.query("partnerMessages")
        .withIndex("by_partnerId_and_responseTo", (q) => q.eq("partnerId", partnerId).eq("responseTo", clientTurnId)).unique();
      if (response) return { status: "done" as const, partner };
      if (partner.pendingTurnId && partner.pendingTurnId !== clientTurnId) throw new ConvexError("Wait for the current reply");
      await ctx.db.patch(partnerId, { pendingTurnId: clientTurnId, pendingTurnAt: Date.now() });
      return { status: "reserved" as const, partner };
    }
    if (partner.pendingTurnId && Date.now() - (partner.pendingTurnAt ?? 0) < 5 * 60_000)
      throw new ConvexError("Wait for the current reply");
    const now = Date.now();
    await ctx.db.insert("partnerMessages", { partnerId, role: "learner", content: text, clientTurnId, createdAt: now });
    await ctx.db.patch(partnerId, { pendingTurnId: clientTurnId, pendingTurnAt: now,
      lastMessagePreview: text.slice(0, 180), lastMessageAt: now, updatedAt: now });
    await emitSuccess(ctx, "partner_message_sent", String(userId), { "partner.id": String(partnerId), "partner.language": partner.language });
    return { status: "reserved" as const, partner };
  },
});

export const finishTurn = internalMutation({
  args: { partnerId: v.id("partners"), clientTurnId: v.string(), content: v.string() },
  handler: async (ctx, { partnerId, clientTurnId, content }) => {
    const userId = await requireUserId(ctx);
    const partner = await ctx.db.get(partnerId);
    if (!partner || partner.userId !== userId) throw new ConvexError("Partner not found");
    const existing = await ctx.db.query("partnerMessages")
      .withIndex("by_partnerId_and_responseTo", (q) => q.eq("partnerId", partnerId).eq("responseTo", clientTurnId)).unique();
    if (existing) return existing;
    if (partner.pendingTurnId !== clientTurnId) throw new ConvexError("Partner reply is no longer current");
    const now = Date.now();
    const messageId = await ctx.db.insert("partnerMessages", { partnerId, role: "partner", content, responseTo: clientTurnId, createdAt: now });
    await ctx.db.patch(partnerId, { pendingTurnId: undefined, pendingTurnAt: undefined,
      turnCount: partner.turnCount + 1, lastMessagePreview: content.slice(0, 180), lastMessageAt: now, updatedAt: now });
    await emitSuccess(ctx, "partner_reply_generated", String(userId), { "partner.id": String(partnerId), "partner.turn_count": partner.turnCount + 1 });
    return (await ctx.db.get(messageId))!;
  },
});

export const failTurn = internalMutation({
  args: { partnerId: v.id("partners"), clientTurnId: v.string() },
  handler: async (ctx, { partnerId, clientTurnId }) => {
    const userId = await requireUserId(ctx);
    const partner = await ctx.db.get(partnerId);
    if (partner && partner.userId === userId && partner.pendingTurnId === clientTurnId)
      await ctx.db.patch(partnerId, { pendingTurnId: undefined, pendingTurnAt: undefined });
  },
});
