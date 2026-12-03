import { catchUpPeriodValidator } from "./domains/learning_plan/catch_up_validators";
import { customChallengeValidator } from "./domains/learning_plan/challenge_validators";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { taskValidator, reportValidator, applicationValidator } from "./domains/assessment/validators";
import { partnerPersonalityProfileValidator } from "./domains/practice_partners/personality";
import { learnerPortraitConversationValidator, learnerPortraitNotesValidator } from "./domains/coaching/portrait/validators";
import {
  planningDraftValidator,
  planningReplyValidator,
} from "./domains/learning_plan/planning_validators";
import {
  generalConversationRoleValidator,
  coachSessionModeValidator,
  coachSessionOriginValidator,
  coachQuickActionValidator,
  conversationFocusValidator,
  readingMetadataValidator,
  readingOriginValidator,
  readingParagraphValidator,
  readingSourceValidator,
  readingStatusValidator,
  languageValidator,
  desiredLanguageSelfValidator,
  languageArchetypeValidator,
  activityFamilyValidator,
  activityEvidenceAttributionValidator,
  activityEvidenceLaunchKindValidator,
  activityEvidenceSourceKindValidator,
  learningActivityLaunchValidator,
  learningActivityStatusValidator,
  l2ExpressionValidator,
  chatMessageUiValidator,
  phrasePackRequestValidator,
  learningPlanStatusValidator,
  coachStyleValidator,
  practiceModeValidator,
  practiceSessionStatusValidator,
  practiceSizeValidator,
  proficiencyLevelValidator,
  readingLabRequestValidator,
  readingLabOrientationValidator,
  readingComprehensionEstimateValidator,
  readingLabScenarioValidator,
  readingLabStatusValidator,
  sceneDescriptionPlanValidator,
  sceneDescriptionRequestValidator,
  sceneDescriptionClosingStateValidator,
  sceneDescriptionCompletionReasonValidator,
  sceneDescriptionReviewStatusValidator,
  sceneDescriptionReviewValidator,
  sceneDescriptionStatusValidator,
  sceneDescriptionStyleValidator,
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
  termCatalogExampleValidator,
  termCatalogPriorityValidator,
  termMeaningExampleValidator,
  termMeaningValidator,
  trainingRhythmValidator,
  exposureChannelValidator,
  exposureSourceValidator,
  comprehensionLevelValidator,
  exposureAttentionModeValidator,
  exposureSubtitleModeValidator,
  guidedLearningEvidenceValidator,
  guidedLearningMemoryEvidenceValidator,
  guidedLearningMessageRoleValidator,
  guidedLearningRequirementAssessmentValidator,
  guidedLearningTaskValidator,
  guidedLearningAssistanceValidator,
  guidedLearningAudioEvidenceValidator,
  guidedLearningPhaseValidator,
  guidedLearningRequestValidator,
  guidedLearningReviewStatusValidator,
  guidedLearningReviewValidator,
  guidedLearningStatusValidator,
  guidedLearningSupportValidator,
  learningContextFamilyValidator,
  learningTargetValidator,
  accessGrantScopeValidator,
  accessPlanStatusValidator,
  coachAccessGrantModeValidator,
  planAssignmentSourceValidator,
  userRoleValidator,
  coachAccessModeValidator,
  storedCoachCapabilityValidator,
  coachExceptionStatusValidator,
  coachAppointmentSourceValidator,
  coachAppointmentStatusValidator,
  coachPolicySettingsValidator,
  coachRelationshipStanceValidator,
  coachScheduleSlotValidator,
  learningActivityAvailabilityValidator,
  learningActivitySlotKindValidator,
  learningProfilePreparationStatusValidator,
  everydayJourneyStatusValidator,
  practiceScopeValidator,
  dailyMoodResponseValidator,
  speakingEvidenceStatusValidator,
  speakingFinalizationStatusValidator,
  speakingReviewStatusValidator,
  speakingSessionLifecycleValidator,
  speakingTranscriptSpeakerValidator,
  speakingVoiceValidator,
  partnerKindValidator,
  partnerGenderValidator,
  partnerLookValidator,
  partnerHairValidator,
  partnerHairColorValidator,
  partnerAccessoryValidator,
  partnerContextValidator,
  partnerExpressionValidator,
  partnerStatusValidator,
  learnerOutcomeSourceValidator,
  learnerOutcomeSupportValidator,
  learnerOutcomeResultValidator,
  learnerOutcomeBlockerValidator,
  checkInChannelValidator,
  checkInDeliveryStatusValidator,
  roleplayChannelValidator,
  roleplayExerciseRefValidator,
  roleplayMessageInputValidator,
  roleplayMessageSupportFlagsValidator,
  roleplayMessageAnnotationValidator,
  readingLabNewsSourceValidator,
} from "./schemaValidators";

import { lifeTables } from "./domains/life_episode/tables";

