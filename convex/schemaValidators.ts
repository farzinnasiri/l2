import { L2_REACTIONS } from "../shared/coaching/reactions";
import { v } from "convex/values";

export const languageValidator = v.union(
  v.literal("it"),
  v.literal("de"),
  v.literal("es"),
  v.literal("fr"),
);

export const srsLevelValidator = v.union(
  v.literal(0),
  v.literal(1),
  v.literal(2),
  v.literal(3),
  v.literal(4),
);

export const proficiencyLevelValidator = v.union(
  v.literal(0),
  v.literal(1),
  v.literal(2),
  v.literal(3),
  v.literal(4),
  v.literal(5),
  v.literal(6),
);

export const coachStyleValidator = v.union(
  v.literal(1),
  v.literal(2),
  v.literal(3),
  v.literal(4),
  v.literal(5),
);

export const desiredLanguageSelfContextValidator = v.union(
  v.literal("friendships"),
  v.literal("closeness"),
  v.literal("work"),
  v.literal("independence"),
  v.literal("heritage"),
  v.literal("culture"),
);

export const desiredLanguageSelfQualityValidator = v.union(
  v.literal("quick_witted"),
  v.literal("direct"),
  v.literal("warm"),
  v.literal("reserved"),
  v.literal("precise"),
  v.literal("diplomatic"),
  v.literal("expressive"),
  v.literal("composed"),
  v.literal("authoritative"),
  v.literal("curious"),
);

export const languageArchetypeValidator = v.union(v.string(), v.null());

export const desiredLanguageSelfValidator = v.object({
  contexts: v.array(desiredLanguageSelfContextValidator),
  qualities: v.array(desiredLanguageSelfQualityValidator),
});

export const termMeaningExampleValidator = v.object({
  text: v.string(),
  translation: v.string(),
});

export const termMeaningValidator = v.object({
  translation: v.string(),
  grammaticalContext: v.optional(v.string()),
  examples: v.array(termMeaningExampleValidator),
});

export const termCatalogPriorityValidator = v.union(
  v.literal(1),
  v.literal(2),
  v.literal(3),
  v.literal(4),
);

export const termCatalogExampleValidator = v.object({
  contextPhrase: v.string(),
  contextTranslation: v.string(),
});

export const everydayJourneyStatusValidator = v.union(
  v.literal("active"),
  v.literal("complete"),
);

export const preparedTermValidator = v.object({
  term: v.string(),
  meaning: v.string(),
  grammaticalContext: v.string(),
  contextPhrase: v.string(),
  contextTranslation: v.string(),
});

export const readingSentenceValidator = v.object({
  text: v.string(),
  translation: v.string(),
  index: v.number(),
});

export const readingParagraphValidator = v.object({
  text: v.string(),
  markdown: v.optional(v.string()),
  translation: v.string(),
  sentences: v.array(readingSentenceValidator),
  index: v.number(),
});

export const readingLabOrientationValidator = v.object({
  targetLanguage: v.string(),
  english: v.string(),
});

export const readingComprehensionEstimateValidator = v.union(
  v.literal("main_idea"),
  v.literal("few_gaps"),
  v.literal("partial"),
  v.literal("mostly_lost"),
);

export const readingSourceValidator = v.object({
  title: v.string(),
  url: v.string(),
  publisher: v.optional(v.string()),
});

export const readingMetadataValidator = v.object({
  pipelineVersion: v.union(v.literal("story_v1"), v.literal("daily_digest_v2")),
  writerAgent: v.union(v.literal("storyteller"), v.literal("source_editor")),
  storyLength: v.union(v.literal("short"), v.literal("medium"), v.literal("long")),
  ideaDomainId: v.string(),
  contentFocusId: v.optional(v.string()),
  contentFocusSource: v.optional(v.union(
    v.literal("interest"),
    v.literal("fallback"),
  )),
  isExploration: v.boolean(),
  vocabularySeeds: v.array(v.string()),
  entropyNonce: v.string(),
});

export const readingStatusValidator = v.union(
  v.literal("unread"),
  v.literal("in_progress"),
  v.literal("complete"),
);

export const readingOriginValidator = v.union(
  v.literal("daily"),
  v.literal("imported"),
);

export const readingImportKindValidator = v.union(
  v.literal("text"),
  v.literal("images"),
  v.literal("pdf"),
);

export const trainingRhythmValidator = v.union(
  v.literal("pulse"),
  v.literal("flow"),
  v.literal("immersion"),
);

export const learningProfilePreparationStatusValidator = v.union(
  v.literal("selected"),
  v.literal("pending"),
  v.literal("preparing_terms"),
  v.literal("preparing_readings"),
  v.literal("preparing_plan"),
  v.literal("ready"),
  v.literal("failed"),
);

export const exposureChannelValidator = v.union(
  v.literal("l2_only"),
  v.literal("media"),
  v.literal("people"),
  v.literal("work_study"),
  v.literal("local_environment"),
);

export const exposureSourceValidator = v.union(
  v.literal("youtube"),
  v.literal("film_tv"),
  v.literal("podcast"),
  v.literal("music"),
  v.literal("audiobook"),
  v.literal("social_video"),
  v.literal("other"),
);

export const comprehensionLevelValidator = v.union(
  v.literal(0),
  v.literal(1),
  v.literal(2),
  v.literal(3),
  v.literal(4),
);

export const exposureAttentionModeValidator = v.union(
  v.literal("focused"),
  v.literal("casual"),
  v.literal("background"),
);

export const exposureSubtitleModeValidator = v.union(
  v.literal("none"),
  v.literal("learning_language"),
  v.literal("interface_language"),
  v.literal("both"),
);

export const activityFamilyValidator = v.union(
  v.literal("retrieval"),
  v.literal("input"),
  v.literal("production"),
  v.literal("repair"),
  v.literal("capture"),
);

export const learningActivityStatusValidator = v.union(
  v.literal("pending"),
  v.literal("in_progress"),
  v.literal("completed"),
  v.literal("replaced"),
  v.literal("blocked"),
);

export const learningActivityAvailabilityValidator = v.union(
  v.literal("anytime"),
  v.literal("coach_window"),
);

export const learningActivitySlotKindValidator = v.union(
  v.literal("fixed_commitment"),
  v.literal("capability"),
  v.literal("supplemental"),
);

export const activityEvidenceLaunchKindValidator = v.union(
  v.literal("zone"),
  v.literal("life"),
  v.literal("challenge_exam"),
  v.literal("practice"),
  v.literal("reading"),
  v.literal("reading_lab"),
  v.literal("roleplay"),
  v.literal("guided_learning"),
  v.literal("scene_description"),
  v.literal("capture"),
  v.literal("exposure"),
  v.literal("speaking"),
);

