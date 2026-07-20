# Domain Ownership Map

Status: accepted for the refactor on 2026-07-20.

The mappings below are exhaustive by path family. A file matching more than one
row belongs to the most specific row. Route entrypoints stay in `src/app` but
their business logic moves to the listed domain.

Frontend domain directories use kebab-case. Convex domain directories and file
names use snake_case because Convex module paths reject hyphens.

## Paired business domains

| Target domain | Current frontend/shared sources | Current Convex sources |
| --- | --- | --- |
| `identity` | `auth-context`, `protected-route`, account portions of `settings-dialog`, `theme-*` ownership decisions | `users.ts`, `adminAccess.ts`, account-owned portions of `settings.ts`, auth helpers |
| `learning-profile` | `language-context`, `language-profile-switcher`, `onboarding-provider`, `onboarding/**`, `onboarding-flow`, `types/user`, onboarding/language/interest constants, profile portions of settings and introduction walkthrough | `learningProfiles.ts`, profile portions of `users.ts`, commitment narration modules and profile validators |
| `vocabulary` | `add-term-modal`, `term-card`, `term-list`, `meanings-editor`, `magic-wand-picker`, `quick-capture-launcher`, term pages/library route, term types/mappers | `terms.ts`, term validators, vocabulary-related AI operations |
| `practice` | `components/practice/**`, practice route, `practice-logic`, `practice-config` | `practice.ts`, `practiceActions.ts`, practice validators/session schema |
| `learning-plan` | `mastery-missions`, `language-battery`, level components, `learning-actions-panel`, mastery types, learning-target catalog where used for plan launches, home plan projection | `mastery.ts`, `dashboard.ts` plan projection, `learningActions.ts`, `lib/mastery/**`, mastery validators/tables and activity-evidence calls |
| `reading` | feed route, `components/digest/**`, `content-context`, content/text-selection types, digest/reading modules and constants, reading mappers | `digest*.ts`, `readingImport*.ts`, `readingImports.ts`, reading portions of schema/validators/crons/http |
| `coaching` | chat route shell, chat components not owned by specialized modes, coach prompt/runtime modules, conversation-focus types/constants/hooks, chat storage, chat mappers, `home-coach-preview` | `chat.ts`, `chatActions.ts`, `coachBriefs.ts`, `lib/aiAccess.ts`, chat/focus/session validators and tables |
| `guided-learning` | `guided-learning-flow`, `lib/guided-learning/**`, learning-target catalog/types when used by guided learning | `guidedLearning.ts`, `guidedLearningActions.ts`, guided-learning validators/tables |
| `roleplay` | roleplay chat components, roleplay hooks, `lib/roleplay/**`, roleplay types | `roleplay.ts`, `roleplayActions.ts`, roleplay validators/tables |
| `coach-access` | `coach-availability-provider`, `components/coach/**`, `l2-availability-companion`, coach availability types/constants/presentation | `accessPlans.ts`, `coachAccess.ts`, `coachAvailability.ts`, `coachAppointmentScheduler.ts`, `coachPolicies.ts`, `coachReminders.ts`, `pushSubscriptions.ts`, `pushNotifications.ts`, email reminder template, `lib/coachAvailability/**`, related schema/validators/crons |

## Platform ownership

| Target platform | Owned sources |
| --- | --- |
| `src/platform/ai` and `convex/platform/ai` | model configuration, provider clients, structured/text generation adapters, and AI access boundary |
| `src/platform/observability` and `convex/platform/observability` | AI telemetry, wide events, privacy filtering, PostHog adapters, and scheduled backend delivery |
| `src/platform/audio` | recording, waveform, encoding, TTS cache/config/context, and playback controls |
| `src/platform/sensory` | semantic sound engine, sound-effects interface, L2 expression model/events, and face rendering |
| `src/platform/browser` | service-worker cleanup, theme bootstrap/storage, and appearance controls |
| `src/platform/convex` | browser Convex client setup |
| `convex/platform/notifications` | web-push and Resend delivery adapters plus appointment email rendering |

## Route-local and shared UI ownership