export default defineSchema({
  ...lifeTables,
  journeyInvitations: defineTable({
    learningProfileId: v.id("learningProfiles"),
    kind: v.union(v.literal("catch_up"), v.literal("everyday_1000")),
    shownAt: v.number(),
    visibleUntil: v.number(),
    nextEligibleAt: v.number(),
    action: v.union(v.literal("shown"), v.literal("opened"), v.literal("dismissed")),
  }).index("by_learningProfileId_and_kind", ["learningProfileId", "kind"]),
  learningPlanTurnClaims: defineTable({
    learningProfileId: v.id("learningProfiles"),
    requestId: v.string(),
    token: v.string(),
    expiresAt: v.number(),
  }).index("by_learningProfileId", ["learningProfileId"]),
  learningPlanAgreements: defineTable({
    learningProfileId: v.id("learningProfiles"),
    conversationId: v.optional(v.number()),
    revision: v.number(),
    reply: planningReplyValidator,
    proposal: v.union(v.null(), planningDraftValidator),
    agreed: v.union(v.null(), planningDraftValidator),
    updatedAt: v.number(),
  }).index("by_learningProfileId", ["learningProfileId"]),
  learningPlanTurns: defineTable({
    learningProfileId: v.id("learningProfiles"),
    conversationId: v.optional(v.number()),
    selectedAmbitions: v.optional(v.array(v.string())),
    requestId: v.string(),
    content: v.string(),
    reportedGoalId: v.optional(v.string()),
    reportedCommitmentId: v.optional(v.string()),
    reply: planningReplyValidator,
    createdAt: v.number(),
  })
    .index("by_learningProfileId", ["learningProfileId"])
    .index("by_learningProfileId_and_requestId", [
      "learningProfileId",
      "requestId",
    ])
    .index("by_learningProfileId_and_conversationId", [
      "learningProfileId",
      "conversationId",
    ]),
  learningPlanVersions: defineTable({
    learningProfileId: v.id("learningProfiles"),
    conversationId: v.optional(v.number()),
    plan: planningDraftValidator,
    activatedAt: v.number(),
  }).index("by_learningProfileId", ["learningProfileId"]),
  learningGoalAttempts: defineTable({
    learningProfileId: v.id("learningProfiles"),
    goalId: v.string(),
    goalTitle: v.string(),
    proof: v.string(),
    commitmentId: v.optional(v.string()),
    commitmentTitle: v.optional(v.string()),
    report: v.string(),
    createdAt: v.number(),
  })
    .index("by_learningProfileId", ["learningProfileId"])
    .index("by_learningProfileId_and_commitmentId", [
      "learningProfileId",
      "commitmentId",
    ]),
  learningPlanReminderDeliveries: defineTable({
    learningProfileId: v.id("learningProfiles"),
    userId: v.id("users"),
    commitmentId: v.string(),
    goalId: v.string(),
    targetDate: v.string(),
    kind: v.union(v.literal("due"), v.literal("overdue")),
    recipient: v.string(),
    resendEmailId: v.string(),
    createdAt: v.number(),
  })
    .index("by_learningProfileId_and_commitmentId_and_targetDate_and_kind", [
      "learningProfileId",
      "commitmentId",
      "targetDate",
      "kind",
    ])
    .index("by_learningProfileId_and_createdAt", [
      "learningProfileId",
      "createdAt",
    ]),
  users: defineTable({
    tokenIdentifier: v.string(),
    clerkUserId: v.string(),
    email: v.optional(v.string()),
    imageUrl: v.optional(v.string()),

    displayName: v.optional(v.string()),
    birthYear: v.optional(v.number()),
    timezoneOffsetMinutes: v.optional(v.number()),
    // Compatibility-only until existing user documents are migrated.
    introWalkthroughStatus: v.optional(
      v.union(v.literal("completed"), v.literal("skipped"), v.null()),
    ),
    activeLearningProfileId: v.optional(v.id("learningProfiles")),
    role: v.optional(userRoleValidator),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_tokenIdentifier", ["tokenIdentifier"])
    .index("by_clerkUserId", ["clerkUserId"]),

  learningProfiles: defineTable({
    userId: v.id("users"),
    language: languageValidator,
    setupStatus: v.union(v.literal("pending_setup"), v.literal("completed")),
    commitmentCompleted: v.optional(v.boolean()),
    proficiency: v.optional(proficiencyLevelValidator),
    examinationProgress: v.optional(v.object({
      level: v.number(), readiness: v.number(), evidenceReadiness: v.number(), examinationId: v.id("examinations"),
    })),
    domains: v.optional(v.array(v.string())),
    interests: v.optional(v.array(v.string())),
    persona: v.optional(coachStyleValidator),
    desiredLanguageSelf: v.optional(desiredLanguageSelfValidator),
    languageArchetype: v.optional(languageArchetypeValidator),
    trainingRhythm: v.optional(trainingRhythmValidator),
    exposureChannels: v.optional(v.array(exposureChannelValidator)),
    voice: v.optional(v.string()),
    speed: v.optional(v.string()),
    budgetTimeZone: v.optional(v.string()),
    readinessBasisVersion: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId_and_language", ["userId", "language"])
    .index("by_userId_and_updatedAt", ["userId", "updatedAt"]),

  examinations: defineTable({
    learningProfileId: v.id("learningProfiles"),
    startingLevel: v.number(), policyVersion: v.string(),
    status: v.union(v.literal("active"), v.literal("reviewing"), v.literal("review_failed"), v.literal("completed"), v.literal("abandoned")),
    tasks: v.array(taskValidator), startedAt: v.number(), updatedAt: v.number(),
    taskIndex: v.number(), questionIndex: v.number(),
    timeZone: v.string(),
    submittedAt: v.optional(v.number()), completedAt: v.optional(v.number()),
    reviewRevision: v.number(), reviewError: v.optional(v.string()),
    report: v.optional(reportValidator), application: v.optional(applicationValidator),
  })
    .index("by_learningProfileId_and_startedAt", ["learningProfileId", "startedAt"])
    .index("by_learningProfileId_and_submittedAt", ["learningProfileId", "submittedAt"])
    .index("by_learningProfileId_and_status", ["learningProfileId", "status"]),

  examinationResponses: defineTable({
    examinationId: v.id("examinations"), taskId: v.string(),
    choices: v.array(v.number()), text: v.string(),
    audioStorageId: v.optional(v.id("_storage")), mimeType: v.optional(v.string()), audioSeconds: v.optional(v.number()),
    transcript: v.optional(v.string()),
    listeningStorageId: v.optional(v.id("_storage")), playbackCount: v.number(),
    updatedAt: v.number(),
  }).index("by_examinationId_and_taskId", ["examinationId", "taskId"]),

  dailyMoodCheckIns: defineTable({
    learningProfileId: v.id("learningProfiles"),
    localDate: v.string(),
    timeZone: v.string(),
    response: dailyMoodResponseValidator,
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_learningProfileId_and_localDate", [
      "learningProfileId",
      "localDate",
    ])
    .index("by_learningProfileId_and_updatedAt", [
      "learningProfileId",
      "updatedAt",
    ]),

  learningProfilePreparations: defineTable({
    learningProfileId: v.id("learningProfiles"),
    status: learningProfilePreparationStatusValidator,
    requestedTermCount: v.number(),
    requestedReadingCount: v.number(),
    generatedTermCount: v.number(),
    generatedReadingCount: v.number(),
    readingIds: v.optional(v.array(v.id("digestItems"))),
    learningPlanId: v.optional(v.id("masteryPlans")),
    attemptCount: v.number(),
    attemptLimit: v.optional(v.number()),
    preparationVersion: v.optional(v.number()),
    error: v.optional(v.string()),
    startedAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
    welcomeCompletedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_learningProfileId", ["learningProfileId"]),

  coachPolicyDefinitions: defineTable({
    policyKey: v.string(),
    version: v.number(),
    status: v.union(
      v.literal("draft"),
      v.literal("active"),
      v.literal("retired"),
    ),
    settings: coachPolicySettingsValidator,
    createdBy: v.optional(v.id("users")),
    activatedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_policyKey_and_version", ["policyKey", "version"]),

  coachPolicyHeads: defineTable({
    policyKey: v.string(),
    activeDefinitionId: v.id("coachPolicyDefinitions"),
    version: v.number(),
    updatedAt: v.number(),
  }).index("by_policyKey", ["policyKey"]),

  accessPlanDefinitions: defineTable({
    planKey: v.string(),
    version: v.number(),
    status: accessPlanStatusValidator,
    coachPolicyKey: v.string(),
    createdBy: v.optional(v.id("users")),
    activatedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_planKey_and_version", ["planKey", "version"]),

  accessPlanHeads: defineTable({
    planKey: v.string(),
    activeDefinitionId: v.id("accessPlanDefinitions"),
    version: v.number(),
    updatedAt: v.number(),
  }).index("by_planKey", ["planKey"]),

  userPlanAssignments: defineTable({
    userId: v.id("users"),
    planKey: v.string(),
    source: planAssignmentSourceValidator,
    assignedBy: v.optional(v.id("users")),
    assignedAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_planKey", ["planKey"]),

  accessGrants: defineTable({
    userId: v.id("users"),
    scope: accessGrantScopeValidator,
    mode: coachAccessGrantModeValidator,
    grantedBy: v.optional(v.id("users")),
    reason: v.string(),
    expiresAt: v.optional(v.number()),
    revokedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_userId_and_scope", ["userId", "scope"]),

  coachEntitlements: defineTable({
    userId: v.id("users"),
    planKey: v.optional(v.string()),
    planDefinitionId: v.optional(v.id("accessPlanDefinitions")),
    planVersion: v.optional(v.number()),
    policyKey: v.string(),
    source: v.union(
      v.literal("default"),
      v.literal("subscription"),
      v.literal("billing"),
      v.literal("manual"),
    ),
    sourceDefinitionId: v.id("coachPolicyDefinitions"),
    sourceVersion: v.number(),
    effectivePolicy: coachPolicySettingsValidator,
    accessMode: v.optional(coachAccessGrantModeValidator),
    accessGrantExpiresAt: v.optional(v.number()),
    allAccessMode: v.optional(coachAccessGrantModeValidator),
    allAccessGrantExpiresAt: v.optional(v.number()),
    cacheUpdatedAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_planKey", ["planKey"])
    .index("by_policyKey_and_sourceVersion", ["policyKey", "sourceVersion"]),

  commitmentNarrationAssets: defineTable({
    beatId: v.union(
      v.literal("honesty"),
      v.literal("messy"),
      v.literal("support"),
      v.literal("real-talk"),
      v.literal("deal"),
      v.literal("signature"),
    ),
    version: v.number(),
    storageId: v.id("_storage"),
    contentHash: v.string(),
    voice: v.string(),
    model: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_version_and_beatId", ["version", "beatId"]),

  accessAudits: defineTable({
    actorUserId: v.optional(v.id("users")),
    targetUserId: v.id("users"),
    action: v.union(
      v.literal("bootstrap"),
      v.literal("role_grant"),
      v.literal("role_revoke"),
      v.literal("plan_assign"),
      v.literal("access_grant"),
      v.literal("access_revoke"),
    ),
    scope: v.optional(accessGrantScopeValidator),
    planKey: v.optional(v.string()),
    expiresAt: v.optional(v.number()),
    reason: v.string(),
    createdAt: v.number(),
  }).index("by_targetUserId_and_createdAt", ["targetUserId", "createdAt"]),

  terms: defineTable({
    learningProfileId: v.id("learningProfiles"),
    language: languageValidator,
    term: v.string(),
    termLower: v.string(),
    meanings: v.array(termMeaningValidator),
    meaningEnrichmentStatus: v.optional(v.union(
      v.literal("pending"),
      v.literal("complete"),
      v.literal("failed"),
    )),
    meaningEnrichmentUpdatedAt: v.optional(v.number()),
    pendingMeaningEnrichments: v.optional(v.array(v.object({ translation: v.string(), startedAt: v.number() }))),
    notes: v.optional(v.string()),
    favorite: v.boolean(),
    isArchived: v.optional(v.boolean()),
    status: srsLevelValidator,
    reviewCount: v.number(),
    lastReviewedAt: v.union(v.number(), v.null()),
    lastReviewOutcome: v.optional(
      v.union(v.literal("promote"), v.literal("review")),
    ),
    lastPracticeSessionId: v.optional(v.id("practiceSessions")),
    catalogTrack: v.optional(v.literal("everyday_1000")),
    catalogPriority: v.optional(termCatalogPriorityValidator),
    catalogRank: v.optional(v.number()),
    catalogOrder: v.optional(v.number()),
    catalogStep: v.optional(v.number()),
    catalogExamples: v.optional(v.array(termCatalogExampleValidator)),
    labels: v.optional(v.array(v.string())),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_learningProfileId_and_createdAt", [
      "learningProfileId",
      "createdAt",
    ])
    .index("by_learningProfileId_and_lastReviewedAt", [
      "learningProfileId",
      "lastReviewedAt",
    ])
    .index("by_learningProfileId_and_status", ["learningProfileId", "status"])
    .index("by_learningProfileId_and_reviewCount", [
      "learningProfileId",
      "reviewCount",
    ])
    .index("by_learningProfileId_and_termLower", [
      "learningProfileId",
      "termLower",
    ])
    .index("by_learningProfileId_and_favorite", [
      "learningProfileId",
      "favorite",
    ])
    .index("by_learningProfileId_and_catalogTrack_and_createdAt", [
      "learningProfileId",
      "catalogTrack",
      "createdAt",
    ])
    .index("by_learningProfileId_and_catalogTrack_and_status", [
      "learningProfileId",
      "catalogTrack",
      "status",
    ])
    .index("by_learningProfileId_and_catalogTrack_and_reviewCount", [
      "learningProfileId",
      "catalogTrack",
      "reviewCount",
    ])
    .index("by_learningProfileId_and_catalogPriority_and_catalogStep", [
      "learningProfileId",
      "catalogPriority",
      "catalogStep",
    ])
    .index("by_learningProfileId_and_catalogTrack_and_lastReviewedAt", [
      "learningProfileId",
      "catalogTrack",
      "lastReviewedAt",
    ]),

  termCatalogEntries: defineTable({
    language: languageValidator,
    rank: v.number(),
    priority: termCatalogPriorityValidator,
    priorityOrder: v.number(),
    term: v.string(),
    termLower: v.string(),
    meaning: v.string(),
    examples: v.array(termCatalogExampleValidator),
    meanings: v.optional(v.array(termMeaningValidator)),
  })
    .index("by_language_and_rank", ["language", "rank"])
    .index("by_language_and_priority_and_rank", [
      "language",
      "priority",
      "rank",
    ])
    .index("by_language_and_priority_and_priorityOrder", [
      "language",
      "priority",
      "priorityOrder",
    ])
    .index("by_language_and_termLower", ["language", "termLower"]),

  everydayTermJourneys: defineTable({
    learningProfileId: v.id("learningProfiles"),
    language: languageValidator,
    status: everydayJourneyStatusValidator,
    activePriority: termCatalogPriorityValidator,
    activeStep: v.number(),
    priority1Introduced: v.number(),
    priority1Mastered: v.number(),
    priority2Introduced: v.number(),
    priority2Mastered: v.number(),
    priority3Introduced: v.number(),
    priority3Mastered: v.number(),
    priority4Introduced: v.number(),
    priority4Mastered: v.number(),
    lastStepCompletedOn: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_learningProfileId", ["learningProfileId"]),

  learningActions: defineTable({
    learningProfileId: v.id("learningProfiles"),
    language: languageValidator,
    canonicalIssue: v.string(),
    title: v.string(),
    detail: v.string(),
    occurrenceCount: v.number(),
    lastSeenAt: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_learningProfileId_and_lastSeenAt", [
      "learningProfileId",
      "lastSeenAt",
    ])
    .index("by_learningProfileId_and_canonicalIssue", [
      "learningProfileId",
      "canonicalIssue",
    ]),

  learningFocusEvidence: defineTable({
    learningProfileId: v.id("learningProfiles"),
    learningFocusId: v.id("learningActions"),
    roleplaySessionId: v.id("roleplaySessions"),
    evidence: v.string(),
    observedAt: v.number(),
    createdAt: v.number(),
  })
    .index("by_learningFocusId_and_roleplaySessionId", [
      "learningFocusId",
      "roleplaySessionId",
    ])
    .index("by_learningProfileId_and_observedAt", [
      "learningProfileId",
      "observedAt",
    ]),

  aiUsage: defineTable({
    userId: v.id("users"),
    date: v.string(),
    kind: v.string(),
    count: v.number(),
    updatedAt: v.number(),
  }).index("by_userId_and_date_and_kind", ["userId", "date", "kind"]),

  coachSchedules: defineTable({
    learningProfileId: v.id("learningProfiles"),
    timeZone: v.string(),
    weeklySlots: v.array(coachScheduleSlotValidator),
    status: v.union(v.literal("active"), v.literal("paused")),
    policyVersion: v.number(),
    revision: v.number(),
    notificationsEnabled: v.boolean(),
    reminderOffsetMinutes: v.number(),
    recentPatternEdits: v.array(v.number()),
    recentReschedules: v.array(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_learningProfileId", ["learningProfileId"])
    .index("by_status_and_updatedAt", ["status", "updatedAt"]),

  coachScheduleReviews: defineTable({
    learningProfileId: v.id("learningProfiles"),
    scheduleId: v.id("coachSchedules"),
    recommendationKey: v.string(),
    decision: v.union(
      v.literal("deferred"),
      v.literal("temporary"),
      v.literal("kept"),
      v.literal("applied"),
    ),
    snoozedUntil: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_learningProfileId", ["learningProfileId"]),

  coachScheduleExceptions: defineTable({
    scheduleId: v.id("coachSchedules"),
    learningProfileId: v.id("learningProfiles"),
    sourceLocalDate: v.string(),
    sourceStartMinute: v.number(),
    kind: v.union(v.literal("cancel"), v.literal("reschedule")),
    status: coachExceptionStatusValidator,
    targetLocalDate: v.optional(v.string()),
    targetStartMinute: v.optional(v.number()),
    timeZone: v.string(),
    scheduleRevision: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
    revertedAt: v.optional(v.number()),
    supersededAt: v.optional(v.number()),
  })
    .index("by_scheduleId_and_sourceLocalDate_and_sourceStartMinute", [
      "scheduleId",
      "sourceLocalDate",
      "sourceStartMinute",
    ])
    .index("by_scheduleId_and_status_and_sourceLocalDate", [
      "scheduleId",
      "status",
      "sourceLocalDate",
    ])
    .index("by_learningProfileId_and_createdAt", [
      "learningProfileId",
      "createdAt",
    ]),

  coachAppointmentOccurrences: defineTable({
    scheduleId: v.id("coachSchedules"),
    learningProfileId: v.id("learningProfiles"),
    sourceLocalDate: v.string(),
    localDate: v.string(),
    timeZone: v.string(),
    startAt: v.number(),
    endAt: v.number(),
    scheduleRevision: v.number(),
    source: coachAppointmentSourceValidator,
    status: coachAppointmentStatusValidator,
    exceptionId: v.optional(v.id("coachScheduleExceptions")),
    sourceStartMinute: v.number(),
    arrivedAt: v.optional(v.number()),
    cancelledAt: v.optional(v.number()),
    missedAt: v.optional(v.number()),
    // Legacy persisted fields retained until old appointment rows age out.
    // Runtime access no longer reads or writes them.
    freeConversationStartedAt: v.optional(v.number()),
    freeConversationEndsAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_learningProfileId_and_startAt", ["learningProfileId", "startAt"])
    .index("by_learningProfileId_and_status_and_startAt", [
      "learningProfileId",
      "status",
      "startAt",
    ])
    .index("by_schedule_sourceDate_sourceStart_source", [
      "scheduleId",
      "sourceLocalDate",
      "sourceStartMinute",
      "source",
    ])
    .index("by_scheduleId_and_source_and_status_and_sourceLocalDate", [
      "scheduleId",
      "source",
      "status",
      "sourceLocalDate",
    ])
    .index("by_exceptionId_and_source", ["exceptionId", "source"])
    .index("by_status_and_startAt", ["status", "startAt"])
    .index("by_status_and_endAt", ["status", "endAt"]),

  coachUsageDays: defineTable({
    learningProfileId: v.id("learningProfiles"),
    localDate: v.string(),
    timeZone: v.string(),
    policyVersion: v.number(),
    limitedTurnsReserved: v.number(),
    limitedTurnsUsed: v.number(),
    limitedSessionsUsed: v.optional(v.number()),
    updatedAt: v.number(),
  }).index("by_learningProfileId_and_localDate", [
    "learningProfileId",
    "localDate",
  ]),

  coachAccessClaims: defineTable({
    learningProfileId: v.id("learningProfiles"),
    capability: storedCoachCapabilityValidator,
    aiKind: v.optional(v.string()),
    aiReservationActive: v.optional(v.boolean()),
    accessKey: v.string(),
    localDate: v.string(),
    accessMode: coachAccessModeValidator,
    occurrenceId: v.optional(v.id("coachAppointmentOccurrences")),
    status: v.union(
      v.literal("reserved"),
      v.literal("result_persisted"),
      v.literal("consumed"),
      v.literal("released"),
    ),
    resultPersistedAt: v.optional(v.number()),
    reservationReleasedAt: v.optional(v.number()),
    leaseExpiresAt: v.optional(v.number()),
    generalChatSessionId: v.optional(v.id("chatSessions")),
    expiresAt: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_accessKey", ["accessKey"])
    .index("by_generalChatSessionId_and_localDate_and_status", [
      "generalChatSessionId",
      "localDate",
      "status",
    ])
    .index("by_status_and_expiresAt", ["status", "expiresAt"]),

  coachBriefs: defineTable({
    learningProfileId: v.id("learningProfiles"),
    schemaVersion: v.number(),
    computedAt: v.number(),
    dirty: v.boolean(),
    currentOccurrenceId: v.optional(v.id("coachAppointmentOccurrences")),
    nextOccurrenceAt: v.optional(v.number()),
    recentAppointments: v.array(
      v.object({
        startAt: v.number(),
        status: coachAppointmentStatusValidator,
        lateChange: v.boolean(),
      }),
    ),
    currentWeekAnytimeCompleted: v.number(),
    currentWeekCoachCompleted: v.number(),
    previousWeekAnytimeCompleted: v.number(),
    previousWeekCoachCompleted: v.number(),
    recentLearningActions: v.array(
      v.object({ title: v.string(), detail: v.string(), count: v.number() }),
    ),
    activeDays: v.number(),
    relationshipStance: coachRelationshipStanceValidator,
    cueKey: v.optional(v.string()),
    consumedCueKey: v.optional(v.string()),
    updatedAt: v.number(),
  }).index("by_learningProfileId", ["learningProfileId"]),

  pushSubscriptions: defineTable({
    userId: v.id("users"),
    endpointHash: v.string(),
    endpoint: v.string(),
    p256dh: v.string(),
    auth: v.string(),
    enabled: v.boolean(),
    expirationTime: v.optional(v.number()),
    userAgentCategory: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId_and_enabled", ["userId", "enabled"])
    .index("by_endpointHash", ["endpointHash"]),

  coachReminderDeliveries: defineTable({
    occurrenceId: v.id("coachAppointmentOccurrences"),
    subscriptionId: v.id("pushSubscriptions"),
    offsetMinutes: v.number(),
    status: v.union(
      v.literal("pending"),
      v.literal("delivered"),
      v.literal("failed"),
    ),
    attemptCount: v.number(),
    errorCode: v.optional(v.string()),
    nextAttemptAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_occurrenceId_and_subscriptionId_and_offsetMinutes", [
    "occurrenceId",
    "subscriptionId",
    "offsetMinutes",
  ]),

  coachEmailReminderDeliveries: defineTable({
    occurrenceId: v.id("coachAppointmentOccurrences"),
    userId: v.id("users"),
    learningProfileId: v.optional(v.id("learningProfiles")),
    offsetMinutes: v.number(),
    recipient: v.string(),
    resendEmailId: v.string(),
    kind: v.optional(
      v.union(
        v.literal("steady"),
        v.literal("in_motion"),
        v.literal("reduced_pressure"),
        v.literal("final_notice"),
        v.literal("returning"),
      ),
    ),
    createdAt: v.number(),
  })
    .index("by_occurrenceId_and_offsetMinutes", [
      "occurrenceId",
      "offsetMinutes",
    ])
    .index("by_learningProfileId_and_createdAt", [
      "learningProfileId",
      "createdAt",
    ])
    .index("by_learningProfileId_and_kind_and_createdAt", [
      "learningProfileId",
      "kind",
      "createdAt",
    ]),

  digestItems: defineTable({
    learningProfileId: v.id("learningProfiles"),
    title: v.string(),
    topic: v.string(),
    paragraphs: v.array(readingParagraphValidator),
    hook: v.optional(v.string()),
    medium: v.optional(v.string()),
    sources: v.optional(v.array(readingSourceValidator)),
    meta: v.optional(readingMetadataValidator),
    origin: v.optional(readingOriginValidator),
    importKind: v.optional(readingImportKindValidator),
    importModel: v.optional(v.string()),
    wordCount: v.number(),
    estimatedReadTime: v.number(),
    status: readingStatusValidator,
    readProgress: v.number(),
    currentSentenceIndex: v.number(),
    isBookmarked: v.boolean(),
    isDeleted: v.boolean(),
    generatedForDate: v.string(),
    lastReadAt: v.union(v.number(), v.null()),
    completedAt: v.union(v.number(), v.null()),
    createdAt: v.number(),
  })
    .index("by_learningProfileId_and_isDeleted_and_createdAt", [
      "learningProfileId",
      "isDeleted",
      "createdAt",
    ])
    .index("by_learningProfileId_and_isDeleted_and_status_and_createdAt", [
      "learningProfileId",
      "isDeleted",
      "status",
      "createdAt",
    ])
    .index("by_learningProfileId_and_isDeleted_and_status_and_completedAt", [
      "learningProfileId",
      "isDeleted",
      "status",
      "completedAt",
    ])
    .index("by_profile_and_isDeleted_and_isBookmarked_and_createdAt", [
      "learningProfileId",
      "isDeleted",
      "isBookmarked",
      "createdAt",
    ])
    .index("by_learningProfileId_and_generatedForDate", [
      "learningProfileId",
      "generatedForDate",
    ]),

  digestLogs: defineTable({
    learningProfileId: v.id("learningProfiles"),
    date: v.string(),
    generatedCount: v.number(),
    generatedItemIds: v.optional(v.array(v.id("digestItems"))),
    triggeredAt: v.number(),
    status: v.optional(
      v.union(
        v.literal("running"),
        v.literal("complete"),
        v.literal("failed"),
        v.literal("skipped"),
      ),
    ),
    requestedCount: v.optional(v.number()),
    attemptCount: v.optional(v.number()),
    error: v.optional(v.string()),
    completedAt: v.optional(v.number()),
  }).index("by_learningProfileId_and_date", ["learningProfileId", "date"]),

  catchUpJourneys: defineTable({
    learningProfileId: v.id("learningProfiles"),
    status: v.union(v.literal("active"), v.literal("paused"), v.literal("completed"), v.literal("ended")),
    targetDays: v.number(),
    completedDays: v.number(),
    startedOn: v.string(),
    endsOn: v.string(),
    timeZone: v.string(),
    remindersEnabled: v.boolean(),
    reminderMinute: v.number(),
    reminderWeekdays: v.array(v.number()),
    remindersWithoutReturn: v.number(),
    lastReminderOn: v.optional(v.string()),
    lastCompletedOn: v.optional(v.string()),
    pausedOn: v.optional(v.string()),
    completedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_learningProfileId", ["learningProfileId"])
    .index("by_status_and_remindersEnabled", ["status", "remindersEnabled"]),

  catchUpSessions: defineTable({
    learningProfileId: v.id("learningProfiles"),
    journeyId: v.id("catchUpJourneys"),
    coachSessionId: v.id("coachSessions"),
    generalConversationId: v.id("chatSessions"),
    learningActivityId: v.id("masteryMissions"),
    localDate: v.string(),
    period: catchUpPeriodValidator,
    ordinal: v.number(),
    status: v.union(v.literal("active"), v.literal("paused"), v.literal("completed"), v.literal("ended")),
    turnCount: v.number(),
    phase: v.optional(v.union(v.literal("sharing"), v.literal("recap"))),
    completedThroughSequence: v.optional(v.number()),
    meaningfulTurns: v.number(),
    independentTurns: v.number(),
    lastClientTurnId: v.optional(v.string()),
    observation: v.optional(v.string()),
    milestoneDays: v.optional(v.number()),
    credits: v.optional(v.number()),
    startedAt: v.number(),
    completedAt: v.optional(v.number()),
    updatedAt: v.number(),
  }).index("by_journeyId_and_localDate", ["journeyId", "localDate"])
    .index("by_generalConversationId", ["generalConversationId"])
    .index("by_coachSessionId", ["coachSessionId"])
    .index("by_learningProfileId", ["learningProfileId"]),

  catchUpReminderDeliveries: defineTable({
    journeyId: v.id("catchUpJourneys"),
    learningProfileId: v.id("learningProfiles"),
    localDate: v.string(),
    kind: v.union(v.literal("invitation"), v.literal("resume"), v.literal("pause")),
    resendEmailId: v.string(),
    createdAt: v.number(),
  }).index("by_journeyId_and_localDate", ["journeyId", "localDate"])
    .index("by_learningProfileId_and_createdAt", ["learningProfileId", "createdAt"]),

  masteryPlans: defineTable({
    learningProfileId: v.id("learningProfiles"),
    language: languageValidator,
    localDate: v.string(),
    timeZone: v.string(),
    status: learningPlanStatusValidator,
    policyVersion: v.string(),
    cycle: v.union(v.literal(0), v.literal(1)),
    swapUsed: v.boolean(),
    supplementalAdded: v.boolean(),
    baseCompletedAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
    publishedAt: v.optional(v.number()),
    recovery: v.optional(v.boolean()),
    requiredFamilies: v.optional(v.array(activityFamilyValidator)),
    explorationActivityId: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
    appointmentOccurrenceId: v.optional(v.id("coachAppointmentOccurrences")),
    scheduleRevision: v.optional(v.number()),
  })
    .index("by_learningProfileId_and_localDate", [
      "learningProfileId",
      "localDate",
    ])
    .index("by_learningProfileId_and_createdAt", [
      "learningProfileId",
      "createdAt",
    ])
    .index("by_appointmentOccurrenceId", ["appointmentOccurrenceId"]),

  masteryMissions: defineTable({
    planId: v.id("masteryPlans"),
    learningProfileId: v.id("learningProfiles"),
    language: languageValidator,
    ordinal: v.number(),
    cycle: v.union(v.literal(0), v.literal(1)),
    activityId: v.string(),
    family: activityFamilyValidator,
    title: v.string(),
    detail: v.string(),
    reasonCode: v.string(),
    status: learningActivityStatusValidator,
    launch: learningActivityLaunchValidator,
    availability: v.optional(learningActivityAvailabilityValidator),
    slotKey: v.optional(v.string()),
    slotKind: v.optional(learningActivitySlotKindValidator),
    selectionScore: v.number(),
    /** About how long the activity takes, shown on its row. */
    estimatedMinutes: v.optional(v.number()),
    preferenceOpenedAt: v.optional(v.number()),
    startedAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
    replacedAt: v.optional(v.number()),
    sourceId: v.optional(v.string()),
    fulfillmentEvidenceId: v.optional(v.id("activityEvidence")),
    fulfillmentAttribution: v.optional(activityEvidenceAttributionValidator),
    fulfillmentLaunchKind: v.optional(activityEvidenceLaunchKindValidator),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_planId_and_ordinal", ["planId", "ordinal"])
    .index("by_planId_and_status_and_ordinal", ["planId", "status", "ordinal"])
    .index("by_planId_and_slotKey_and_status", ["planId", "slotKey", "status"])
    .index("by_learningProfileId_and_status", ["learningProfileId", "status"])
    .index("by_learningProfileId_and_status_and_completedAt", [
      "learningProfileId",
      "status",
      "completedAt",
    ]),

  learningPlanAppointments: defineTable({
    planId: v.id("masteryPlans"),
    learningProfileId: v.id("learningProfiles"),
    appointmentOccurrenceId: v.id("coachAppointmentOccurrences"),
    localDate: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_planId_and_appointmentOccurrenceId", [
      "planId",
      "appointmentOccurrenceId",
    ])
    .index("by_appointmentOccurrenceId", ["appointmentOccurrenceId"])
    .index("by_learningProfileId_and_localDate", [
      "learningProfileId",
      "localDate",
    ]),

  activityEvidence: defineTable({
    learningProfileId: v.id("learningProfiles"),
    language: languageValidator,
    localDate: v.string(),
    timeZone: v.string(),
    family: activityFamilyValidator,
    launchKind: activityEvidenceLaunchKindValidator,
    sourceKind: activityEvidenceSourceKindValidator,
    sourceId: v.string(),
    credits: v.number(),
    occurredAt: v.number(),
    planId: v.optional(v.id("masteryPlans")),
    planActivityId: v.optional(v.id("masteryMissions")),
    slotKey: v.optional(v.string()),
    attribution: activityEvidenceAttributionValidator,
    createdAt: v.number(),
  })
    .index("by_sourceKind_and_sourceId", ["sourceKind", "sourceId"])
    .index("by_learningProfileId_and_sourceId", [
      "learningProfileId",
      "sourceId",
    ])
    .index("by_learningProfileId_and_occurredAt", [
      "learningProfileId",
      "occurredAt",
    ])
    .index("by_learningProfileId_and_localDate", [
      "learningProfileId",
      "localDate",
    ])
    .index("by_planId_and_occurredAt", ["planId", "occurredAt"]),

  learningActivityPreferences: defineTable({
    learningProfileId: v.id("learningProfiles"),
    activityKey: v.string(),
    offered: v.number(),
    opened: v.number(),
    completed: v.number(),
    voluntaryCompleted: v.number(),
    swappedAway: v.number(),
    positive: v.number(),
    negative: v.number(),
    lastOfferedAt: v.optional(v.number()),
    lastOpenedAt: v.optional(v.number()),
    lastCompletedAt: v.optional(v.number()),
    lastSwappedAt: v.optional(v.number()),
    updatedAt: v.number(),
  })
    .index("by_learningProfileId_and_activityKey", [
      "learningProfileId",
      "activityKey",
    ])
    .index("by_learningProfileId_and_updatedAt", [
      "learningProfileId",
      "updatedAt",
    ]),

  exposureEntries: defineTable({
    learningProfileId: v.id("learningProfiles"),
    language: languageValidator,
    localDate: v.string(),
    timeZone: v.string(),
    durationMinutes: v.number(),
    comprehensionLevel: v.optional(comprehensionLevelValidator),
    attentionMode: v.optional(exposureAttentionModeValidator),
    targetEffectiveMinutes: v.number(),
    source: v.optional(exposureSourceValidator),
    subtitleMode: v.optional(exposureSubtitleModeValidator),
    hadVisuals: v.optional(v.boolean()),
    topics: v.array(v.string()),
    note: v.optional(v.string()),
    policyVersion: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_learningProfileId_and_localDate", [
      "learningProfileId",
      "localDate",
    ])
    .index("by_learningProfileId_and_createdAt", [
      "learningProfileId",
      "createdAt",
    ]),

  practiceSessions: defineTable({
    learningProfileId: v.id("learningProfiles"),
    language: languageValidator,
    masteryMissionId: v.optional(v.id("masteryMissions")),
    mode: practiceModeValidator,
    scope: v.optional(practiceScopeValidator),
    everydayPriority: v.optional(termCatalogPriorityValidator),
    everydayStep: v.optional(v.number()),
    everydayJourneyCompleted: v.optional(v.boolean()),
    localDate: v.optional(v.string()),
    requestedSize: practiceSizeValidator,
    termIds: v.array(v.id("terms")),
    completedTermIds: v.array(v.id("terms")),
    promotedTermIds: v.array(v.id("terms")),
    difficultTermIds: v.array(v.id("terms")),
    status: practiceSessionStatusValidator,
    startedAt: v.number(),
    completedAt: v.optional(v.number()),
  })
    .index("by_learningProfileId_and_startedAt", [
      "learningProfileId",
      "startedAt",
    ])
    .index("by_masteryMissionId", ["masteryMissionId"]),

  settings: defineTable({
    userId: v.id("users"),
    theme: v.optional(v.string()),
    themeColor: v.optional(v.string()),
    soundEffectsEnabled: v.optional(v.boolean()),
    updatedAt: v.number(),
  }).index("by_userId", ["userId"]),

  chatSessions: defineTable({
    learningProfileId: v.id("learningProfiles"),
    limitedAccessLocalDate: v.optional(v.string()),
    limitedTurnsUsed: v.optional(v.number()),
    coachSessionId: v.optional(v.id("coachSessions")),
    conversationFocus: v.optional(conversationFocusValidator),
    appointmentOccurrenceId: v.optional(v.id("coachAppointmentOccurrences")),
    turnCount: v.number(),
    substantiveAttemptCount: v.optional(v.number()),
    segmentTurnCount: v.optional(v.number()),
    segmentNumber: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_learningProfileId_and_updatedAt", [
      "learningProfileId",
      "updatedAt",
    ])
    .index("by_appointmentOccurrenceId", ["appointmentOccurrenceId"]),

  coachSessions: defineTable({
    learningProfileId: v.id("learningProfiles"),
    mode: coachSessionModeValidator,
    origin: v.optional(coachSessionOriginValidator),
    historyVisible: v.boolean(),
    generalConversationId: v.optional(v.id("chatSessions")),
    // Migration-only: remove after the production backfill has run.
    legacyChatSessionId: v.optional(v.id("chatSessions")),
    readingLabSessionId: v.optional(v.id("readingLabPieces")),
    roleplaySessionId: v.optional(v.id("roleplaySessions")),
    guidedLearningSessionId: v.optional(v.id("guidedLearningSessions")),
    sceneDescriptionSessionId: v.optional(v.id("sceneDescriptionSessions")),
    speakingSessionId: v.optional(v.id("speakingSessions")),
    appointmentOccurrenceId: v.optional(v.id("coachAppointmentOccurrences")),
    accessLeaseExpiresAt: v.optional(v.number()),
    status: v.optional(v.union(v.literal("active"), v.literal("completed"))),
    turnCount: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
    completedAt: v.optional(v.number()),
  })
    .index("by_learningProfileId_and_historyVisible_and_updatedAt", [
      "learningProfileId",
      "historyVisible",
      "updatedAt",
    ])
    .index("by_generalConversationId_and_mode", [
      "generalConversationId",
      "mode",
    ])
    .index("by_readingLabSessionId", ["readingLabSessionId"])
    .index("by_roleplaySessionId", ["roleplaySessionId"])
    .index("by_guidedLearningSessionId", ["guidedLearningSessionId"])
    .index("by_sceneDescriptionSessionId", ["sceneDescriptionSessionId"])
    .index("by_speakingSessionId", ["speakingSessionId"]),

  partners: defineTable({
    userId: v.id("users"),
    learningProfileId: v.id("learningProfiles"),
    language: languageValidator,
    kind: partnerKindValidator,
    name: v.string(),
    gender: partnerGenderValidator,
    personality: v.string(),
    personalityProfile: v.optional(partnerPersonalityProfileValidator),
    context: partnerContextValidator,
    expression: partnerExpressionValidator,
    look: partnerLookValidator,
    ringLook: v.union(partnerLookValidator, v.null()),
    innerLook: v.union(partnerLookValidator, v.null()),
    hair: partnerHairValidator,
    hairColor: partnerHairColorValidator,
    accessory: partnerAccessoryValidator,
    muted: v.boolean(),
    status: partnerStatusValidator,
    setupStep: v.optional(v.union(v.literal("saving"), v.literal("generating"), v.literal("opening"))),
    generationRequestId: v.string(),
    timeZone: v.string(),
    backstory: v.optional(v.string()),
    textingStyle: v.optional(v.string()),
    opener: v.optional(v.string()),
    pendingTurnId: v.optional(v.string()),
    pendingTurnAt: v.optional(v.number()),
    turnCount: v.number(),
    lastMessagePreview: v.optional(v.string()),
    lastMessageAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId_and_createdAt", ["userId", "createdAt"])
    .index("by_userId_and_kind", ["userId", "kind"])
    .index("by_userId_and_generationRequestId", ["userId", "generationRequestId"])
    .index("by_learningProfileId_and_updatedAt", ["learningProfileId", "updatedAt"]),

  partnerMessages: defineTable({
    partnerId: v.id("partners"),
    role: v.union(v.literal("learner"), v.literal("partner")),
    content: v.string(),
    clientTurnId: v.optional(v.string()),
    responseTo: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_partnerId_and_createdAt", ["partnerId", "createdAt"])
    .index("by_partnerId_and_clientTurnId", ["partnerId", "clientTurnId"])
    .index("by_partnerId_and_responseTo", ["partnerId", "responseTo"]),

  speakingUsageWindows: defineTable({
    userId: v.id("users"),
    kind: v.union(v.literal("day"), v.literal("cycle")),
    startAt: v.number(),
    endAt: v.number(),
    timeZone: v.string(),
    policyVersion: v.string(),
    consumedSeconds: v.number(),
    reservedSeconds: v.number(),
    startAttempts: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId_and_kind_and_startAt", ["userId", "kind", "startAt"])
    .index("by_kind_and_endAt", ["kind", "endAt"]),

  speakingSessions: defineTable({
    userId: v.id("users"),
    source: v.optional(v.literal("external")),
    externalConclusion: v.optional(v.string()),
    learningProfileId: v.id("learningProfiles"),
    coachSessionId: v.optional(v.id("coachSessions")),
    learningActivityId: v.optional(v.id("masteryMissions")),
    appointmentOccurrenceId: v.optional(v.id("coachAppointmentOccurrences")),
    requestId: v.string(),
    requestFingerprint: v.string(),
    activeKey: v.optional(v.string()),
    lifecycle: speakingSessionLifecycleValidator,
    providerSessionId: v.optional(v.string()),
    clientOfferSdp: v.optional(v.string()),
    providerAnswerSdp: v.optional(v.string()),
    answerExpiresAt: v.optional(v.number()),
    providerExpiresAt: v.optional(v.number()),
    requestedSeconds: v.number(),
    reservedSeconds: v.number(),
    dayWindowId: v.optional(v.id("speakingUsageWindows")),
    cycleWindowId: v.optional(v.id("speakingUsageWindows")),
    startsAt: v.number(),
    conversationCutoffAt: v.number(),
    hardDeadlineAt: v.number(),
    policyVersion: v.string(),
    promptVersion: v.string(),
    modelVersion: v.string(),
    voice: speakingVoiceValidator,
    mode: v.union(v.literal("open_conversation"), v.literal("planned_practice")),
    contextJson: v.string(),
    creationStartedAt: v.optional(v.number()),
    observerReadyAt: v.optional(v.number()),
    providerStartedAt: v.optional(v.number()),
    providerTerminalAt: v.optional(v.number()),
    providerTerminalUsageSeconds: v.optional(v.number()),
    providerTerminalReason: v.optional(v.string()),
    observationCompletedAt: v.optional(v.number()),
    openingSentAt: v.optional(v.number()),
    openingAcknowledgedAt: v.optional(v.number()),
    windDownSentAt: v.optional(v.number()),
    windDownAcknowledgedAt: v.optional(v.number()),
    lastHelpAcknowledgedAt: v.optional(v.number()),
    instructionFailureCode: v.optional(v.string()),
    lastObservedUsageSeconds: v.number(),
    delegatedSpendUsd: v.optional(v.number()),
    delegatedResponseCount: v.optional(v.number()),
    delegatedSpendGuardTriggeredAt: v.optional(v.number()),
    finalUsageSeconds: v.optional(v.number()),
    finalizationStatus: speakingFinalizationStatusValidator,
    finalReason: v.optional(v.string()),
    transcriptComplete: v.boolean(),
    transcriptGapReason: v.optional(v.string()),
    observationGapReason: v.optional(v.string()),
    reviewStatus: speakingReviewStatusValidator,
    evidenceStatus: speakingEvidenceStatusValidator,
    closeRequestedAt: v.optional(v.number()),
    lastHelpAt: v.optional(v.number()),
    helpCount: v.optional(v.number()),
    closedAt: v.optional(v.number()),
    failureCode: v.optional(v.string()),
    reconciliationAttempts: v.optional(v.number()),
    nextReconciliationAt: v.optional(v.number()),
    quarantinedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId_and_requestId", ["userId", "requestId"])
    .index("by_userId_and_activeKey", ["userId", "activeKey"])
    .index("by_activeKey_and_updatedAt", ["activeKey", "updatedAt"])
    .index("by_learningProfileId_and_createdAt", ["learningProfileId", "createdAt"])
    .index("by_providerSessionId", ["providerSessionId"])
    .index("by_learningProfileId_and_activeKey", ["learningProfileId", "activeKey"]),

  speakingTranscriptBatches: defineTable({
    speakingSessionId: v.id("speakingSessions"),
    batchId: v.string(),
    sequence: v.number(),
    fragments: v.array(v.object({
      speaker: speakingTranscriptSpeakerValidator,
      eventId: v.string(),
      delta: v.string(),
      startMs: v.number(),
      endMs: v.number(),
      receiverSequence: v.number(),
    })),
    createdAt: v.number(),
  })
    .index("by_speakingSessionId_and_sequence", ["speakingSessionId", "sequence"])
    .index("by_speakingSessionId_and_batchId", ["speakingSessionId", "batchId"]),

  speakingBackendUsage: defineTable({
    speakingSessionId: v.id("speakingSessions"),
    responseId: v.string(),
    model: v.string(),
    serviceTier: v.optional(v.string()),
    inputTokens: v.number(),
    cachedInputTokens: v.number(),
    outputTokens: v.number(),
    reasoningTokens: v.number(),
    outcome: v.string(),
    estimatedCostUsd: v.number(),
    pricingVersion: v.string(),
    createdAt: v.number(),
  })
    .index("by_speakingSessionId_and_responseId", ["speakingSessionId", "responseId"])
    .index("by_speakingSessionId", ["speakingSessionId"]),

  chatMessages: defineTable({
    sessionId: v.id("chatSessions"),
    role: generalConversationRoleValidator,
    content: v.string(),
    imageIds: v.optional(v.array(v.id("conversationImages"))),
    expression: v.optional(l2ExpressionValidator),
    ui: v.optional(chatMessageUiValidator),
    phrasePackOffer: v.optional(phrasePackRequestValidator),
    suggestions: v.optional(v.array(v.string())),
    sequence: v.optional(v.number()),
    clientTurnId: v.optional(v.string()),
    quickAction: v.optional(coachQuickActionValidator),
    recallEligible: v.optional(v.boolean()),
    createdAt: v.number(),
  })
    .index("by_sessionId_and_createdAt", ["sessionId", "createdAt"])
    .index("by_sessionId_and_ui_kind", ["sessionId", "ui.kind"])
    .index("by_sessionId_and_sequence", ["sessionId", "sequence"])
    .index("by_sessionId_and_clientTurnId", ["sessionId", "clientTurnId"]),

  conversationImages: defineTable({
    learningProfileId: v.id("learningProfiles"),
    storageId: v.id("_storage"),
    clientTurnId: v.string(),
    fileName: v.string(),
    mediaType: v.string(),
    sizeBytes: v.number(),
    width: v.number(),
    height: v.number(),
    messageId: v.optional(v.id("chatMessages")),
    createdAt: v.number(),
  })
    .index("by_storageId", ["storageId"])
    .index("by_learningProfileId_and_createdAt", ["learningProfileId", "createdAt"])
    .index("by_messageId", ["messageId"]),

  // L2's running picture of the learner, folded from ordinary General Conversations.
  learnerPortraits: defineTable({
    learningProfileId: v.id("learningProfiles"),
    notes: learnerPortraitNotesValidator,
    recentConversations: v.array(learnerPortraitConversationValidator),
    /** createdAt of the newest chat message already folded in. */
    processedThrough: v.number(),
    refreshClaimedAt: v.optional(v.number()),
    updatedAt: v.number(),
  }).index("by_learningProfileId", ["learningProfileId"]),

  conversationRecallChunks: defineTable({
    learningProfileId: v.id("learningProfiles"),
    sourceConversationId: v.id("chatSessions"),
    sourceUserMessageId: v.id("chatMessages"),
    sourceAssistantMessageId: v.id("chatMessages"),
    text: v.string(),
    embedding: v.array(v.number()),
    embeddingVersion: v.number(),
    vectorPartition: v.optional(v.string()),
    sourceCreatedAt: v.number(),
  })
    .index("by_sourceConversationId", ["sourceConversationId"])
    .index("by_sourceUserMessageId", ["sourceUserMessageId"])
    .searchIndex("search_text", {
      searchField: "text",
      filterFields: ["learningProfileId", "embeddingVersion"],
    })
    .vectorIndex("by_embedding", {
      vectorField: "embedding",
      dimensions: 1536,
      filterFields: ["vectorPartition"],
    }),

  guidedLearningSessions: defineTable({
    learningProfileId: v.id("learningProfiles"),
    topicId: v.optional(v.string()),
    chatSessionId: v.id("chatSessions"),
    clientRequestId: v.optional(v.string()),
    coachSessionId: v.optional(v.id("coachSessions")),
    masteryMissionId: v.optional(v.id("masteryMissions")),
    status: guidedLearningStatusValidator,
    request: guidedLearningRequestValidator,
    phase: guidedLearningPhaseValidator,
    support: guidedLearningSupportValidator,
    challengeLevel: v.number(),
    turnCount: v.number(),
    substantiveAttemptCount: v.optional(v.number()),
    segmentTurnCount: v.optional(v.number()),
    segmentNumber: v.optional(v.number()),
    softTurnTarget: v.number(),
    hardTurnLimit: v.number(),
    independentSuccesses: v.number(),
    independentContextFamilies: v.optional(
      v.array(learningContextFamilyValidator),
    ),
    independentContextKeys: v.optional(v.array(v.string())),
    nextGoal: v.string(),
    review: v.optional(guidedLearningReviewValidator),
    reviewStatus: v.optional(guidedLearningReviewStatusValidator),
    reviewGenerationStartedAt: v.optional(v.number()),
    reviewError: v.optional(v.string()),
    error: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
    completedAt: v.union(v.number(), v.null()),
    endedEarly: v.optional(v.boolean()),
    completionReason: v.optional(v.union(
      v.literal("evidence_ready"),
      v.literal("learner_ended"),
      v.literal("segment_checkpoint"),
      v.literal("legacy_turn_limit"),
    )),
  })
    .index("by_learningProfileId_and_status_and_updatedAt", [
      "learningProfileId",
      "status",
      "updatedAt",
    ])
    .index("by_learningProfileId_and_updatedAt", [
      "learningProfileId",
      "updatedAt",
    ])
    .index("by_learningProfileId_and_topicId_and_updatedAt", [
      "learningProfileId",
      "topicId",
      "updatedAt",
    ])
    .index("by_coachSessionId", ["coachSessionId"])
    .index("by_chatSessionId_and_createdAt", ["chatSessionId", "createdAt"])
    .index("by_chatSessionId_and_clientRequestId", [
      "chatSessionId",
      "clientRequestId",
    ]),

  guidedLearningMessages: defineTable({
    guidedLearningSessionId: v.id("guidedLearningSessions"),
    role: guidedLearningMessageRoleValidator,
    content: v.string(),
    sequence: v.number(),
    clientTurnId: v.optional(v.string()),
    substantiveAttempt: v.optional(v.boolean()),
    respondingToTaskMessageId: v.optional(v.id("guidedLearningMessages")),
    inputMode: v.optional(v.union(v.literal("text"), v.literal("audio"), v.literal("mixed"))),
    assistance: v.optional(v.array(guidedLearningAssistanceValidator)),
    audioEvidence: v.optional(v.array(guidedLearningAudioEvidenceValidator)),
    evidence: v.optional(guidedLearningEvidenceValidator),
    evidenceObservation: v.optional(v.string()),
    evidenceContextKey: v.optional(v.string()),
    evidenceContextFamily: v.optional(learningContextFamilyValidator),
    assessments: v.optional(v.array(guidedLearningRequirementAssessmentValidator)),
    nextTask: v.optional(v.union(guidedLearningTaskValidator, v.null())),
    createdAt: v.number(),
  })
    .index("by_guidedLearningSessionId_and_sequence", [
      "guidedLearningSessionId",
      "sequence",
    ])
    .index("by_guidedLearningSessionId_and_clientTurnId", [
      "guidedLearningSessionId",
      "clientTurnId",
    ]),

  guidedLearningMemories: defineTable({
    learningProfileId: v.id("learningProfiles"),
    targetKey: v.string(),
    target: learningTargetValidator,
    sessionCount: v.number(),
    coverage: v.number(),
    confidence: v.number(),
    evidence: v.array(guidedLearningMemoryEvidenceValidator),
    latestCoverageGain: v.number(),
    latestConfidenceAdjustment: v.number(),
    latestSessionId: v.id("guidedLearningSessions"),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_learningProfileId_and_targetKey", [
      "learningProfileId",
      "targetKey",
    ])
    .index("by_learningProfileId_and_updatedAt", [
      "learningProfileId",
      "updatedAt",
    ]),

  guidedLearningChapterProgress: defineTable({
    learningProfileId: v.id("learningProfiles"),
    topicId: v.string(),
    topicVersion: v.string(),
    lessonCompletedAt: v.optional(v.number()),
    lessonSessionId: v.optional(v.id("guidedLearningSessions")),
    passedPracticeSlotIds: v.array(v.string()),
    attemptCounts: v.optional(v.array(v.object({
      sessionKey: v.string(),
      count: v.number(),
    }))),
    latestLessonPassed: v.optional(v.boolean()),
    lastLessonReviewedAt: v.optional(v.number()),
    latestPracticePassed: v.optional(v.boolean()),
    latestPracticeScore: v.optional(v.union(v.number(), v.null())),
    latestPracticeSlotId: v.optional(v.union(v.string(), v.null())),
    lastPracticedAt: v.optional(v.number()),
    lastPassedAt: v.optional(v.number()),
    repairRequirementIds: v.optional(v.array(v.string())),
    updatedAt: v.number(),
  }).index("by_learningProfileId_and_topicId", ["learningProfileId", "topicId"]),

  guidedLearningLessonNotes: defineTable({
    learningProfileId: v.id("learningProfiles"),
    guidedLearningSessionId: v.id("guidedLearningSessions"),
    topicId: v.string(),
    topicVersion: v.string(),
    status: v.union(v.literal("generating"), v.literal("ready"), v.literal("failed")),
    lessonStatus: v.optional(v.union(
      v.literal("completed"),
      v.literal("ended_incomplete"),
    )),
    title: v.optional(v.string()),
    summary: v.optional(v.string()),
    keyPoints: v.optional(v.array(v.object({
      rule: v.string(),
      example: v.string(),
      english: v.string(),
    }))),
    takeaways: v.optional(v.array(v.object({
      requirementId: v.string(),
      heading: v.string(),
      explanation: v.string(),
      examples: v.array(v.object({
        target: v.string(),
        english: v.string(),
        adapted: v.boolean(),
      })),
      sourceMessageIds: v.array(v.string()),
    }))),
    corrections: v.optional(v.array(v.object({
      learnerAttempt: v.string(),
      corrected: v.string(),
      explanation: v.string(),
      sourceMessageIds: v.array(v.string()),
    }))),
    reminder: v.optional(v.array(v.object({
      requirementId: v.string(),
      rule: v.string(),
      example: v.string(),
      english: v.string(),
    }))),
    remainingRequirementIds: v.optional(v.array(v.string())),
    remainingDifficulties: v.optional(v.array(v.string())),
    unsupportedRequirementIds: v.optional(v.array(v.string())),
    error: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_guidedLearningSessionId", ["guidedLearningSessionId"])
    .index("by_learningProfileId_and_topicId", ["learningProfileId", "topicId"])
    .index("by_learningProfileId_and_topicId_and_status", [
      "learningProfileId",
      "topicId",
      "status",
    ])
    .index("by_learningProfileId_and_topicId_and_status_and_lessonStatus", [
      "learningProfileId",
      "topicId",
      "status",
      "lessonStatus",
    ]),

  readingLabPieces: defineTable({
    learningProfileId: v.id("learningProfiles"),
    sessionId: v.id("chatSessions"),
    clientRequestId: v.optional(v.string()),
    coachSessionId: v.optional(v.id("coachSessions")),
    status: readingLabStatusValidator,
    request: readingLabRequestValidator,
    scenario: v.optional(readingLabScenarioValidator),
    title: v.optional(v.string()),
    topic: v.optional(v.string()),
    hook: v.optional(v.string()),
    paragraphs: v.optional(v.array(readingParagraphValidator)),
    orientation: v.optional(readingLabOrientationValidator),
    coachPrompt: v.optional(v.string()),
    wordCount: v.optional(v.number()),
    estimatedReadTime: v.optional(v.number()),
    error: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
    completedAt: v.union(v.number(), v.null()),
    readProgress: v.optional(v.number()),
    startedReadingAt: v.optional(v.number()),
    consumedAt: v.optional(v.number()),
    comprehensionEstimate: v.optional(readingComprehensionEstimateValidator),
    comprehensionRecordedAt: v.optional(v.number()),
    savedAt: v.optional(v.number()),
    newsSources: v.optional(v.array(readingLabNewsSourceValidator)),
    newsAsOfDate: v.optional(v.string()),
    masteryMissionId: v.optional(v.id("masteryMissions")),
  })
    .index("by_learningProfileId_and_status_and_createdAt", [
      "learningProfileId",
      "status",
      "createdAt",
    ])
    .index("by_learningProfileId_and_savedAt", [
      "learningProfileId",
      "savedAt",
    ])
    .index("by_sessionId_and_createdAt", ["sessionId", "createdAt"])
    .index("by_sessionId_and_clientRequestId", [
      "sessionId",
      "clientRequestId",
    ]),

  readingLabGlosses: defineTable({
    readingLabSessionId: v.id("readingLabPieces"),
    learningProfileId: v.id("learningProfiles"),
    selectionKey: v.string(),
    selectedText: v.string(),
    contextSentence: v.string(),
    term: v.string(),
    translation: v.string(),
    grammaticalContext: v.string(),
    contextTranslation: v.string(),
    examples: v.optional(v.array(termMeaningExampleValidator)),
    savedTermId: v.optional(v.id("terms")),
    savedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_readingLabSessionId_and_selectionKey", [
      "readingLabSessionId",
      "selectionKey",
    ])
    .index("by_readingLabSessionId_and_selectedText_and_contextSentence", [
      "readingLabSessionId",
      "selectedText",
      "contextSentence",
    ])
    .index("by_readingLabSessionId_and_savedTermId", [
      "readingLabSessionId",
      "savedTermId",
    ])
    .index("by_readingLabSessionId_and_savedAt", [
      "readingLabSessionId",
      "savedAt",
    ]),

  sceneDescriptionSessions: defineTable({
    learningProfileId: v.id("learningProfiles"),
    chatSessionId: v.id("chatSessions"),
    coachSessionId: v.id("coachSessions"),
    clientRequestId: v.string(),
    masteryMissionId: v.optional(v.id("masteryMissions")),
    status: sceneDescriptionStatusValidator,
    request: sceneDescriptionRequestValidator,
    style: sceneDescriptionStyleValidator,
    plan: v.optional(sceneDescriptionPlanValidator),
    imageStorageId: v.optional(v.id("_storage")),
    imageMediaType: v.optional(v.string()),
    imageModel: v.optional(v.string()),
    turnCount: v.optional(v.number()),
    authoredTurnCount: v.optional(v.number()),
    closingState: v.optional(sceneDescriptionClosingStateValidator),
    closingStartedAtTurn: v.optional(v.number()),
    completionReason: v.optional(sceneDescriptionCompletionReasonValidator),
    openingMessageSequence: v.optional(v.number()),
    review: v.optional(sceneDescriptionReviewValidator),
    reviewStatus: v.optional(sceneDescriptionReviewStatusValidator),
    reviewGenerationStartedAt: v.optional(v.number()),
    reviewError: v.optional(v.string()),
    error: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
    readyAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
  })
    .index("by_learningProfileId_and_status_and_createdAt", [
      "learningProfileId",
      "status",
      "createdAt",
    ])
    .index("by_chatSessionId_and_createdAt", ["chatSessionId", "createdAt"])
    .index("by_chatSessionId_and_clientRequestId", [
      "chatSessionId",
      "clientRequestId",
    ])
    .index("by_coachSessionId", ["coachSessionId"])
    .index("by_masteryMissionId", ["masteryMissionId"]),

  roleplaySessions: defineTable({
    learningProfileId: v.id("learningProfiles"),
    chatSessionId: v.id("chatSessions"),
    clientRequestId: v.optional(v.string()),
    coachSessionId: v.optional(v.id("coachSessions")),
    status: roleplayStatusValidator,
    channel: v.optional(roleplayChannelValidator),
    exerciseRef: v.optional(roleplayExerciseRefValidator),
    briefGoals: v.optional(v.array(v.string())),
    greetingAudioStorageId: v.optional(v.id("_storage")),
    greetingAudioVoice: v.optional(v.string()),
    retryOfSessionId: v.optional(v.id("roleplaySessions")),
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
    masteryMissionId: v.optional(v.id("masteryMissions")),
  })
    .index("by_learningProfileId_and_status_and_createdAt", [
      "learningProfileId",
      "status",
      "createdAt",
    ])
    .index("by_coachSessionId", ["coachSessionId"])
    .index("by_chatSessionId_and_createdAt", ["chatSessionId", "createdAt"])
    .index("by_chatSessionId_and_clientRequestId", [
      "chatSessionId",
      "clientRequestId",
    ]),

  roleplaySimulationPrompts: defineTable({
    roleplaySessionId: v.id("roleplaySessions"),
    model: v.string(),
    promptCompilerInput: v.optional(v.string()),
    directorSeedPrompt: v.optional(v.string()),
    simulationPrompt: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_roleplaySessionId", ["roleplaySessionId"]),

  roleplayMessages: defineTable({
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
    actualInput: v.optional(roleplayMessageInputValidator),
    supportFlags: v.optional(roleplayMessageSupportFlagsValidator),
    heardThroughMs: v.optional(v.number()),
    annotations: v.optional(v.array(roleplayMessageAnnotationValidator)),
    createdAt: v.number(),
  })
    .index("by_roleplaySessionId_and_createdAt", [
      "roleplaySessionId",
      "createdAt",
    ])
    .index("by_roleplaySessionId_and_sequence", [
      "roleplaySessionId",
      "sequence",
    ])
    .index("by_roleplaySessionId_and_turnIndex_and_sequence", [
      "roleplaySessionId",
      "turnIndex",
      "sequence",
    ])
    .index("by_roleplaySessionId_and_clientTurnId", [
      "roleplaySessionId",
      "clientTurnId",
    ]),

  roleplayCoachMessages: defineTable({
    roleplaySessionId: v.id("roleplaySessions"),
    role: roleplayCoachMessageRoleValidator,
    content: v.string(),
    toolType: v.optional(roleplayCoachToolTypeValidator),
    helpedBeforeTurnIndex: v.optional(v.number()),
    clientMessageId: v.optional(v.string()),
    replyToClientMessageId: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_roleplaySessionId_and_createdAt", [
      "roleplaySessionId",
      "createdAt",
    ])
    .index("by_roleplaySessionId_and_clientMessageId", [
      "roleplaySessionId",
      "clientMessageId",
    ])
    .index("by_roleplaySessionId_and_replyToClientMessageId", [
      "roleplaySessionId",
      "replyToClientMessageId",
    ]),

  // Unified traceable capability & transfer observation ledger owned by learner_state.
  learnerOutcomes: defineTable({
    learningProfileId: v.id("learningProfiles"),
    outcomeKey: v.string(),
    rubricVersion: v.number(),
    source: learnerOutcomeSourceValidator,
    sourceSessionId: v.string(),
    sourceTurnId: v.string(),
    criterionKey: v.string(),
    variantKey: v.string(),
    attemptedAt: v.number(),
    promptModality: v.union(v.literal("audio"), v.literal("written")),
    responseModality: v.union(v.literal("spoken"), v.literal("typed")),
    support: learnerOutcomeSupportValidator,
    result: learnerOutcomeResultValidator,
    blocker: v.optional(learnerOutcomeBlockerValidator),
    evidenceKey: v.string(),
    recordedAt: v.number(),
  })
    .index("by_learningProfileId_and_evidenceKey", [
      "learningProfileId",
      "evidenceKey",
    ])
    .index("by_learningProfileId_and_outcomeKey_and_attemptedAt", [
      "learningProfileId",
      "outcomeKey",
      "attemptedAt",
    ])
    .index("by_learningProfileId_and_attemptedAt", [
      "learningProfileId",
      "attemptedAt",
    ]),

  // Authored real-world & phrase Challenge enrollments owned by learning_plan.
  /** One row per Learning Profile and Challenge, holding the current lock-in attempt. */
  challengeEnrollments: defineTable({
    learningProfileId: v.id("learningProfiles"),
    challengeKey: v.string(),
    edition: v.number(),
    status: v.union(v.literal("active"), v.literal("completed"), v.literal("expired"), v.literal("stopped")),
    currentStepKey: v.string(),
    revision: v.number(),
    startedAt: v.number(),
    // A lock-in runs from startedOn through endsOn, local dates in timeZone.
    startedOn: v.string(),
    endsOn: v.string(),
    timeZone: v.string(),
    extendedAt: v.optional(v.number()),
    /** The learner said they did the finale for real during this attempt. */
    finaleDoneAt: v.optional(v.number()),
    updatedAt: v.number(),
    completedAt: v.optional(v.number()),
  })
    .index("by_learningProfileId_and_challengeKey", [
      "learningProfileId",
      "challengeKey",
    ])
    .index("by_learningProfileId_and_status", [
      "learningProfileId",
      "status",
    ]),

  /**
   * Challenges a learner made with L2. A draft becomes saved when the learner
   * locks in; saved ones stay in their list to retry.
   */
  customChallenges: defineTable({
    learningProfileId: v.id("learningProfiles"),
    challengeKey: v.string(),
    status: v.union(v.literal("draft"), v.literal("saved"), v.literal("archived")),
    request: v.string(),
    challenge: customChallengeValidator,
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_learningProfileId_and_challengeKey", ["learningProfileId", "challengeKey"])
    .index("by_learningProfileId_and_status", ["learningProfileId", "status"]),

  challengeStepResults: defineTable({
    learningProfileId: v.id("learningProfiles"),
    enrollmentId: v.id("challengeEnrollments"),
    challengeKey: v.string(),
    stepKey: v.string(),
    sourceAttemptKey: v.string(),
    criterionKeys: v.array(v.string()),
    completedAt: v.number(),
  })
    .index("by_enrollmentId_and_stepKey_and_sourceAttemptKey", [
      "enrollmentId",
      "stepKey",
      "sourceAttemptKey",
    ])
    .index("by_enrollmentId_and_completedAt", [
      "enrollmentId",
      "completedAt",
    ]),

  // Idempotent turn-slot & inline card action receipts for Main Chat Agent Harness v2.
  chatActionReceipts: defineTable({
    learningProfileId: v.id("learningProfiles"),
    conversationId: v.id("chatSessions"),
    messageId: v.optional(v.id("chatMessages")),
    clientTurnId: v.optional(v.string()),
    cardRevision: v.optional(v.number()),
    action: v.string(),
    submissionId: v.string(),
    fingerprint: v.string(),
    status: v.union(v.literal("pending"), v.literal("completed"), v.literal("failed")),
    resultJson: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_conversationId_and_clientTurnId", [
      "conversationId",
      "clientTurnId",
    ])
    .index("by_messageId_and_cardRevision_and_action", [
      "messageId",
      "cardRevision",
      "action",
    ])
    .index("by_learningProfileId_and_submissionId", [
      "learningProfileId",
      "submissionId",
    ]),

  // Teacher Agreement opt-in check-in preference (replaces calendar appointment schedules).
  checkInPreferences: defineTable({
    learningProfileId: v.id("learningProfiles"),
    revision: v.number(),
    enabled: v.boolean(),
    timeZone: v.string(),
    weeklyDaysTarget: v.optional(v.number()),
    weekday: v.number(),
    localMinute: v.number(),
    channel: checkInChannelValidator,
    nextDueAt: v.number(),
    pausedUntil: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_learningProfileId", ["learningProfileId"])
    .index("by_enabled_and_nextDueAt", ["enabled", "nextDueAt"]),

  checkInDeliveries: defineTable({
    learningProfileId: v.id("learningProfiles"),
    localWeekKey: v.string(),
    channel: checkInChannelValidator,
    prefRevision: v.number(),
    dueAt: v.number(),
    status: checkInDeliveryStatusValidator,
    leaseUntil: v.optional(v.number()),
    attempt: v.number(),
    nextAttemptAt: v.number(),
    providerId: v.optional(v.string()),
    messagePreview: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_learningProfileId_and_localWeekKey_and_channel", [
      "learningProfileId",
      "localWeekKey",
      "channel",
    ])
    .index("by_status_and_nextAttemptAt", ["status", "nextAttemptAt"]),

  // Shared grounded news evidence bundles for Reading Lab Today's News (never stores personalized prose).
  newsEvidenceBundles: defineTable({
    cacheKey: v.string(),
    language: v.string(),
    region: v.string(),
    topic: v.string(),
    asOfDate: v.string(),
    policyVersion: v.number(),
    sources: v.array(readingLabNewsSourceValidator),
    factsJson: v.string(),
    createdAt: v.number(),
    expiresAt: v.number(),
  })
    .index("by_cacheKey", ["cacheKey"])
    .index("by_expiresAt", ["expiresAt"]),
});