export const activityEvidenceSourceKindValidator = v.union(
  v.literal("zone_session"),
  v.literal("life_session"),
  v.literal("practice_session"),
  v.literal("reading"),
  v.literal("reading_lab_session"),
  v.literal("roleplay_session"),
  v.literal("guided_learning_session"),
  v.literal("scene_description_session"),
  v.literal("term"),
  v.literal("exposure_entry"),
  v.literal("speaking_session"),
);

export const activityEvidenceAttributionValidator = v.union(
  v.literal("explicit"),
  v.literal("reconciled"),
  v.literal("unplanned"),
);


export const l2ExpressionValidator = v.union(
  v.literal("neutral"),
  v.literal("happy"),
  v.literal("sad"),
  v.literal("angry"),
  v.literal("confused"),
  v.literal("suspicious"),
  v.literal("wideEyed"),
  v.literal("pokerFace"),
  v.literal("oneEyeClosed"),
  v.literal("sideEye"),
  v.literal("playful"),
  v.literal("surprised"),
  v.literal("sleepy"),
  v.literal("winking"),
  v.literal("thinking"),
  v.literal("excited"),
);

export const phrasePackItemValidator = v.object({
  term: v.string(),
  translation: v.string(),
  kind: v.union(v.literal("word"), v.literal("chunk"), v.literal("sentence")),
  meanings: v.optional(v.array(termMeaningValidator)),
});

export const phrasePackRequestValidator = v.object({ place: v.string(), count: v.number(), label: v.string() });

export const phrasePackValidator = v.object({
  place: v.string(),
  label: v.string(),
  phrases: v.array(phrasePackItemValidator),
});

export const chatCardTemplateValidator = v.union(
  v.literal("phrase_pack"),
  v.literal("plan_proposal"),
  v.literal("session_launch"),
  v.literal("challenge_card"),
  v.literal("attempt_receipt"),
);

export const chatCardPhaseValidator = v.union(
  v.literal("offered"),
  v.literal("working"),
  v.literal("ready"),
  v.literal("applied"),
  v.literal("failed"),
  v.literal("withdrawn"),
);

export const chatMessageCardV2Validator = v.object({
  kind: v.literal("card_v2"),
  version: v.literal(2),
  template: chatCardTemplateValidator,
  cardRevision: v.number(),
  phase: chatCardPhaseValidator,
  title: v.string(),
  subtitle: v.optional(v.string()),
  snapshotJson: v.string(),
  ownerRefJson: v.string(),
  expectedOwnerRevision: v.optional(v.number()),
  jobGeneration: v.optional(v.number()),
  lastResultJson: v.optional(v.string()),
});

export const chatMessageUiValidator = v.union(
  v.object({
    kind: v.literal("phrase_pack_gathering"),
    place: v.string(),
  }),
  v.object({
    kind: v.literal("phrase_pack"),
    pack: phrasePackValidator,
  }),
  chatMessageCardV2Validator,
);

export const learnerOutcomeSourceValidator = v.union(
  v.literal("guided"),
  v.literal("roleplay"),
  v.literal("life"),
);

export const learnerOutcomeSupportValidator = v.union(
  v.literal("none"),
  v.literal("replay"),
  v.literal("transcript"),
  v.literal("hint"),
  v.literal("model"),
  v.literal("unknown"),
);

export const learnerOutcomeResultValidator = v.union(
  v.literal("met"),
  v.literal("partial"),
  v.literal("missed"),
  v.literal("uncertain"),
);

export const learnerOutcomeBlockerValidator = v.union(
  v.literal("heard_choice"),
  v.literal("retrieve_reply"),
  v.literal("repair"),
  v.literal("register"),
);

export const learningPlanStatusValidator = v.union(v.literal("active"), v.literal("completed"));

export const practiceModeValidator = v.union(
  v.literal("smart"),
  v.literal("newest"),
  v.literal("hardest"),
  v.literal("random"),
);

export const practiceScopeValidator = v.union(
  v.literal("all"),
  v.literal("everyday_1000"),
);

const practiceActivitySizeValidator = v.union(v.literal(5), v.literal(10));
export const practiceSizeValidator = v.union(practiceActivitySizeValidator, v.literal(15));
export const practiceDifficultyValidator = v.union(v.literal("gentle"), v.literal("balanced"), v.literal("stretch"));

export const roleplayExerciseRefValidator = v.object({
  challengeKey: v.optional(v.string()),
  agreementId: v.optional(v.id("planAgreements")),
  edition: v.optional(v.number()),
  outcomeKey: v.string(),
  criterionKey: v.string(),
  variantKey: v.string(),
  rubricVersion: v.number(),
});

export const planAgreementTermsValidator = v.object({
  title: v.string(),
  goal: v.string(),
  days: v.number(),
  dailyMinutes: v.number(),
  startsOn: v.string(),
  deadline: v.string(),
  timeZone: v.string(),
  extendable: v.boolean(),
  verification: v.object({
    stepKey: v.string(),
    kind: v.union(v.literal("roleplay"), v.literal("prep"), v.literal("exam")),
  }),
});

export const planAgreementEndedStatusValidator = v.union(
  v.literal("verified"), v.literal("ended_by_learner"), v.literal("deadline_passed"),
);

export const planAgreementFields = {
  learningProfileId: v.id("learningProfiles"),
  challengeKey: v.string(),
  edition: v.number(),
  revisionId: v.id("planAgreementRevisions"),
  terms: planAgreementTermsValidator,
  currentStepKey: v.string(),
  startedAt: v.number(),
  finaleDoneAt: v.optional(v.number()),
  updatedAt: v.number(),
};

export const planAgreementRevisionFields = {
  learningProfileId: v.id("learningProfiles"),
  baseRevisionId: v.optional(v.id("planAgreementRevisions")),
  proposedBy: v.union(v.literal("learner"), v.literal("l2")),
  challengeKey: v.string(),
  edition: v.number(),
  terms: planAgreementTermsValidator,
  createdAt: v.number(),
};

export const challengeExamValidator = v.object({
  agreementId: v.id("planAgreements"),
  challengeKey: v.string(),
  edition: v.number(),
  stepKey: v.string(),
  planActivityId: v.id("masteryMissions"),
  status: v.union(v.literal("open"), v.literal("passed"), v.literal("not_yet")),
  feedback: v.optional(v.string()),
  startedAt: v.number(),
  decidedAt: v.optional(v.number()),
});