| Path family | Decision |
| --- | --- |
| `src/app/**/page.tsx`, layouts, metadata | Remain route entrypoints; move business state and workflow to domains |
| `src/components/ui/**` | Remain domain-neutral visual primitives |
| `src/shell/**` | Compose authenticated platform providers and cross-domain navigation; domains never import it |
| `src/components/landing-page/**`, root landing route, robots, sitemap | Remain route-local marketing; excluded from business-domain moves |
| `src/app/globals.css`, durable theme components, `src/constants/ui.ts` | Remain shared presentation until a durable design-system module earns a move |
| `src/lib/utils.ts` | Remain a small domain-neutral utility |
| `src/constants/features.ts` | Remain the cross-cutting experimental-feature registry |
| `src/domains/learning-profile/languages.ts` | Canonical learning-language catalog and validation |
| `src/domains/reading/lab/random.ts` | Reading-owned deterministic selection utility |
| Global mapper modules | Deleted; projections live in owning domain client adapters |
| `convex/schema.ts`, `convex/migrations.ts` | Remain framework roots; import domain validators/migrations where supported |
| `convex/schemaValidators.ts` | Stored-data schema registry; never expose its adapter vocabulary as a domain API |
| `convex/http.ts`, `convex/crons.ts`, `convex/convex.config.ts`, `convex/auth.config.ts` | Remain framework composition roots |
| `convex/_generated/**` | Generated; never hand-edit |

## Implemented checkpoints

- Phase 9: canonical public modules are `learningPlan`, `learningFocus`,
  `readings`, `readingActions`, `readingScheduler`, `coachSessions`, and
  `coachActions`; the old `mastery`, `learningActions`, `digest*`, `chat`, and
  `chatActions` registered interfaces are gone. Public learning-profile and
  learning-activity interfaces now project canonical language. Stable physical
  table and analytics identifiers are confined to documented adapters.
- Phase 8: technical dependencies are explicit under `src/platform` and
  `convex/platform`, while authenticated provider and navigation composition
  lives in `src/shell`. Home, settings, onboarding, reading/feed, term-library,
  term-detail, and practice/game screens are domain-owned and routes only
  compose them. Generic business layer buckets have been emptied, and ESLint
  prevents domains/platform modules from importing route, shell, or obsolete
  generic-layer implementations.
- Phase 7: `src/domains/guided-learning` owns learning targets, curriculum,
  evidence/support/completion policy, setup control, projections, and guided
  UI. `src/domains/roleplay` owns request/scenario/review models, lifecycle and
  pace policy, setup/coach controllers, projections, and roleplay UI. Matching
  Convex roots own specialized-session authorization, lifecycle, idempotency,
  evidence, and parent coach-session transitions. All specialized provider
  calls, including review generation, are behind `convex/platform/ai`.
  Registered `guidedLearning*` and `roleplay*` files remain public Convex
  composition roots; legacy general-conversation storage identifiers do not
  escape those persistence adapters.
- Phase 6: `src/domains/coaching` owns the canonical coach-session model,
  general-conversation prompts and policy, conversation focus, quick actions,
  projections, browser storage, its focused-conversation controller, and the
  composed coach workspace. `convex/domains/coaching` owns session ownership,
  pairing, focus validation/resolution, turn idempotency, history, and
  lifecycle; provider calls are behind `convex/platform/ai`. Registered
  `coachSessions` and `coachActions` are the canonical interface. Root `chat`
  and `chatActions`, plus `chatSessions`/`chatMessages`, remain staged adapters
  until all specialized workflows and persisted readers migrate.
- Phase 5: `src/domains/coach-access` owns the canonical coach-access model,
  schedule draft policy, availability presentation, reminder enrollment, and
  schedule/appointment UI. `convex/domains/coach_access` owns entitlement and
  policy resolution, capability rules, claim accounting, schedule
  materialization, appointments, and time conversion. Root `accessPlans`,
  `coachAccess`, `coachAvailability`, scheduler, reminder, and notification
  modules remain registered Convex interfaces and platform seams.
- Phase 4: `src/domains/reading` owns the `Reading` model, daily-delivery
  policy, import preservation, playback, selection, reader controller, and
  reading UI. `convex/domains/reading` owns persistence, ownership, progress,
  and Reading Lab state helpers. Provider-specific generation, extraction, and
  Lab generation live behind `convex/platform/ai` adapters. Root `digest*` and
  `readingImport*` modules remain registration/compatibility seams.

## Dependency direction

```text
route -> domain UI/controller -> domain interface/model
                                      |
                                      v
                               browser adapter

Convex registered interface -> Convex domain implementation -> domain model/policy
                                      |
                                      v
                               platform adapter
```

No Convex module may import `src/app`, `src/components`, `src/hooks`, or a
browser adapter. Cross-domain calls use public domain interfaces; they do not
deep-import another domain's implementation.
