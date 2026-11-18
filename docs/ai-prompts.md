# AI Prompt Map

Prompt text is owned by the domain whose product behavior it defines. Use
`*.prompt.ts` for files whose main purpose is prompt composition. Keep model
routing, provider calls, retries, and tracing in `convex/platform/ai/`.

Use this file to find existing prompt sources and decide where new AI prompts
belong. Direct learner conversations with L2 should reuse the shared coaching
stack where possible: base identity, learner profile context, adaptive policy,
and flow-specific instructions. Specialized AI flows should stay owned by their
domain prompt builders and load only the context they actually need. For AI
features that change L2-facing character behavior, proactive behavior,
reminders, onboarding narration, or generated L2 copy, consult
`docs/product/l2-character.md` and `docs/product/l2-intelligence.md`.

To list the prompt sources:

```bash
rg --files -g '*.prompt.ts'
```

## Coaching

The coaching prompt stack is in `src/domains/coaching/prompts/`:

- `base.prompt.ts` - stable L2 identity and general coaching behavior
- `profile-block.prompt.ts` - learner profile context
- `adaptive-policy.prompt.ts` - proficiency and learner-specific policy
- `flow.prompt.ts` - feature and session-specific coaching instructions
- `general-conversation.prompt.ts` - general chat personality, phrase-pack tool policy, and optional structured suggested replies for action decisions
- `conversation-recall.prompt.ts` - relevant, source-backed excerpts from earlier ordinary General Conversations
- `daily-mood.prompt.ts` - same-day, learner-reported mood modulation for General Conversation; the middle response injects no prompt
- `plan-awareness.prompt.ts` - compact agreed-plan facts for ordinary Home conversation; L2 may answer if asked and may use a quiet language affordance, but must not steer onto the plan
- `quick-action.prompt.ts` - focused instructions for learner-invoked coach actions
- `conversation-focus.prompt.ts` - reading and term focus context
- `phrase-practice.prompt.ts` - shared in-chat teaching guidance for phrase cards and attached terms
- `language-archetype.prompt.ts` - optional learner expression aspiration; added only to direct L2 turns, guided-learning dialogue, Plan with L2, and learner-invoked Production Assistance. Missing/cleared selections add no text. The stable foundation used by background reviews excludes it.
- `stack.ts` - prompt assembly and development logging

Surface-aware General Conversations reuse the shared identity, profile, and
adaptive policy, then use
`src/domains/l2-presence/prompts/surface-context.prompt.ts` as their activity
layer. Product domains resolve their current Surface Context under
`convex/domains/*/coach_context.ts`; the coaching domain formats that validated
context rather than scraping UI state or accepting client-authored facts.

Production Assistance prompt operations are in
`convex/domains/coaching/prompts/production-assistance.prompt.ts`:

- next-step generation - offers a useful continuation or learner-completed frame
- draft checking - identifies one consequential issue and an optional replacement
- meaning expression - turns an intended meaning into level-appropriate language support

## Life Episode experiment

`convex/domains/life_episode/prompts/mission-turn.prompt.ts` composes the shared
`naturalItalianSpeechPrompt` from `convex/platform/ai/prompts/natural-italian-speech.prompt.ts`
with a pack character card, bounded per-learner character memory, daily mood,
mission parameters, complication, permitted stage facts/outcomes, level band and
recent conversation. The first generated station variant can add private
character context; it cannot change the mission's mechanics or invent learner
biography. Opening greetings use the same boundary and can recall confirmed
previous purchases. The pure engine remains the referee.

`memory-writer.prompt.ts` selects up to three exact learner quotes after a
conversation. The store checks each quote against the saved transcript and
bounds facts, open threads and episode logs. Confirmed names and purchases are
saved deterministically; the memory prompt excludes health details from recall. The
`lifeMemory` workload uses Gemini Flash Lite through the shared AI service.
`lifeEncounterTurn` continues to use GPT-6.1 Terra at low effort. Latency and token
usage are recorded with mission turn receipts and normal AI traces.

The legacy `encounter-turn.prompt.ts` / `italian-neighborhood.prompt.ts` and old
`life_episode.turn` action remain for the currently deployed frontend contract.
New gameplay uses the mission action and pack-owned permissions instead.

## Scene Description

Scene Description prompt operations are owned by `convex/domains/scene_description/prompts/`:

- `scene.prompt.ts` - turns server-derived learner context and bounded setup choices into the exact image prompt, intended visual facts, language opportunities, alt text, and opening question
- `coach.prompt.ts` - adds scene-grounded supported-production policy to the shared Coach prompt stack while keeping the rendered-image trust boundary explicit

`convex/platform/ai/image_generation.ts` owns the OpenRouter image request and response parsing. Model routing remains in `convex/domains/access/ai_model_policy.ts`.

## Roleplay

Roleplay prompt operations are in `convex/domains/roleplay/prompts/`:

- `scenario.prompt.ts` - scenario generation
- `character.prompt.ts` - reusable character identity compilation
- `turn.prompt.ts` - live in-scene turns
- `coach.prompt.ts` - out-of-scene coaching
- `review.prompt.ts` - completed-session review
- `suggestion.prompt.ts` - situation suggestions

## Learn with L2

- `convex/domains/guided_learning/prompts/session.prompt.ts` - fixed teaching, level-language, evidence, and completion policy layered onto the shared L2 identity and learner context
- `convex/domains/guided_learning/prompts/lesson.prompt.ts` - complete chapter teaching and integrated-use contract
- `convex/domains/guided_learning/prompts/practice.prompt.ts` - retrieval, transfer, assistance, and practice completion contract
- `convex/domains/guided_learning/prompts/session-review.prompt.ts` - independent lesson-readiness and scored-practice review; it does not inherit the live L2 persona
- `convex/domains/guided_learning/prompts/lesson-notes.prompt.ts` - economical background lesson-log writer; it does not inherit the live L2 persona
- `convex/domains/guided_learning/prompts/review.prompt.ts` - legacy target-memory review for sessions created before the chapter and communication-skill catalogue
- `convex/platform/ai/guided_learning.ts` - structured live-turn schema, prompt assembly, and authoritative serialized session context