export const learningActivityLaunchValidator = v.union(
  v.object({ kind: v.literal("challenge_exam"), challengeKey: v.string(), edition: v.number(), stepKey: v.string() }),
  v.object({
    kind: v.literal("practice"),
    mode: practiceModeValidator,
    scope: v.optional(practiceScopeValidator),
    size: practiceActivitySizeValidator,
    sessionPurpose: v.string(),
    termIds: v.optional(v.array(v.id("terms"))),
  }),
  v.object({
    kind: v.literal("digest"),
    digestItemId: v.id("digestItems"),
  }),
  v.object({
    kind: v.literal("reading_lab"),
    format: v.union(v.literal("essay"), v.literal("article"), v.literal("dialogue"), v.literal("letter")),
    topic: v.string(),
    topicSource: v.union(v.literal("interest"), v.literal("adjacent"), v.literal("custom"), v.literal("surprise")),
    domainId: v.optional(v.string()),
    length: v.union(v.literal("short"), v.literal("medium"), v.literal("long")),
    difficulty: v.union(v.literal("simple"), v.literal("adaptive"), v.literal("challenge")),
  }),
  v.object({
    kind: v.literal("roleplay"),
    situation: v.string(),
    difficulty: v.union(v.literal("simple"), v.literal("adaptive"), v.literal("challenge")),
    pressure: v.union(v.literal("gentle"), v.literal("realistic"), v.literal("chaotic")),
    castMode: v.union(v.literal("one"), v.literal("multi"), v.literal("moving")),
    channel: v.optional(v.union(v.literal("in_person"), v.literal("text_messages"), v.literal("call"))),
    exerciseRef: v.optional(roleplayExerciseRefValidator),
    briefGoals: v.optional(v.array(v.string())),
  }),
  v.object({
    kind: v.literal("guided_learning"),
    target: v.object({
      id: v.string(),
      categoryId: v.string(),
      label: v.string(),
      outcome: v.string(),
      strategy: v.union(v.literal("systems"), v.literal("communication")),
    }),
    difficulty: v.union(v.literal("simple"), v.literal("adaptive"), v.literal("challenge")),
    selection: v.optional(v.object({
      mode: v.union(v.literal("lesson"), v.literal("practice")),
      topicId: v.string(),
      practiceSlotId: v.union(v.string(), v.null()),
      familyId: v.optional(v.string()),
      targetId: v.optional(v.string()),
    })),
  }),
  v.object({
    kind: v.literal("scene_description"),
    topic: v.string(),
    difficulty: v.union(v.literal("simple"), v.literal("adaptive"), v.literal("challenge")),
    complexity: v.union(v.literal("focused"), v.literal("layered"), v.literal("bustling")),
  }),
  v.object({
    kind: v.literal("speaking"),
    topic: v.union(v.string(), v.null()),
    communicationAim: v.string(),
    plannedSeconds: v.union(v.literal(180), v.literal(300)),
  }),
  v.object({
    kind: v.literal("capture"),
    targetCount: v.number(),
    domainId: v.optional(v.string()),
  }),
);

export const userRoleValidator = v.union(v.literal("learner"), v.literal("admin"));

export const accessPlanStatusValidator = v.union(
  v.literal("draft"),
  v.literal("active"),
  v.literal("retired"),
);

export const planAssignmentSourceValidator = v.union(
  v.literal("default"),
  v.literal("billing"),
  v.literal("manual"),
);

export const accessGrantScopeValidator = v.union(v.literal("coach"), v.literal("all"));

export const coachAccessGrantModeValidator = v.union(
  v.literal("standard"),
  v.literal("unrestricted"),
);

export const coachAccessModeValidator = v.union(
  v.literal("limited"),
  v.literal("available"),
  v.literal("unrestricted"),
);

export const dailyMoodValidator = v.union(
  v.literal("very_low"),
  v.literal("low"),
  v.literal("okay"),
  v.literal("good"),
  v.literal("very_good"),
);

export const dailyMoodResponseValidator = v.union(
  dailyMoodValidator,
  v.literal("dismissed"),
);

export const coachCapabilityValidator = v.union(
  v.literal("general_conversation"),
  v.literal("conversation_focus"),
  v.literal("reading_lab_start"),
  v.literal("reading_lab_discuss"),
  v.literal("roleplay_start"),
  v.literal("roleplay_suggestion"),
  v.literal("roleplay_turn"),
  v.literal("life_episode_turn"),
  v.literal("roleplay_coach_help"),
  v.literal("roleplay_situation_read"),
  v.literal("guided_learning_start"),
  v.literal("guided_learning_turn"),
  v.literal("scene_description_start"),
  v.literal("scene_description_turn"),
  v.literal("structured_resume"),
  v.literal("structured_finalize"),
);


export const coachStructuredFlowValidator = v.union(
  v.literal("reading_lab"),
  v.literal("roleplay"),
  v.literal("guided_learning"),
);

export const coachPolicySettingsValidator = v.object({
  limitedGeneralTurnsPerLocalDay: v.number(),
  limitedSessionsPerLocalDay: v.number(),
  limitedGeneralTurnsPerSession: v.number(),
  structuredFlowGraceMinutes: v.number(),
  coachActivityCounts: v.object({ pulse: v.number(), flow: v.number(), immersion: v.number() }),
  enabledStructuredFlows: v.array(coachStructuredFlowValidator),
  operationalAiLimits: v.record(v.string(), v.number()),
});

export const coachProfileValidator = v.object({
  _id: v.id("users"),
  _creationTime: v.number(),
  tokenIdentifier: v.string(),
  clerkUserId: v.string(),
  email: v.optional(v.string()),
  imageUrl: v.optional(v.string()),
  displayName: v.optional(v.string()),
  birthYear: v.optional(v.number()),
  activeLearningProfileId: v.optional(v.id("learningProfiles")),
  role: v.optional(userRoleValidator),
  createdAt: v.number(),
  updatedAt: v.number(),
  learningProfileId: v.id("learningProfiles"),
  learningLanguage: languageValidator,
  proficiencyLevel: proficiencyLevelValidator,
  interestAreas: v.array(v.string()),
  interests: v.array(v.string()),
  coachStyle: coachStyleValidator,
  desiredLanguageSelf: desiredLanguageSelfValidator,
  languageArchetype: v.optional(languageArchetypeValidator),
  trainingRhythm: trainingRhythmValidator,
  exposureChannels: v.array(exposureChannelValidator),
  accessPlanKey: v.string(),
});

export const practiceSessionStatusValidator = v.union(
  v.literal("active"),
  v.literal("completed"),
  v.literal("abandoned"),
);

