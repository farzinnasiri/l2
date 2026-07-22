# Test Disposition Ledger

Baseline: 44 files, 186 tests, all passing on 2026-07-20.

No net-new tests are allowed during this refactor. `Rewrite` means replace the
current test at the owning domain interface and delete the old test in the same
phase. `Keep` means the current interface already protects a durable invariant;
it may move mechanically. `Delete` means no replacement.

| Current test | Decision | Protected invariant or reason | Phase |
| --- | --- | --- | --- |
| `convex/accessPlans.test.ts` | Done — rewritten at `convex/domains/coach_access/access_plans.test.ts` | plan assignment, grant resolution, authorization | 5 |
| `convex/chat.test.ts` | Done — rewritten at `convex/domains/coaching/coach_sessions.test.ts` | owned lifecycle, focus, turn persistence, idempotency, completion | 6 |
| `convex/coachAccess.test.ts` | Done — consolidated at `convex/domains/coach_access/access_claims.test.ts` | capability decisions and usage enforcement | 5 |
| `convex/coachAvailability.test.ts` | Done — consolidated at `convex/domains/coach_access/appointments.test.ts` | schedule ownership, appointments, rescheduling | 5 |
| `convex/coachPolicies.test.ts` | Done — deleted/consolidated into access-plan and policy tests | active version and safe policy resolution | 5 |
| `convex/coachReminders.test.ts` | Done — rewritten at `convex/domains/coach_access/reminders.test.ts` | reminder eligibility at the appointment interface | 5 |
| `convex/commitmentNarration.test.ts` | Done — deleted | asset/config shape; no durable domain behavior | 2 |
| `convex/digest.test.ts` | Done — rewritten at `convex/domains/reading/reading.test.ts` | generation claim, ownership, progress/completion | 4 |
| `convex/learningProfiles.test.ts` | Done — rewritten/consolidated | profile setup/commitment transition | 2 |
| `convex/lib/coachAvailability/policy.test.ts` | Done — moved/consolidated at `convex/domains/coach_access/policy.test.ts` | policy bounds through coach-access interface | 5 |
| `convex/lib/coachAvailability/schedule.test.ts` | Done — moved/consolidated at `convex/domains/coach_access/schedule.test.ts` | schedule validation through coach-access interface | 5 |
| `convex/lib/coachAvailability/time.test.ts` | Done — moved to `convex/domains/coach_access/time.test.ts` | timezone conversion correctness | 5 |
| `convex/lib/mastery/battery.test.ts` | Done — rewritten/consolidated at `convex/domains/learning_plan/learning_plan.test.ts` | language battery from activity evidence | 3 |
| `convex/lib/mastery/planner.test.ts` | Done — rewritten/consolidated at `convex/domains/learning_plan/learning_plan.test.ts` | deterministic learning-plan selection outcomes | 3 |
| `convex/pushSubscriptions.test.ts` | Done — consolidated at `convex/domains/coach_access/reminder_delivery.test.ts` | idempotent retry and delivery accounting | 5 |
| `convex/readingImports.test.ts` | Done — moved to `convex/domains/reading/imports.test.ts` | canonical persistence and import provenance | 4 |
| `convex/roleplay.test.ts` | Done — rewritten at `convex/domains/roleplay/roleplay.test.ts` | owned/idempotent lifecycle, bounds, completion, review lease, evidence | 7 |
| `convex/users.test.ts` | Done — consolidated into `convex/learningProfiles.test.ts` | authenticated account/profile ownership | 2 |
| `src/components/coach/coach-hours-designer-model.test.ts` | Done — rewritten at `src/domains/coach-access/schedule-draft.test.ts` | durable schedule round-trip only; copy formatting assertions deleted | 5 |
| `src/components/landing-page/landing-language.test.ts` | Done — deleted | marketing configuration/copy wiring | 1 |
| `src/components/landing-page/landing-page-scroll.test.ts` | Done — deleted | implementation threshold table | 1 |
| `src/components/navigation-dock.test.ts` | Done — deleted | duplicated route/auth wiring list | 1 |
| `src/components/onboarding/commitment-content.test.ts` | Done — deleted | exact content/order/config wiring | 2 |
| `src/lib/ai-telemetry/adapters/posthog.test.ts` | Done — consolidated at `src/platform/observability/ai-telemetry/index.test.ts` | metadata-only vendor mapping at the privacy boundary | 8 |
| `src/lib/ai-telemetry/index.test.ts` | Done — rewritten smaller at `src/platform/observability/ai-telemetry/index.test.ts` | correlation, redaction, provider failure, failure isolation, flush | 8 |
| `src/lib/coach/availability-presentation.test.ts` | Done — deleted | exact presentation prose | 5 |
| `src/lib/coach/conversation-focus-prompt.test.ts` | Done — rewritten at `src/domains/coaching/prompts/conversation-focus.prompt.test.ts` | untrusted-material boundaries, turn bounds, source budgeting | 6 |
| `src/lib/coach/general-chat-prompt.test.ts` | Done — deleted | literal prompt fragments | 6 |
| `src/lib/digest-interests.test.ts` | Done — consolidated at `src/domains/reading/delivery.test.ts` | precise-interest priority and fair rotation; catalog-size assertion deleted | 4 |
| `src/lib/digest-policy.test.ts` | Done — consolidated at `src/domains/reading/delivery.test.ts` | allocation/eligibility outcomes | 4 |
| `src/lib/guided-learning/curriculum.test.ts` | Done — deleted | catalog count/completeness shape | 7 |
| `src/lib/guided-learning/domain.test.ts` | Done — rewritten/consolidated at `convex/domains/guided_learning/guided_learning.test.ts` | evidence, support, completion, ownership, idempotency | 7 |
| `src/lib/guided-learning/runtime.test.ts` | Done — deleted | literal prompt fragments | 7 |
| `src/lib/home-brief.test.ts` | Done — deleted | greeting copy and implementation stability | 8 |
| `src/lib/l2-expression-events.test.ts` | Done — deleted | configuration/sequence shape | 8 |
| `src/lib/onboarding-flow.test.ts` | Done — rewritten at `src/domains/learning-profile/onboarding-flow.test.ts` | setup/edit eligibility outcomes, not exact arrays | 2 |
| `src/lib/pwa-config.test.ts` | Done — deleted | source substring and manifest wiring | 1 |
| `src/lib/reading-import.test.ts` | Done — rewritten at `src/domains/reading/import-policy.test.ts` | loss prevention; private binary adapter assertions deleted | 4 |
| `src/lib/reading-playback.test.ts` | Done — rewritten at `src/domains/reading/playback.test.ts` | target/translation ordering and visible position | 1, 4 |
| `src/lib/roleplay/roleplay-domain.test.ts` | Done — consolidated at `convex/domains/roleplay/roleplay.test.ts` | lifecycle, bounds, deterministic review | 7 |
| `src/lib/sensory-ui/config/sensory-ui.test.ts` | Done — deleted | function identity/config wiring | 8 |
| `src/lib/theme-color-bootstrap.test.ts` | Done — moved to `src/platform/browser/theme-color-bootstrap.test.ts` | pre-paint storage validation | 8 |
| `src/lib/wide-events/builder.test.ts` | Done — rewritten smaller at `src/platform/observability/wide-events/builder.test.ts` | emission and sink-failure isolation | 8 |
| `src/lib/wide-events/sinks/posthog-sink.test.ts` | Done — consolidated at `src/platform/observability/wide-events/builder.test.ts` | privacy/redaction before external delivery | 8 |

## Phase rule

Before each phase commit, update this ledger with `done` beside every processed
row and record the new total. A test move alone does not count as a rewrite.

Phase 1 total: 40 files, 162 tests.

Phase 2 total: 37 files, 154 tests.

Phase 3 total: 36 files, 147 tests.

Phase 4 total: 35 files, 139 tests.

Phase 5 total: 33 files, 128 tests.

Phase 6 total: 32 files, 120 tests.

Phase 7 total: 29 files, 110 tests.

Phase 8 total: 24 files, 95 tests.

Phase 9 reassessment: all 24 surviving files protect a durable domain,
persistence, platform, or migration boundary. No additional tests were added or
deleted. Final total: 24 files, 95 tests.
