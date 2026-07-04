import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  chatRoleValidator,
  contentMetaValidator,
  contentParagraphValidator,
  contentSourceValidator,
  contentStatusValidator,
  languageValidator,
  missionValidator,
  personaValidator,
  proficiencyValidator,
  srsLevelValidator,
  stealablePhraseValidator,
  termMeaningValidator,
} from "./validators";

export default defineSchema({
  users: defineTable({
    tokenIdentifier: v.string(),
    clerkUserId: v.string(),
    email: v.optional(v.string()),
    imageUrl: v.optional(v.string()),

    displayName: v.optional(v.string()),
    birthYear: v.optional(v.number()),
    targetLanguage: v.optional(languageValidator),
    proficiency: v.optional(proficiencyValidator),
    domains: v.optional(v.array(v.string())),
    persona: v.optional(personaValidator),
    missions: v.optional(v.array(missionValidator)),
    onboardingStatus: v.union(v.literal("completed"), v.literal("pending")),
    introWalkthroughStatus: v.optional(
      v.union(v.literal("completed"), v.literal("skipped"), v.null()),
    ),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_tokenIdentifier", ["tokenIdentifier"])
    .index("by_clerkUserId", ["clerkUserId"]),

  terms: defineTable({
    userId: v.id("users"),
    language: languageValidator,
    term: v.string(),
    termLower: v.string(),
    meanings: v.array(termMeaningValidator),
    notes: v.optional(v.string()),
    favorite: v.boolean(),
    status: srsLevelValidator,
    reviewCount: v.number(),
    lastReviewedAt: v.union(v.number(), v.null()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId_and_language_and_createdAt", ["userId", "language", "createdAt"])
    .index("by_userId_and_language_and_status", ["userId", "language", "status"])
    .index("by_userId_and_language_and_reviewCount", ["userId", "language", "reviewCount"])
    .index("by_userId_and_language_and_termLower", ["userId", "language", "termLower"])
    .index("by_userId_and_language_and_favorite", ["userId", "language", "favorite"]),

  digestItems: defineTable({
    userId: v.id("users"),
    title: v.string(),
    topic: v.string(),
    paragraphs: v.array(contentParagraphValidator),
    hook: v.optional(v.string()),
    medium: v.optional(v.string()),
    stealables: v.optional(v.array(stealablePhraseValidator)),
    sources: v.optional(v.array(contentSourceValidator)),
    meta: v.optional(contentMetaValidator),
    wordCount: v.number(),
    estimatedReadTime: v.number(),
    status: contentStatusValidator,
    readProgress: v.number(),
    currentSentenceIndex: v.number(),
    isBookmarked: v.boolean(),
    isDeleted: v.boolean(),
    generatedForDate: v.string(),
    lastReadAt: v.union(v.number(), v.null()),
    completedAt: v.union(v.number(), v.null()),
    createdAt: v.number(),
  })
    .index("by_userId_and_isDeleted_and_createdAt", ["userId", "isDeleted", "createdAt"])
    .index("by_userId_and_isDeleted_and_status_and_createdAt", ["userId", "isDeleted", "status", "createdAt"])
    .index("by_userId_and_isDeleted_and_status_and_completedAt", ["userId", "isDeleted", "status", "completedAt"])
    .index("by_userId_and_isDeleted_and_isBookmarked_and_createdAt", ["userId", "isDeleted", "isBookmarked", "createdAt"])
    .index("by_userId_and_generatedForDate", ["userId", "generatedForDate"]),

  digestLogs: defineTable({
    userId: v.id("users"),
    date: v.string(),
    generatedCount: v.number(),
    triggeredAt: v.number(),
  }).index("by_userId_and_date", ["userId", "date"]),

	settings: defineTable({
    userId: v.id("users"),
    theme: v.optional(v.string()),
    themeColor: v.optional(v.string()),
    language: v.optional(languageValidator),
    voice: v.optional(v.string()),
    speed: v.optional(v.string()),
    soundEffectsEnabled: v.optional(v.boolean()),
    updatedAt: v.number(),
  }).index("by_userId", ["userId"]),

  chatSessions: defineTable({
    userId: v.id("users"),
    turnCount: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_userId_and_updatedAt", ["userId", "updatedAt"]),

  chatMessages: defineTable({
    sessionId: v.id("chatSessions"),
    userId: v.id("users"),
    role: chatRoleValidator,
    content: v.string(),
    createdAt: v.number(),
  }).index("by_sessionId_and_createdAt", ["sessionId", "createdAt"]),
});