export const generalConversationRoleValidator = v.union(v.literal("user"), v.literal("assistant"));

export const conversationFocusSourceValidator = v.union(
  v.literal("composer"),
  v.literal("term_card"),
  v.literal("term_detail"),
  v.literal("reading_header"),
  v.literal("reading_complete"),
  v.literal("reading_selection"),
);

export const conversationFocusOpeningStatusValidator = v.union(
  v.literal("not_requested"),
  v.literal("pending"),
  v.literal("complete"),
  v.literal("failed"),
);

export const conversationFocusStatusValidator = v.union(
  v.literal("active"),
  v.literal("removed"),
);

export const conversationFocusRequestValidator = v.union(
  v.object({
    kind: v.literal("terms"),
    source: conversationFocusSourceValidator,
    termIds: v.array(v.id("terms")),
  }),
  v.object({
    kind: v.literal("reading"),
    source: conversationFocusSourceValidator,
    readingId: v.id("digestItems"),
    selectedText: v.optional(v.string()),
    contextSentence: v.optional(v.string()),
  }),
);

export const conversationFocusValidator = v.union(
  v.object({
    kind: v.literal("terms"),
    status: conversationFocusStatusValidator,
    source: conversationFocusSourceValidator,
    language: languageValidator,
    termIds: v.array(v.id("terms")),
    termLabels: v.array(v.string()),
    attachedAt: v.number(),
    removedAt: v.optional(v.number()),
    openingClaimedAt: v.optional(v.number()),
    openingStatus: conversationFocusOpeningStatusValidator,
  }),
  v.object({
    kind: v.literal("reading"),
    status: conversationFocusStatusValidator,
    source: conversationFocusSourceValidator,
    language: languageValidator,
    readingId: v.id("digestItems"),
    title: v.string(),
    origin: readingOriginValidator,
    selectedText: v.optional(v.string()),
    contextSentence: v.optional(v.string()),
    attachedAt: v.number(),
    removedAt: v.optional(v.number()),
    openingClaimedAt: v.optional(v.number()),
    openingStatus: conversationFocusOpeningStatusValidator,
  }),
);

export const coachSessionModeValidator = v.union(
  v.literal("general"),
  v.literal("reading_lab"),
  v.literal("roleplay"),
  v.literal("guided_learning"),
  v.literal("scene_description"),
  v.literal("speaking"),
);

export const speakingVoiceValidator = v.union(
  v.literal("meridian"),
  v.literal("gleam"),
);

export const speakingSessionLifecycleValidator = v.union(
  v.literal("reserved"),
  v.literal("creating"),
  v.literal("active"),
  v.literal("closing"),
  v.literal("closed"),
  v.literal("failed"),
  v.literal("reconciling"),
  v.literal("quarantined"),
);

export const speakingFinalizationStatusValidator = v.union(
  v.literal("pending"),
  v.literal("confirmed"),
  v.literal("incomplete"),
);

export const speakingReviewStatusValidator = v.union(
  v.literal("not_requested"),
  v.literal("pending"),
  v.literal("complete"),
  v.literal("failed"),
);

export const speakingEvidenceStatusValidator = v.union(
  v.literal("pending"),
  v.literal("awarded"),
  v.literal("not_earned"),
);

export const speakingTranscriptSpeakerValidator = v.union(
  v.literal("learner"),
  v.literal("l2"),
);

export const speakingHelpIntentValidator = v.union(
  v.literal("slower"),
  v.literal("repeat"),
  v.literal("help_me_start"),
  v.literal("continue"),
);

export const coachSessionOriginValidator = v.union(
  v.literal("chat"),
  v.literal("surface"),
);

export const coachQuickActionValidator = v.union(
  v.literal("main_idea"),
  v.literal("reading_reflect"),
  v.literal("vocabulary"),
  v.literal("grammar"),
  v.literal("discuss"),
  v.literal("simplify"),
  v.literal("explain_more"),
  v.literal("help_reply"),
  v.literal("term_nuance"),
  v.literal("term_memory"),
  v.literal("term_use"),
  v.literal("terms_connect"),
  v.literal("terms_compare"),
  v.literal("terms_use"),
  v.literal("practice_hint"),
  v.literal("practice_explain"),
  v.literal("practice_miss"),
  v.literal("home_next"),
  v.literal("home_minimum"),
  v.literal("reading_recommend"),
  v.literal("reading_shortest"),
  v.literal("terms_prioritize"),
  v.literal("practice_mode"),
  v.literal("reading_selection_explain"),
  v.literal("scene_observe"),
  v.literal("scene_spatial"),
  v.literal("scene_infer"),
  v.literal("scene_vocabulary"),
  v.literal("scene_check"),
);

const coachReadingListFilterValidator = v.union(
  v.literal("all"),
  v.literal("unread"),
  v.literal("imports"),
  v.literal("bookmarked"),
  v.literal("archived"),
);

export const coachSurfaceRefValidator = v.union(
  v.object({
    kind: v.literal("life"),
    packId: v.string(),
    placeId: v.optional(v.string()),
    characterId: v.optional(v.string()),
    missionId: v.optional(v.string()),
    timeSlot: v.optional(v.string()),
    clockLabel: v.optional(v.string()),
    recentLine: v.optional(v.string()),
  }),
  v.object({
    kind: v.literal("home"),
  }),
  v.object({
    kind: v.literal("reading_list"),
    filter: coachReadingListFilterValidator,
    readingIds: v.array(v.id("digestItems")),
  }),
  v.object({
    kind: v.literal("reading"),
    readingId: v.id("digestItems"),
    selectedText: v.optional(v.string()),
    contextSentence: v.optional(v.string()),
  }),
  v.object({
    kind: v.literal("reading_lab_list"),
    readingLabSessionIds: v.array(v.id("readingLabPieces")),
  }),
  v.object({
    kind: v.literal("reading_lab"),
    readingLabSessionId: v.id("readingLabPieces"),
    selectedText: v.optional(v.string()),
    contextSentence: v.optional(v.string()),
  }),
  v.object({
    kind: v.literal("practice"),
    phase: v.union(v.literal("setup"), v.literal("intro"), v.literal("active"), v.literal("summary")),
    practiceSessionId: v.optional(v.id("practiceSessions")),
    taskId: v.optional(v.string()),
    termId: v.optional(v.id("terms")),
    taskType: v.optional(v.union(
      v.literal("context-inference"),
      v.literal("meaning-recall"),
      v.literal("sentence-scramble"),
      v.literal("audio-recall"),
    )),
    attempt: v.optional(v.string()),
    revealed: v.optional(v.boolean()),
    outcome: v.optional(v.union(v.literal("correct"), v.literal("incorrect"))),
  }),
  v.object({
    kind: v.literal("term_library"),
    filter: v.union(v.literal("all"), v.literal("favorites")),
    termIds: v.array(v.id("terms")),
  }),
  v.object({
    kind: v.literal("term"),
    termId: v.id("terms"),
  }),
);