Model routing remains in `convex/domains/access/ai_model_policy.ts`. Chapter progress, practice pass state, and lesson notes are persisted by the guided-learning domain.

## Plan with L2

- `convex/domains/learning_plan/prompts/plan-with-l2.prompt.ts` - planning-specific policy layered onto L2's base identity and learner profile. Includes Desired Language Self and planning-specific Coach Style guidance, with no adaptive teaching policy. Returns structured conversational text, suggested replies, and an optional complete plan using `src/domains/learning-plan/planning-draft.ts`. The Learning Plan domain saves captured goals and proposals. A separate agreement mutation activates the proposed balance. Goal-specific attempt reports are self-report, never proficiency evidence. Numeric capacity and goal relationships are validated outside the prompt.

## Catch-up Journey

- `convex/domains/learning_plan/prompts/catch-up.prompt.ts` - additional general-chat policy for an explicitly started Catch-up: time-of-day direction, level-adapted support, meaningful and independent learner production, natural completion, and bounded same-day return context. The backend owns counters, rewards, and completion persistence. See `docs/product/catch-up-journey.md` for business rules and email copy.

## Examinations

- `convex/domains/assessment/prompts/examination.prompt.ts` owns evidence-bound Italian production assessment, including final L2 feedback. It receives only the current examination evidence, not general Coach memory. Scoring and level decisions are deterministic policy outside the prompt. Examinations use metadata-only AI traces; responses and reports are stored in the assessment domain.

## Speaking

- `convex/domains/speaking/prompts/external-voice.prompt.ts` - provider-independent voice handoff, sharing L2’s comprehension and character policy with live Speaking; adds closing and transcript-return instructions without live backend delegation.
- `convex/domains/speaking/prompts/live-voice.prompt.ts` - live, full-duplex Speaking Session policy and the short opening or wind-down instructions appended through the provider sideband connection.
- `convex/domains/speaking/prompts/delegated-reasoning.prompt.ts` - private reasoning policy for bounded live-session help delegated through the Responses API; model routing and provider execution remain in `convex/platform/ai/`.

## Reading

- `convex/domains/reading/prompts/reading-lab.prompt.ts` owns every human-editable Reading Lab generation prompt: planning, drafting, review, finalization, proficiency audit, repair, optional natural Markdown, and the separately generated before-you-read orientation.
- `convex/domains/reading/reading_level_policy.ts` owns the shared proficiency contract and deterministic sentence-shape checks used by those stages.
- `convex/platform/ai/reading_lab.ts` owns schemas and orchestration for the multi-stage generation pipeline. Model routing remains in `convex/domains/access/ai_model_policy.ts`.

Other reading prompt operations currently live in the following platform files
and should move into `convex/domains/reading/prompts/` when each operation is
next changed:

- `convex/platform/ai/reading_generation.ts`
- `convex/platform/ai/reading_import.ts`

Do not duplicate prompt text in this map. It is only a route to the authoritative
builder or operation.

## Vocabulary

Phrase-pack search and generation policy is in `src/domains/vocabulary/prompts/phrase-pack.prompt.ts`.

Term preparation is in `convex/domains/vocabulary/prompts/`:

- `preparation.prompt.ts` - one-pass, profile-aware selection of the learner's initial Term set
- `context-aware-meaning.prompt.ts` - resolves a selected learning-language span and returns its English meaning, usage note, and full context translation

Practice recall alternatives are authored in
`convex/domains/practice/prompts/distractors.prompt.ts`; model execution remains
in `convex/platform/ai/service.ts`. The prompt receives the displayed meaning
and context so valid alternatives are not deliberately used as distractors.

Reviewed Italian teaching-reference corrections live in
`src/domains/guided-learning/italian-authoring-review.json`. Apply them to the
generated authoring with
`node scripts/generate-guided-learning-authoring.mjs --apply-italian-review`.
The generation script also reapplies them after model generation.

## Coach Access

Appointment reminder copy is in `convex/domains/coach_access/prompts/`:

- `appointment-reminder.prompt.ts` - fact-bounded phrasing after deterministic reminder eligibility and posture selection

## Partners

- `convex/domains/practice_partners/prompts/partner.prompt.ts` - Partner biography, personal texting voice with examples, persona-preserving edits, and dated conversation policy. Creation saves an MBTI writing profile sampled from trait-compatible types, with variable axis strengths, then samples work, education, and adult age directions. GPT-6 Luna with high reasoning generates natural biographical prose. Friendship, romance, and colleague relationships have distinct setup and reply instructions. Replies use the saved profile, persona, user display name, local time, and full stored history as shared memory, with relationship familiarity inferred from actual exchanges. There is no compaction or separate memory or relationship state engine; recall is limited by model context capacity. Cosmetic edits retain the person and skip generation; trait edits preserve unaffected axes. Texts can show hesitation, disagreement, mood, slang, or affection without forced imperfections or question quotas. Texting rhythm does not schedule artificial delivery delays.
- `convex/domains/coaching/prompts/production-assistance.prompt.ts` - private L2 Production Dock help for composing a message to a Partner.

Life encounters also use the existing production-assistance prompt with surface
`life_episode`, bounded recent dialogue and encounter context. It helps the learner
write a reply to the in-world character and cannot advance the episode.
