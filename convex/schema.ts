import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  chatRoleValidator,
  coachSessionModeValidator,
  contentMetaValidator,
  contentOriginValidator,
  contentParagraphValidator,
  contentSourceValidator,
  contentStatusValidator,
  languageValidator,
  missionValidator,
  personaValidator,
  proficiencyValidator,
  readingLabRequestValidator,
  readingLabScenarioValidator,
  readingLabStatusValidator,
  readingImportKindValidator,
  roleplayCoachMessageRoleValidator,
  roleplayCoachToolTypeValidator,
  roleplayReviewValidator,
  roleplayReviewStatusValidator,
  roleplayMessageRoleValidator,
  roleplayRequestValidator,
  roleplayResponseTimingValidator,
  roleplayScenarioValidator,
  roleplayStatusValidator,
  srsLevelValidator,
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
    timezoneOffsetMinutes: v.optional(v.number()),
    onboardingStatus: v.union(v.literal("completed"), v.literal("pending")),
    introWalkthroughStatus: v.optional(
      v.union(v.literal("completed"), v.literal("skipped"), v.null()),
    ),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_tokenIdentifier", ["tokenIdentifier"])
    .index("by_clerkUserId", ["clerkUserId"])
    .index("by_onboardingStatus", ["onboardingStatus"]),

  terms: defineTable({
    userId: v.id("users"),
    language: languageValidator,
    term: v.string(),
    termLower: v.string(),
    meanings: v.array(termMeaningValidator),
    notes: v.optional(v.string()),
    favorite: v.boolean(),
    isArchived: v.optional(v.boolean()),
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

  learningActions: defineTable({
    userId: v.id("users"),
    language: languageValidator,
    canonicalIssue: v.string(),
    title: v.string(),
    detail: v.string(),
    occurrenceCount: v.number(),
    lastSeenAt: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId_and_language_and_lastSeenAt", ["userId", "language", "lastSeenAt"])
    .index("by_userId_and_language_and_canonicalIssue", ["userId", "language", "canonicalIssue"]),

  aiUsage: defineTable({
    userId: v.id("users"),
    date: v.string(),
    kind: v.string(),
    count: v.number(),
    updatedAt: v.number(),
  }).index("by_userId_and_date_and_kind", ["userId", "date", "kind"]),

  digestItems: defineTable({
    userId: v.id("users"),
    title: v.string(),
    topic: v.string(),
    paragraphs: v.array(contentParagraphValidator),
    hook: v.optional(v.string()),
    medium: v.optional(v.string()),
    sources: v.optional(v.array(contentSourceValidator)),
    meta: v.optional(contentMetaValidator),
    origin: v.optional(contentOriginValidator),
    importKind: v.optional(readingImportKindValidator),
    importModel: v.optional(v.string()),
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
    status: v.optional(v.union(
      v.literal("running"),
      v.literal("complete"),
      v.literal("failed"),
      v.literal("skipped"),
    )),
    requestedCount: v.optional(v.number()),
    attemptCount: v.optional(v.number()),
    error: v.optional(v.string()),
    completedAt: v.optional(v.number()),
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
    coachSessionId: v.optional(v.id("coachSessions")),
    turnCount: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_userId_and_updatedAt", ["userId", "updatedAt"]),

  coachSessions: defineTable({
    userId: v.id("users"),
    mode: coachSessionModeValidator,
    historyVisible: v.boolean(),
    legacyChatSessionId: v.optional(v.id("chatSessions")),
    readingLabSessionId: v.optional(v.id("readingLabPieces")),
    roleplaySessionId: v.optional(v.id("roleplaySessions")),
    turnCount: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId_and_historyVisible_and_updatedAt", ["userId", "historyVisible", "updatedAt"])
    .index("by_legacyChatSessionId_and_mode", ["legacyChatSessionId", "mode"])
    .index("by_readingLabSessionId", ["readingLabSessionId"])
    .index("by_roleplaySessionId", ["roleplaySessionId"]),

  chatMessages: defineTable({
    sessionId: v.id("chatSessions"),
    userId: v.id("users"),
    role: chatRoleValidator,
    content: v.string(),
    sequence: v.optional(v.number()),
    clientTurnId: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_sessionId_and_createdAt", ["sessionId", "createdAt"])
    .index("by_sessionId_and_sequence", ["sessionId", "sequence"])
    .index("by_sessionId_and_clientTurnId", ["sessionId", "clientTurnId"]),

  readingLabPieces: defineTable({
    userId: v.id("users"),
    sessionId: v.id("chatSessions"),
    coachSessionId: v.optional(v.id("coachSessions")),
    status: readingLabStatusValidator,
    request: readingLabRequestValidator,
    scenario: v.optional(readingLabScenarioValidator),
    title: v.optional(v.string()),
    topic: v.optional(v.string()),
    hook: v.optional(v.string()),
    paragraphs: v.optional(v.array(contentParagraphValidator)),
    coachPrompt: v.optional(v.string()),
    wordCount: v.optional(v.number()),
    estimatedReadTime: v.optional(v.number()),
    error: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
    completedAt: v.union(v.number(), v.null()),
  })
    .index("by_userId_and_sessionId_and_createdAt", ["userId", "sessionId", "createdAt"])
    .index("by_userId_and_status_and_createdAt", ["userId", "status", "createdAt"]),

  roleplaySessions: defineTable({
    userId: v.id("users"),
    chatSessionId: v.id("chatSessions"),
    coachSessionId: v.optional(v.id("coachSessions")),
    status: roleplayStatusValidator,
    request: roleplayRequestValidator,
    scenario: v.optional(roleplayScenarioValidator),
    currentSceneIndex: v.number(),
    turnCount: v.number(),
    maxTurns: v.number(),
    review: v.optional(roleplayReviewValidator),
    reviewStatus: v.optional(roleplayReviewStatusValidator),
    reviewGenerationStartedAt: v.optional(v.number()),
    reviewError: v.optional(v.string()),
    error: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
    startedAt: v.union(v.number(), v.null()),
    completedAt: v.union(v.number(), v.null()),
  })
    .index("by_userId_and_chatSessionId_and_createdAt", ["userId", "chatSessionId", "createdAt"])
    .index("by_userId_and_status_and_createdAt", ["userId", "status", "createdAt"]),

  roleplaySimulationPrompts: defineTable({
    userId: v.id("users"),
    roleplaySessionId: v.id("roleplaySessions"),
    model: v.string(),
    promptCompilerInput: v.optional(v.string()),
    directorSeedPrompt: v.optional(v.string()),
    simulationPrompt: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_roleplaySessionId", ["roleplaySessionId"])
    .index("by_userId_and_createdAt", ["userId", "createdAt"]),

  roleplayMessages: defineTable({
    userId: v.id("users"),
    roleplaySessionId: v.id("roleplaySessions"),
    role: roleplayMessageRoleValidator,
    speakerName: v.optional(v.string()),
    content: v.string(),
    translation: v.optional(v.string()),
    sceneIndex: v.number(),
    turnIndex: v.number(),
    sequence: v.optional(v.number()),
    clientTurnId: v.optional(v.string()),
    paceTargetMs: v.optional(v.number()),
    responseTiming: v.optional(roleplayResponseTimingValidator),
    createdAt: v.number(),
  })
    .index("by_roleplaySessionId_and_createdAt", ["roleplaySessionId", "createdAt"])
    .index("by_roleplaySessionId_and_sequence", ["roleplaySessionId", "sequence"])
    .index("by_roleplaySessionId_and_turnIndex_and_sequence", ["roleplaySessionId", "turnIndex", "sequence"])
    .index("by_roleplaySessionId_and_clientTurnId", ["roleplaySessionId", "clientTurnId"]),

  roleplayCoachMessages: defineTable({
    userId: v.id("users"),
    roleplaySessionId: v.id("roleplaySessions"),
    role: roleplayCoachMessageRoleValidator,
    content: v.string(),
    toolType: v.optional(roleplayCoachToolTypeValidator),
    helpedBeforeTurnIndex: v.optional(v.number()),
    createdAt: v.number(),
  }).index("by_roleplaySessionId_and_createdAt", ["roleplaySessionId", "createdAt"]),
});