export const guidedLearningDifficultyValidator = v.union(
  v.literal("simple"),
  v.literal("adaptive"),
  v.literal("challenge"),
);

export const learningTargetStrategyValidator = v.union(
  v.literal("systems"),
  v.literal("communication"),
);

export const learningContextFamilyValidator = v.union(
  v.literal("transaction"),
  v.literal("schedule"),
  v.literal("personal"),
  v.literal("work"),
  v.literal("travel"),
  v.literal("social"),
  v.literal("service"),
  v.literal("narrative"),
  v.literal("instruction"),
  v.literal("comparison"),
  v.literal("other"),
);

export const learningTargetValidator = v.object({
  id: v.string(),
  categoryId: v.string(),
  label: v.string(),
  outcome: v.string(),
  strategy: learningTargetStrategyValidator,
});

export const guidedLearningRequirementValidator = v.object({
  id: v.string(),
  outcome: v.string(),
  focus: v.array(v.string()),
  examples: v.array(v.object({
    target: v.string(),
    english: v.string(),
  })),
  commonErrors: v.array(v.string()),
  acceptableEvidence: v.string(),
  evidenceMode: v.union(
    v.literal("text"),
    v.literal("listening"),
    v.literal("speech"),
  ),
});

export const guidedLearningPracticeSlotValidator = v.object({
  id: v.string(),
  index: v.number(),
  requirementIds: v.array(v.string()),
  transferBrief: v.string(),
});

export const guidedLearningTopicValidator = v.object({
  id: v.string(),
  version: v.string(),
  kind: v.union(v.literal("chapter"), v.literal("communication_target")),
  languageCode: v.union(
    v.literal("it"),
    v.literal("es"),
    v.literal("fr"),
    v.literal("de"),
  ),
  languageName: v.string(),
  levelId: v.number(),
  levelLabel: v.string(),
  cefr: v.string(),
  title: v.string(),
  outcome: v.string(),
  familyId: v.union(v.string(), v.null()),
  prerequisites: v.array(v.string()),
  requirements: v.array(guidedLearningRequirementValidator),
  exclude: v.array(v.string()),
  practices: v.array(guidedLearningPracticeSlotValidator),
});

export const guidedLearningSelectionInputValidator = v.object({
  mode: v.union(v.literal("lesson"), v.literal("practice")),
  topicId: v.string(),
  practiceSlotId: v.union(v.string(), v.null()),
  familyId: v.optional(v.string()),
  targetId: v.optional(v.string()),
});

export const guidedLearningTaskValidator = v.object({
  id: v.string(),
  instruction: v.string(),
  requirementIds: v.array(v.string()),
  contextKey: v.string(),
  contextFamily: learningContextFamilyValidator,
  answerRevealing: v.boolean(),
});

export const guidedLearningAssistanceValidator = v.object({
  kind: v.union(
    v.literal("hint"),
    v.literal("template"),
    v.literal("generated_answer"),
    v.literal("translation"),
    v.literal("correction"),
  ),
  depth: v.union(v.literal("partial"), v.literal("full")),
  source: v.union(v.literal("production_dock"), v.literal("teacher")),
});

export const guidedLearningAudioEvidenceValidator = v.object({
  kind: v.union(v.literal("listening_stimulus"), v.literal("learner_speech")),
  audioId: v.string(),
  script: v.union(v.string(), v.null()),
});

export const guidedLearningRequestValidator = v.object({
  target: learningTargetValidator,
  difficulty: guidedLearningDifficultyValidator,
  language: v.string(),
  mode: v.optional(v.union(v.literal("lesson"), v.literal("practice"))),
  topic: v.optional(guidedLearningTopicValidator),
  practiceSlotId: v.optional(v.union(v.string(), v.null())),
  attemptNumber: v.optional(v.number()),
});

export const guidedLearningStatusValidator = v.union(
  v.literal("starting"),
  v.literal("active"),
  v.literal("paused"),
  v.literal("reviewing"),
  v.literal("completed"),
  v.literal("ended_incomplete"),
  v.literal("failed"),
);

export const guidedLearningPhaseValidator = v.union(
  v.literal("check"),
  v.literal("show"),
  v.literal("try"),
  v.literal("use"),
  v.literal("takeaway"),
);

export const guidedLearningSupportValidator = v.union(
  v.literal("high"),
  v.literal("medium"),
  v.literal("low"),
);

export const guidedLearningEvidenceValidator = v.union(
  v.literal("not_assessed"),
  v.literal("struggling"),
  v.literal("supported"),
  v.literal("independent"),
);

export const guidedLearningRequirementAssessmentValidator = v.object({
  requirementId: v.string(),
  result: guidedLearningEvidenceValidator,
  observation: v.string(),
});

export const guidedLearningMessageRoleValidator = v.union(
  v.literal("user"),
  v.literal("assistant"),
);

export const guidedLearningReviewStatusValidator = v.union(
  v.literal("generating"),
  v.literal("ready"),
  v.literal("failed"),
);

export const guidedLearningReviewCoverageValidator = v.object({
  requirementId: v.string(),
  taught: v.boolean(),
  attempted: v.boolean(),
  understoodWithSupport: v.boolean(),
  independentSuccess: v.boolean(),
  unresolvedError: v.union(v.string(), v.null()),
  modelMessageIds: v.array(v.string()),
  evidence: v.array(v.object({
    learnerMessageId: v.string(),
    taskMessageId: v.string(),
    excerpt: v.string(),
    result: v.union(
      v.literal("struggling"),
      v.literal("supported"),
      v.literal("independent"),
    ),
    modalityObserved: v.union(
      v.literal("text"),
      v.literal("listening"),
      v.literal("speech"),
    ),
  })),
});

export const guidedLearningReviewCoreValidator = v.object({
  score: v.union(v.number(), v.null()),
  verdict: v.string(),
  verdictEnglish: v.optional(v.string()),
  nextStep: v.string(),
  nextStepEnglish: v.optional(v.string()),
  passed: v.optional(v.boolean()),
  kind: v.optional(v.union(v.literal("lesson"), v.literal("practice"))),
  assessable: v.optional(v.boolean()),
  coverage: v.optional(v.array(guidedLearningReviewCoverageValidator)),
  missingRequirementIds: v.optional(v.array(v.string())),
  repairRequirementIds: v.optional(v.array(v.string())),
  transferEvidence: v.optional(v.array(v.object({
    learnerMessageId: v.string(),
    taskMessageId: v.string(),
  }))),
});

