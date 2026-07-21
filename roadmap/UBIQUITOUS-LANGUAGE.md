# L2 Ubiquitous Language (DDD Glossary)

> **Purpose**: A shared vocabulary connecting Product, Design, Business, and Engineering. When we say a term, we all mean the same thing.

---

## 1. User & Identity

| Term | Definition | Code Reference |
| :--- | :--- | :--- |
| **User** | An authenticated person represented by Clerk and mapped to a Convex user document. | `AppUser` |
| **UserProfile** | Persistent user settings stored in Convex. Contains identity and learning preferences. | [user.ts](file:///Users/farzin/MyProjects/L2/src/types/user.ts) |
| **Target Language** | The language the user is learning. ISO code (`it`, `de`, `es`). | `UserProfile.targetLanguage` |
| **Onboarding** | First-time setup flow capturing user preferences. Status is `pending` or `completed`. | `UserProfile.onboardingStatus` |
| **Intro Walkthrough** | Post-onboarding interactive tutorial. Status is `completed`, `skipped`, or `null`. | `UserProfile.introWalkthroughStatus` |

---

## 2. Proficiency & Personalization

| Term | Definition | Business Context |
| :--- | :--- | :--- |
| **Proficiency Level** (1-6) | A self-reported skill level controlling content complexity. | Determines word counts, grammar, and "grime" rules. |
| **Persona** (1-5) | The "voice" AI uses to speak to the user. Defines style, vocabulary, and cultural register. | • 1: The Insider • 2: The Journalist • 3: The Thinker • 4: The Catalyst • 5: The Tourguide |
| **Learning Goal** (1-5) | The learner's selected purpose for studying. Informs activity and content prescriptions. | • 1: Social Ninja • 2: The Professional • 3: The Explorer • 4: The Intellectual • 5: The Resident |
| **Mastery Engine** | The bounded domain that plans Missions and calculates Battery, consistency, and level readiness from verified evidence. | Does not deliver activities or promote proficiency. |
| **Mission** | A verified activity prescribed in today's Daily Plan. | Opens the owning feature with a stored prescription. |
| **Daily Plan** | The persisted set of Missions for one learner, language, and local date. | Deterministic and policy-versioned. |
| **Domain** | A topic category (e.g., `food_dining`, `tech_software`). User selects 1+ during onboarding. | Used by the story pipeline to shape idea generation and exploration. |
| **Digest Interest** | A specific catalogue topic the learner wants in sourced daily reading, such as Formula One, physics, or geopolitics. | Used only by Daily Digest targeting; distinct from situational Domains. |
| **Exploration Topic** | An "adjacent" topic the system may pick to introduce variety. | Current story pipeline controls the exact exploration mix. |

---

## 3. Vocabulary & Terms

| Term | Definition | Code Reference |
| :--- | :--- | :--- |
| **Term** | A single word or phrase being learned. Core entity of the app. | [index.ts](file:///Users/farzin/MyProjects/L2/src/types/index.ts) |
| **TermMeaning** | One translation of a Term, including grammatical context and an example sentence. A Term has 1+ meanings. | `Term.meanings[]` |
| **SRS Level** (0-4) | Spaced Repetition System "mastery" level. 0 = new, 4 = mastered. | `Term.status` |
| **SRS Interval** | Days until a term is due for review. `[0, 1, 3, 7, 30]` for levels 0-4. | `convex/domains/practice/` |
| **Overdue Term** | A term past its SRS interval, prioritized in practice sessions. | `convex/domains/practice/` |
| **Fresh Add** | A Level 0 term added within the last 48 hours. Prioritized in practice. | `convex/domains/practice/` |
| **Stale New** | A Level 0 term older than 48 hours. Lower priority than Fresh Adds. | `convex/domains/practice/` |
| **Bridge Term** | A term from the user's library that appears in the context phrase of another selected term. Builds associative memory. | 20% of session allocation. |

---

## 4. Daily Digest (Content)

| Term | Definition | Code Reference |
| :--- | :--- | :--- |
| **Daily Delivery** | The workflow that allocates AI-generated readings each day. | Route: `/feed` |
| **Reading** | A persisted readable artifact stored in the legacy `digestItems` table. | `src/domains/reading/model.ts`, `convex/domains/reading/interface.ts` |
| **Medium** | Current story pipeline stores a `story_short`, `story_medium`, or `story_long` marker. Older artifact-style mediums are not active. | `story-pipeline.ts`, `content-generation.ts` |
| **Story Pipeline** | Active content-generation flow: idea → storyteller draft → tutor/polisher. | `content-generation.ts` |
| **Graded Realism** | Older content-director concept for artifact-like content. Treat as legacy/experimental unless reactivated. | `content-pipeline.ts`, `content-director.ts` |
| **Hook** | An English one-liner explaining the "social move" in the reading. | `Reading.hook` |
| **Reading Mode** | UI display mode: `sentence`, `paragraph`, or `article`. | `FEED_CONFIG.readingModes` |
| **Reading Status** | Lifecycle stage: `unread` → `in_progress` → `complete`. | `Reading.status` |
| **Stale Content** | An unread item older than 1 day. Triggers "Generate Fresh Content" prompt. | `FEED_CONFIG.staleContentDays` |
| **Unread Block** | The system blocks new generation when unread readings fill the configured backlog. | `convex/domains/reading/delivery-policy.ts` |

---

## 5. Content Generation Pipeline

| Term | Definition | Code Reference |
| :--- | :--- | :--- |
| **Topic Idea** | First-pass LLM output describing topic, domain, premise, conflict, and ending style. | `TopicIdea` in `content-generation.ts` |
| **Story Draft** | Second-pass story-only output before learner adaptation and translations. | `generateStoryDraft()` |
| **Tutor Polish** | Third-pass output that adapts the draft to proficiency, native flow, and translations. | `polishStory()` |
| **Story Length** | `short`, `medium`, or `long`; controls story size and vocabulary seed count. | `story-pipeline.ts` |
| **Vocabulary Seeder** | Currently disabled because Convex owns term reads and the active generation path runs through Next server actions. | [vocabulary-seeder.ts](file:///Users/farzin/MyProjects/L2/src/lib/vocabulary-seeder.ts) |

---

## 6. Practice System

| Term | Definition | Code Reference |
| :--- | :--- | :--- |
| **Practice Session** | A focused review of items from the user's library. Duration is Short (5 terms) or Long (10 terms). Convex selects eligible terms. | `convex/domains/practice/` |
| **Practice Mode** | The selection algorithm used to pick terms for a session. | `convex/domains/practice/`, `PracticeMode` type |
| **Smart Mode** | Primary SRS algorithm. Prioritizes overdue terms and recent adds. | `PRACTICE_MODES.SMART` |
| **Newest Mode** | Targets recently created terms to reinforce fresh memory. | `PRACTICE_MODES.NEWEST` |
| **Hardest Mode** | Focuses on terms with a high burden (high review count, low SRS level). | `PRACTICE_MODES.HARDEST` |
| **Random Mode** | A pure shuffle of the whole library for variety. | `PRACTICE_MODES.RANDOM` |
| **PracticeTask** | A single question within a session. Each term gets 2 tasks. Task rendering remains frontend-owned. | `PracticeTask` type |
| **Context Inference** | Practice task that masks an exact term occurrence inside its sentence context. Recall options may be requested. | `type: 'context-inference'` |
| **Meaning Recall** | Task type: retrieve a term from its meaning when no reliable contextual blank can be constructed. | `type: 'meaning-recall'` |
| **Sentence Scramble** | Task type: reorder words to form a correct sentence. | `type: 'sentence-scramble'` |
| **Session Cooldown** | 12-hour window where a just-practiced term won't reappear. | `convex/domains/practice/` |
| **Pool Weights** | (Smart Mode only) Target distribution of term types per session. | `convex/domains/practice/` |
| **Peek** | When a user reveals options early. Prevents term from leveling up that session. | `PracticeTermResult.needsReview` |
| **Promotion** | When a term advances to the next SRS level after a clean practice outcome. Vocabulary owns the final SRS update. | `convex/domains/vocabulary/review.ts` |

---

## 7. UI & Navigation

| Term | Definition | Code Reference |
| :--- | :--- | :--- |
| **Dock** | Bottom navigation bar with Library, Chat, Digest icons. Fixed position, `z-50`. | — |
| **Bottom Sheet** | Partial modal sliding up from screen bottom. Portal-rendered at `z-[210]`. | — |
| **Level Ring** | Circular progress indicator showing term's SRS level with color coding. | `level-progress-ring.tsx` |
| **Swipe Actions** | Left/right swipe gestures for quick term operations (favorite, delete). | Uses `framer-motion`. |

---

## 8. AI Chat Experience Vocabulary

| Term | Definition | Usage Rule |
| :--- | :--- | :--- |
| **Chat Surface** | The single persistent conversation interface in `/chat`. | Use for the overall product surface. Avoid calling this a mode. |
| **Chat Thread** | One ongoing Convex `chatSessions` record with messages in `chatMessages`. Holds context until the user resets or starts another thread. | Use for a specific conversation instance. |
| **Conversation Focus** | One bounded set of saved terms or one owned reading deliberately brought into a general Chat Thread. It changes what L2 attends to without grading, updating SRS, or forcing a lesson sequence. | It is a Prompt Overlay on general chat, not a Chat Flow or Practice Session. |
| **Chat Flow** | A structured path the user can enter inside the chat surface, such as Tutor, Roleplay, Digest Discussion, Practice Session, Quick Scenario, Flirt, or Guided Sentence Build. | Prefer this as the main product term. |
| **Flow Kickoff** | The action that starts a chat flow, such as tapping Smart Entry, a chip, or typing a request. | Use when describing how a flow begins. |
| **Flow Switch** | A user-initiated change from one active chat flow to another inside the same chat surface. | Use instead of "mode switch" in product docs. |
| **Flow State** | A temporary step within a flow, such as cold start, mid-flight, recap, or completion. | Use for local sub-states inside a flow. |
| **Prompt Overlay** | Additional system instructions layered on top of the base Tutor behavior to shape a specific flow. | Use for implementation/prompt design language. |
| **Smart Entry** | The zero-state launcher that offers suggested flow kickoffs before the user starts typing. | Use for the `/chat` empty-state launcher. |
| **Co-Pilot** | The always-available scaffolding layer that helps the user start or complete an utterance. | Use for the helper system, not for a separate flow. |
| **Inline Learning** | Corrections, hints, recaps, and term reuse happening inside the active chat thread rather than in a separate lesson screen. | Use to describe the core AI-learning philosophy. |

### Vocabulary Rules

- Use `flow` for user-facing AI paths inside chat.
- Use `state` for sub-steps within a flow.
- Use `screen` only for real surfaces like Chat, Digest, or Onboarding.
- Reserve `mode` for existing technical/code concepts that already use it, such as `Reading Mode` or `Practice Mode`.
- Use `prompt overlay` when discussing how engineering activates a flow under the hood.

---

## 9. System Concepts

| Term | Definition | Code Reference |
| :--- | :--- | :--- |
| **Feature Flag** | Boolean toggle controlling experimental features. | `FEATURES` in `features.ts` |
| **Plan** | The commercial product package assigned to a User, such as Base and future paid offerings. A Plan binds to typed domain Policies; feature code does not branch on Plan names. | `accessPlanDefinitions`, `userPlanAssignments` |
| **Role** | Authorization to administer L2. `admin` grants management permissions but does not itself unlock learner features. | `users.role` |
| **Access Grant** | An audited, optionally expiring internal exception that unlocks a scoped capability independently of Role or Plan. | `accessGrants` |
| **Policy** | A versioned, typed configuration for one product domain, such as Coach availability. | `coachPolicyDefinitions` |
| **Entitlement** | The materialized effective Policy and Access Grant state used by a feature's hot enforcement path. | `coachEntitlements` |
| **Wide Event** | High-dimensional product and operational event emitted to the configured observability sinks, including PostHog in production. | `createWideEvent()` |
| **TTS** | Text-to-Speech. Reads content aloud using OpenAI speech voices. | `tts-context.tsx`, `tts-actions.ts` |
| **Language Workspace** | Target-language partition for terms stored in Convex by `language`. | `LanguageContext` |

---

## Quick Persona Reference

| ID | Name | Voice Style |
| :--- | :--- | :--- |
| 1 | The Insider | Street-smart, slang, raw |
| 2 | The Journalist | Objective, structured, sophisticated |
| 3 | The Thinker | Philosophical, evocative, complex |
| 4 | The Catalyst | Punchy, motivational, high-energy |
| 5 | The Tourguide | Idiomatic, cultural, regional |

---

## Quick Proficiency Reference

| Level | Name | Grammar Complexity |
| :--- | :--- | :--- |
| 1 | Total Stranger | Present tense only |
| 2 | The Tourist | Simple questions |
| 3 | The Eavesdropper | Past tenses allowed |
| 4 | The Basic Speaker | Subordinate clauses |
| 5 | The Intermediate | Full subjunctive |
| 6 | The Almost-Native | Native-level slang |
