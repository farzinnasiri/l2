# Paired Domain Roots Rename Ledger

Status: accepted for the refactor on 2026-07-20.

Phase 2 source-language migration is complete. Persisted compatibility names
remain confined to the learning-profile projection and Convex public API seams
for the Phase 9 migration decision.

Phase 3 source-language migration is complete. Legacy `masteryPlans`,
`masteryMissions`, `learningActions`, `api.mastery`, query parameters, and
`mastery_*` observations remain explicit compatibility seams for Phase 9.

This ledger maps business language to source, persistence, product copy, and
observability. Canonical terms are defined in `UBIQUITOUS_LANGUAGE.md`.
Compatibility names are temporary unless explicitly marked as an adapter name.

| Canonical term | Current aliases | Code target | Persisted/observed compatibility | Class | Target phase |
| --- | --- | --- | --- | --- | --- |
| Learner | user, account | `Learner` domain projection | `users` remains the Clerk-linked storage adapter initially | source/public | 2, 9 |
| User Identity | Clerk user, auth user | `UserIdentity` only at auth seams | `tokenIdentifier` remains canonical auth lookup | source | 2 |
| Learning Profile | UserProfile, profile, workspace | `LearningProfile` | `learningProfiles` remains canonical | source/public | 2 |
| Active Learning Profile | active language, selected profile | `ActiveLearningProfile` | `users.activeLearningProfileId` remains canonical | source | 2 |
| Learning Language | language, targetLanguage | `learningLanguage` in domain interfaces | persisted `language` remains; adapters map it | source/public | 2 |
| Proficiency Level | proficiency, level | `ProficiencyLevel` | persisted `proficiency` remains | source | 2 |
| Coach Style | persona, personality | `CoachStyle` | read/write `persona` during compatibility; migrate only if cost is justified | source/persisted | 2, 9 |
| Learning Goal | mission, objective | `LearningGoal` | `learningGoals`; remove `MISSIONS` source alias | source | 2 |
| Interest Area | domain, learning domain | `InterestArea` | read/write `domains` until additive migration is complete | source/persisted/observed | 2, 9 |
| Interest | precise interest, content focus | `Interest` | `interests` remains canonical | source | 2 |
| Term | word, vocabulary item, card | `Term` | `terms` remains canonical | none | 3 |
| Meaning | definition, translation | `Meaning` | `meanings` remains canonical | source | 3 |
| Review Outcome | SRS result, rating | `ReviewOutcome` | existing term status fields remain until vocabulary policy owns them | source | 3 |
| Learning Plan | mastery plan, daily plan | `LearningPlan` | `masteryPlans` remains behind adapter until migration decision | source/persisted/observed | 3, 9 |
| Learning Activity | mastery mission, mission | `LearningActivity` | `masteryMissions` and `mastery_*` events need compatibility mapping | source/persisted/observed | 3, 9 |
| Learning Focus | learning action, recurring action, issue | `LearningFocus` | persisted `learningActions` and public `api.learningActions` remain compatibility seams | source/persisted/public | 3, 9 |
| Activity Family | mastery family | `ActivityFamily` | stored literal values remain | source | 3 |
| Activity Evidence | mastery evidence, result | `ActivityEvidence` | event compatibility maintained | source/observed | 3, 9 |
| Language Battery | mastery battery, charge | `LanguageBattery` | analytics property mapping retained | source/product | 3 |
| Level Readiness | mastery, level progress | `LevelReadiness` | no persisted rename unless model requires it | source/product | 3 |
| Reading | ContentItem, digest item, piece | `Reading` | `digestItems` is a storage-adapter name until data migration is justified | source/public/persisted | 4, 9 |
| Daily Delivery | daily digest, feed generation | `DailyDelivery` | `digestLogs` and `daily_digest_*` events remain compatibility names | source/observed | 4, 9 |
| Imported Reading | import, uploaded content | `ImportedReading` | existing origin/import fields remain | source | 4 |
| Reading Lab Session | Reading Lab piece, lab artifact | `ReadingLabSession` | `readingLabPieces` remains until coach-session model settles | source/public/persisted | 4, 6, 9 |
| Reading Progress | content status, read progress | `ReadingProgress` | current fields remain | source | 4 |
| Reading Selection | text selection, focus text | `ReadingSelection` | no durable storage rename required | source | 4 |