export const guidedLearningReviewValidator = guidedLearningReviewCoreValidator;

export const guidedLearningMemoryUpdateValidator = v.object({
  coverageGain: v.number(),
  confidenceAdjustment: v.number(),
  evidence: v.array(v.string()),
});

export const guidedLearningMemoryEvidenceValidator = v.object({
  text: v.string(),
  sourceSessionId: v.id("guidedLearningSessions"),
  createdAt: v.number(),
});

export const guidedLearningMemoryValidator = v.object({
  _id: v.id("guidedLearningMemories"),
  _creationTime: v.number(),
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
});

/** "How L2 helps" for one practice, the same shape in every mode (see shared/coaching/practice.ts). */
export const practicePreferencesValidator = v.object({
  hint: v.union(v.literal("clue"), v.literal("start"), v.literal("example")),
  feedback: v.union(v.literal("ask"), v.literal("each"), v.literal("review")),
  alwaysTranslate: v.boolean(),
});

export const guidedLearningSessionValidator = v.object({
  _id: v.id("guidedLearningSessions"),
  _creationTime: v.number(),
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
  independentContextFamilies: v.optional(v.array(learningContextFamilyValidator)),
  independentContextKeys: v.optional(v.array(v.string())),
  nextGoal: v.string(),
  practicePreferences: v.optional(practicePreferencesValidator),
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
  )),
});

export const translatedLinesValidator = v.array(v.object({ text: v.string(), translation: v.string() }));

export const guidedLearningMessageValidator = v.object({
  _id: v.id("guidedLearningMessages"),
  _creationTime: v.number(),
  guidedLearningSessionId: v.id("guidedLearningSessions"),
  role: guidedLearningMessageRoleValidator,
  content: v.string(),
  lines: v.optional(translatedLinesValidator),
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
});

export const guidedLearningLessonNotesValidator = v.object({
  _id: v.id("guidedLearningLessonNotes"),
  _creationTime: v.number(),
  learningProfileId: v.id("learningProfiles"),
  guidedLearningSessionId: v.id("guidedLearningSessions"),
  topicId: v.string(),
  topicVersion: v.string(),
  status: v.union(v.literal("generating"), v.literal("ready"), v.literal("failed")),
  lessonStatus: v.optional(v.union(v.literal("completed"), v.literal("ended_incomplete"))),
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
    examples: v.array(v.object({ target: v.string(), english: v.string(), adapted: v.boolean() })),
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
});

export const guidedLearningCompletedTurnValidator = v.object({
  session: v.union(guidedLearningSessionValidator, v.null()),
  userMessage: v.union(guidedLearningMessageValidator, v.null()),
  assistantMessage: v.union(guidedLearningMessageValidator, v.null()),
});

export const roleplayReviewStatusValidator = v.union(
  v.literal("pending"),
  v.literal("generating"),
  v.literal("ready"),
  v.literal("failed"),
);

export const roleplayPressureValidator = v.union(
  v.literal("gentle"),
  v.literal("realistic"),
  v.literal("chaotic"),
);

export const roleplayDifficultyValidator = v.union(
  v.literal("simple"),
  v.literal("adaptive"),
  v.literal("challenge"),
);

export const roleplayCastModeValidator = v.union(
  v.literal("one"),
  v.literal("multi"),
  v.literal("moving"),
);

export const roleplayStatusValidator = v.union(
  v.literal("draft"),
  v.literal("ready"),
  v.literal("active"),
  v.literal("completed"),
  v.literal("failed"),
);

export const roleplayMessageRoleValidator = v.union(
  v.literal("user"),
  v.literal("npc"),
  v.literal("scene"),
);

export const roleplayCoachMessageRoleValidator = v.union(
  v.literal("user"),
  v.literal("coach"),
);

export const roleplayCoachToolTypeValidator = v.union(
  v.literal("meaning"),
  v.literal("build_reply"),
  v.literal("situation"),
  v.literal("draft"),
  v.literal("review_summary"),
  v.literal("retry_plan"),
);

export const roleplayCharacterValidator = v.object({
  id: v.string(),
  name: v.string(),
  role: v.string(),
  personality: v.string(),
  privateContext: v.optional(v.string()),
  motivation: v.optional(v.string()),
  relationshipToParticipant: v.optional(v.string()),
  conversationalHabits: v.optional(v.string()),
  bigFive: v.optional(v.object({
    openness: v.number(),
    conscientiousness: v.number(),
    extraversion: v.number(),
    agreeableness: v.number(),
    neuroticism: v.number(),
  })),
  speakingStyle: v.string(),
});

export const roleplaySceneValidator = v.object({
  index: v.number(),
  title: v.string(),
  objective: v.string(),
  setup: v.string(),
  setupTranslation: v.optional(v.string()),
  successCriteria: v.array(v.string()),
});

export const roleplayScenarioValidator = v.object({
  title: v.string(),
  setting: v.string(),
  participantRole: v.optional(v.string()),
  learnerRole: v.optional(v.string()),
  worldContext: v.optional(v.string()),
  participantContext: v.optional(v.string()),
  relationshipContext: v.optional(v.string()),
  stakes: v.optional(v.string()),
  objective: v.string(),
  pressure: roleplayPressureValidator,
  castMode: roleplayCastModeValidator,
  characters: v.array(roleplayCharacterValidator),
  scenes: v.array(roleplaySceneValidator),
  keyPhrases: v.array(v.string()),
  opener: v.object({
    speakerName: v.string(),
    content: v.string(),
    translation: v.optional(v.string()),
  }),
  maxTurns: v.number(),
  turnTimeLimitSeconds: v.number(),
});

export const roleplayChannelValidator = v.union(
  v.literal("in_person"),
  v.literal("text_messages"),
  v.literal("call"),
);

export const roleplayMessageInputValidator = v.union(
  v.literal("typed"),
  v.literal("transcribed"),
);

export const roleplayMessageSupportFlagsValidator = v.object({
  transcriptVisible: v.optional(v.boolean()),
  replayed: v.optional(v.boolean()),
  usedSuggestion: v.optional(v.boolean()),
  usedTranslation: v.optional(v.boolean()),
  editedTranscript: v.optional(v.boolean()),
});

export const roleplayMessageAnnotationValidator = v.object({
  criterionKey: v.string(),
  judgment: v.union(v.literal("worked"), v.literal("try_again"), v.literal("uncertain")),
  explanation: v.string(),
  repairExample: v.optional(v.string()),
  excerpt: v.optional(v.string()),
  reviewerVersion: v.number(),
});

