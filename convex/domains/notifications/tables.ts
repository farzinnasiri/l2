import { defineTable } from "convex/server";
import { v } from "convex/values";

export const notificationKindValidator = v.union(v.literal("check_in"), v.literal("l2_reply"), v.literal("scene_ready"));

export const notificationTables = {
  pushDevices: defineTable({
    userId: v.id("users"),
    token: v.string(),
    platform: v.union(v.literal("ios"), v.literal("android")),
    seenAt: v.number(),
    disabledAt: v.optional(v.number()),
  })
    .index("by_token", ["token"])
    .index("by_userId", ["userId"])
    .index("by_disabledAt", ["disabledAt"]),

  notifications: defineTable({
    userId: v.id("users"),
    learningProfileId: v.id("learningProfiles"),
    kind: notificationKindValidator,
    body: v.string(),
    coachSessionId: v.optional(v.id("coachSessions")),
    replyKeyHash: v.optional(v.string()),
    status: v.union(v.literal("pending"), v.literal("sent"), v.literal("failed"), v.literal("no_device")),
    error: v.optional(v.string()),
    createdAt: v.number(),
    sentAt: v.optional(v.number()),
    repliedAt: v.optional(v.number()),
  }).index("by_learningProfileId_and_createdAt", ["learningProfileId", "createdAt"]),
};