Phase 4 source renames are complete. `ContentItem`, digest-item, and Reading Lab
piece aliases were removed from domain code. `digestItems`, `digestLogs`,
`readingLabPieces`, `api.digest`, and existing digest observability keys remain
explicit compatibility seams for Phase 9 rather than a second domain model.

Phase 5 source renames are complete. Coach access now resolves a
`CoachEntitlement`; schedule operations produce `CoachAppointment` values and
`CapabilityDecision` results; and client/internal arguments use appointment
language. `coachAppointmentOccurrences`, persisted `occurrenceId` fields,
occurrence-named indexes, coach-brief compatibility fields, and existing
observability keys remain storage or analytics seams for Phase 9.

Phase 6 source and public-interface renames are complete for general
conversation. `CoachSession` is the top-level identity exposed to frontend
callers; its general mode owns one `GeneralConversation`, whose existing record
and messages remain stored in `chatSessions` and `chatMessages`. Registered
`chat`/`chatActions` functions, `legacyChatSessionId`, old local-storage keys,
and `chat.*` observability fields are compatibility adapters for specialized
workflow migration and Phase 9 removal. Product copy and coaching-domain code
use coach-session and conversation language.

Phase 7 source and public-interface renames are complete for specialized
coaching. `GuidedLearningSession`, `LearningTarget`, `RoleplaySession`,
`RoleplayScenario`, and `RoleplayReview` are canonical across frontend domain
interfaces and backend action inputs. Specialized workflows accept and return
`CoachSession` identities; persisted `chatSessionId` fields and indexes remain
contained compatibility storage for the Phase 9 backfill and narrowing step.

| Access Plan | subscription, tier | `AccessPlan` | current tables remain canonical | none | 5 |
| Coach Entitlement | access, plan result | `CoachEntitlement` | `coachEntitlements` remains canonical | source | 5 |
| Coach Policy | settings, access policy | `CoachPolicy` | current policy tables remain canonical | source | 5 |
| Coach Schedule | coach hours, availability | `CoachSchedule` | `coachSchedules` remains canonical | source/product | 5 |
| Coach Appointment | occurrence, slot | `CoachAppointment` | `coachAppointmentOccurrences` remains an adapter name | source/public | 5 |
| Availability Window | appointment window, availability | `AvailabilityWindow` | derived value; no migration | source | 5 |
| Capability Decision | access check, availability result | `CapabilityDecision` | current response fields preserved at public seam during migration | source/public | 5 |
| Access Claim | lease, lock | `AccessClaim` | `coachAccessClaims` remains canonical | source | 5 |
| Usage Budget | limit, quota, allowance | `UsageBudget` | existing daily usage fields remain | source | 5 |
| Coach Session | chat session, conversation session | `CoachSession` | widen/migrate/narrow from overlapping `chatSessions`/`coachSessions` | source/public/persisted/observed | 6, 9 |
| General Conversation | chat, tutor mode | `GeneralConversation` | legacy chat references mapped during session migration | source/product | 6 |
| Conversation Focus | context, attachment | `ConversationFocus` | current field remains canonical | source | 6 |
| Coach Turn | chat turn, exchange | `CoachTurn` | messages remain separately stored | source/observed | 6 |
| Guided Learning Session | lesson, guided flow | `GuidedLearningSession` | `guidedLearningSessions.chatSessionId` remains a Phase 9 storage seam | source/product/persisted | 7, 9 |
| Learning Target | lesson target, objective | `LearningTarget` | request shape is canonical | source | 7 |
| Roleplay Session | simulation, roleplay flow | `RoleplaySession` | `roleplaySessions.chatSessionId` remains a Phase 9 storage seam | source/product/persisted | 7, 9 |
| Roleplay Scenario | situation, prompt | `RoleplayScenario` | stored scenario is canonical | source | 7 |
| Roleplay Review | score, feedback | `RoleplayReview` | stored review is canonical | source | 7 |

## Resolved concept

`learningActions` stores recurring issues inferred from roleplay review and
used to choose future repair activities. The canonical concept is **Learning
Focus**. The persisted table and public Convex reference remain compatibility
names until Phase 9; domain code and product copy use the canonical term.

## Compatibility rule

An external or persisted legacy name may survive inside one adapter, but it must
not escape into domain interfaces. Source aliases must be deleted in their
target phase. Persisted and observed aliases are removed only after readers,
writers, backfills, generated references, and analytics consumers have moved.