export const roleplayRequestValidator = v.object({
  situation: v.string(),
  learningFocus: v.optional(learningTargetValidator),
  pressure: roleplayPressureValidator,
  difficulty: v.optional(roleplayDifficultyValidator),
  castMode: roleplayCastModeValidator,
  language: v.string(),
  channel: v.optional(roleplayChannelValidator),
  exerciseRef: v.optional(roleplayExerciseRefValidator),
});

export const roleplayReviewCriterionValidator = v.object({
  id: v.union(
    v.literal("comprehension"),
    v.literal("response"),
    v.literal("expression"),
  ),
  label: v.string(),
  score: v.number(),
  rationale: v.string(),
  rationaleTranslation: v.optional(v.string()),
  evidence: v.string(),
});

export const roleplayReviewTermCandidateValidator = v.object({
  term: v.string(),
  meaning: v.string(),
  contextPhrase: v.optional(v.string()),
});

export const roleplayReviewNextActionValidator = v.object({
  title: v.string(),
  detail: v.optional(v.string()),
  count: v.number(),
});

export const roleplayPaceBandValidator = v.union(
  v.literal("fluid"),
  v.literal("on_pace"),
  v.literal("deliberate"),
  v.literal("stalled"),
);

export const roleplayResponseTimingValidator = v.object({
  wallMs: v.number(),
  activeMs: v.number(),
  targetMs: v.number(),
  systemWaitMs: v.number(),
  usedCoach: v.boolean(),
  usedTranslation: v.boolean(),
  algorithmVersion: v.literal("pace_v1"),
});

export const roleplayReviewPaceValidator = v.object({
  eligibleTurns: v.number(),
  onPaceTurns: v.number(),
  medianActiveMs: v.number(),
  medianTargetMs: v.number(),
  medianRatio: v.number(),
  turns: v.array(v.object({
    turnIndex: v.number(),
    activeMs: v.number(),
    targetMs: v.number(),
    ratio: v.number(),
    band: roleplayPaceBandValidator,
    assisted: v.boolean(),
  })),
});

/** One language point and how far the learner got with it on their own (see shared/coaching/practice.ts). */
export const practicePointValidator = v.object({
  label: v.string(),
  status: v.union(v.literal("open"), v.literal("helped"), v.literal("independent")),
  example: v.optional(v.string()),
});

export const roleplayReviewValidator = v.object({
  summary: v.string(),
  survived: v.boolean(),
  score: v.number(),
  criteria: v.array(roleplayReviewCriterionValidator),
  strengths: v.array(v.string()),
  weakPoints: v.array(v.string()),
  suggestedDrills: v.array(v.string()),
  understood: v.optional(v.array(v.string())),
  missed: v.optional(v.array(v.string())),
  bestProducedPhrase: v.optional(v.string()),
  repairMoment: v.optional(v.string()),
  priority: v.optional(v.string()),
  retryDrill: v.optional(v.string()),
  coachUsage: v.optional(v.string()),
  pace: v.optional(roleplayReviewPaceValidator),
  termCandidates: v.optional(v.array(roleplayReviewTermCandidateValidator)),
  nextActions: v.optional(v.array(roleplayReviewNextActionValidator)),
  practised: v.optional(v.array(practicePointValidator)),
});

export const readingLabFormatValidator = v.union(
  v.literal("essay"),
  v.literal("article"),
  v.literal("dialogue"),
  v.literal("letter"),
);

export const readingLabLengthValidator = v.union(
  v.literal("short"),
  v.literal("medium"),
  v.literal("long"),
);

export const readingLabDifficultyValidator = v.union(
  v.literal("simple"),
  v.literal("adaptive"),
  v.literal("challenge"),
);

export const readingLabTopicSourceValidator = v.union(
  v.literal("interest"),
  v.literal("adjacent"),
  v.literal("custom"),
  v.literal("surprise"),
  v.literal("news"),
);

export const readingLabNewsSourceValidator = v.object({
  title: v.string(),
  publisher: v.string(),
  url: v.string(),
  publishedAt: v.optional(v.string()),
  eventDate: v.optional(v.string()),
  checkedAt: v.number(),
});

export const readingLabStatusValidator = v.union(
  v.literal("queued"),
  v.literal("planning"),
  v.literal("drafting"),
  v.literal("reviewing"),
  v.literal("structuring"),
  v.literal("ready"),
  v.literal("failed"),
);

export const readingLabRequestValidator = v.object({
  format: readingLabFormatValidator,
  topic: v.string(),
  topicSource: readingLabTopicSourceValidator,
  domainId: v.optional(v.string()),
  length: readingLabLengthValidator,
  difficulty: readingLabDifficultyValidator,
  language: v.string(),
  vocabularySeeds: v.optional(v.array(v.string())),
  newsRegion: v.optional(v.string()),
  newsDate: v.optional(v.string()),
});

export const readingLabScenarioValidator = v.object({
  topic: v.string(),
  domainId: v.string(),
  isExploration: v.boolean(),
  angle: v.string(),
  take: v.string(),
  tone: v.string(),
  targetWordCount: v.number(),
  targetLevel: v.number(),
  entropyNonce: v.string(),
});

export const sceneDescriptionDifficultyValidator = v.union(
  v.literal("simple"),
  v.literal("adaptive"),
  v.literal("challenge"),
);

export const sceneDescriptionComplexityValidator = v.union(
  v.literal("focused"),
  v.literal("layered"),
  v.literal("bustling"),
);

export const sceneDescriptionStyleValidator = v.union(
  v.literal("documentary"),
  v.literal("cinematic"),
  v.literal("gouache"),
  v.literal("cut_paper"),
  v.literal("clay"),
);

export const sceneDescriptionStatusValidator = v.union(
  v.literal("queued"),
  v.literal("planning"),
  v.literal("generating"),
  v.literal("ready"),
  v.literal("completed"),
  v.literal("failed"),
);

export const sceneDescriptionClosingStateValidator = v.union(
  v.literal("active"),
  v.literal("winding_down"),
);

export const sceneDescriptionCompletionReasonValidator = v.union(
  v.literal("learner"),
  v.literal("coach"),
  v.literal("maximum_turns"),
);

export const sceneDescriptionReviewStatusValidator = v.union(
  v.literal("generating"),
  v.literal("ready"),
  v.literal("failed"),
);

export const sceneDescriptionReviewCriterionValidator = v.object({
  id: v.union(
    v.literal("observation"),
    v.literal("connection"),
    v.literal("expression"),
  ),
  label: v.string(),
  score: v.number(),
  rationale: v.string(),
  rationaleTranslation: v.string(),
  evidence: v.string(),
});

export const sceneDescriptionReviewTermCandidateValidator = v.object({
  term: v.string(),
  meaning: v.string(),
  contextPhrase: v.optional(v.string()),
});

const scenePointStatusValidator = v.union(v.literal("open"), v.literal("helped"), v.literal("independent"));

export const sceneSupportValidator = v.union(
  v.literal("words"),
  v.literal("structure"),
  v.literal("sentence"),
  v.literal("correction"),
  v.literal("self_corrected"),
);

export const sceneLearnerMoveValidator = v.union(
  v.literal("attempt"),
  v.literal("question"),
  v.literal("request"),
  v.literal("chat"),
);

export const scenePointObservationValidator = v.object({
  label: v.string(),
  result: v.union(
    v.literal("missed"),
    v.literal("asked"),
    v.literal("explained"),
    v.literal("used_with_help"),
    v.literal("used_alone"),
  ),
  example: v.optional(v.string()),
});

export const sceneTeachingValidator = v.object({
  points: v.array(v.object({
    label: v.string(),
    status: scenePointStatusValidator,
    misses: v.number(),
    uses: v.number(),
    lastTurn: v.number(),
    example: v.optional(v.string()),
  })),
  justTaught: v.optional(v.string()),
});

const sceneExampleValidator = v.object({ text: v.string(), translation: v.string() });
const sceneFrameValidator = v.object({
  text: v.string(),
  prompt: v.string(),
  instruction: v.string(),
  hints: v.array(v.string()),
});

export const sceneWordValidator = v.object({
  text: v.string(),
  meaning: v.string(),
  kind: v.union(v.literal("thing"), v.literal("action"), v.literal("detail"), v.literal("connector")),
});

export const scenePhotoDetailsValidator = v.array(v.object({
  x: v.number(),
  y: v.number(),
  text: v.string(),
  meaning: v.string(),
  phrase: v.string(),
  translation: v.string(),
}));

export const sceneLessonValidator = v.object({
  structures: v.array(v.object({
    name: v.string(),
    pattern: v.string(),
    explanation: v.string(),
    forms: v.array(v.string()),
    examples: v.array(sceneExampleValidator),
    frame: sceneFrameValidator,
  })),
  words: v.array(sceneWordValidator),
});

export const sceneExplanationValidator = v.object({
  title: v.string(),
  explanation: v.string(),
  examples: v.array(sceneExampleValidator),
  contrast: v.optional(v.object({ instead: v.string(), use: v.string() })),
  frame: v.optional(sceneFrameValidator),
});

export const sceneSayHelpValidator = v.object({
  idea: v.string(),
  word: sceneExampleValidator,
  chunk: sceneExampleValidator,
  frame: sceneFrameValidator,
  sentence: sceneExampleValidator,
});

export const sceneDescriptionReviewValidator = v.object({
  summary: v.string(),
  summaryTranslation: v.string(),
  score: v.number(),
  criteria: v.array(sceneDescriptionReviewCriterionValidator),
  nextStep: v.string(),
  nextStepTranslation: v.string(),
  termCandidates: v.array(sceneDescriptionReviewTermCandidateValidator),
  practised: v.optional(v.array(v.object({
    label: v.string(),
    status: scenePointStatusValidator,
    example: v.optional(v.string()),
  }))),
  retryPrompt: v.optional(v.string()),
});

export const sceneDescriptionLengthValidator = v.union(
  v.literal("quick"),
  v.literal("standard"),
  v.literal("extended"),
);

export const scenePlannerProfileValidator = coachProfileValidator.pick(
  "_id", "proficiencyLevel", "desiredLanguageSelf", "interestAreas", "interests", "accessPlanKey",
);

export const sceneDescriptionRequestValidator = v.object({
  title: v.optional(v.string()),
  topic: v.optional(v.string()),
  difficulty: sceneDescriptionDifficultyValidator,
  complexity: sceneDescriptionComplexityValidator,
  language: v.string(),
  length: v.optional(sceneDescriptionLengthValidator),
  focus: v.optional(v.string()),
});

export const sceneDescriptionPlanValidator = v.object({
  title: v.string(),
  sceneSummary: v.string(),
  imagePrompt: v.string(),
  altText: v.string(),
  visibleElements: v.array(v.string()),
  languageOpportunities: v.array(v.string()),
  openingQuestion: v.string(),
});

export const checkInReasonValidator = v.union(v.literal("deadline_near"), v.literal("missed_day"), v.literal("away"), v.literal("zone"));

export const checkInFactsValidator = v.union(
  v.object({
    kind: v.literal("check_in"),
    reason: v.union(v.literal("deadline_near"), v.literal("missed_day")),
    challengeTitle: v.string(),
    day: v.number(),
    days: v.number(),
    daysLeft: v.number(),
    dailyMinutes: v.number(),
    finalTestMet: v.boolean(),
    doneYesterday: v.boolean(),
    ignoredInARow: v.number(),
  }),
  v.object({
    kind: v.literal("check_in"),
    reason: v.literal("away"),
    daysAway: v.number(),
    ignoredInARow: v.number(),
  }),
  v.object({
    kind: v.literal("check_in"),
    reason: v.literal("zone"),
    line: v.string(),
  }),
);

export const l2RunTriggerValidator = v.union(
  v.object({ kind: v.literal("learner_message"), generalConversationId: v.id("chatSessions"), clientTurnId: v.string() }),
  v.object({ kind: v.literal("check_in"), localDate: v.string(), reason: checkInReasonValidator }),
);

export const l2RunActivityValidator = v.union(
  v.literal("replying"),
  v.literal("preparing_phrases"),
  v.literal("drafting_challenge"),
  v.literal("changing_plan"),
  v.literal("checking_in"),
);

export const l2RunFactsValidator = v.union(
  v.object({
    capability: v.string(),
    historyCount: v.number(),
    recallExcerpts: v.number(),
    focusKind: v.string(),
    portrait: v.boolean(),
    dailyMood: v.optional(v.string()),
  }),
  checkInFactsValidator,
);

export const l2RunDecisionValidator = v.object({
  move: v.string(),
  card: v.optional(v.string()),
  planChange: v.optional(v.boolean()),
  reaction: v.optional(v.string()),
  bubbles: v.number(),
  coachSessionId: v.optional(v.id("coachSessions")),
  text: v.optional(v.string()),
});

export const l2ReactionValidator = v.union(...L2_REACTIONS.map((reaction) => v.literal(reaction)));
