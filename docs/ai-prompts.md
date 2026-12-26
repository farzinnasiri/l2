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

The coaching prompt stack is in `convex/domains/coaching/prompts/`:

- `base.prompt.ts` - stable L2 identity and general coaching behavior
- `profile-block.prompt.ts` - learner profile context
- `adaptive-policy.prompt.ts` - proficiency and learner-specific policy
- `flow.prompt.ts` - feature and session-specific coaching instructions
- `general-conversation.prompt.ts` - general chat personality, phrase-pack tool policy, and optional structured suggested replies for action decisions The recent-moves nudge flags a run of questions, a repeated opener or an emoji on every reply, only when the pattern is in the history.
- `natural-speech.prompt.ts` - how real people text, for any language: reply length, reactions, glue words, seams, and what makes AI chat sound like an assistant or therapist. Each language adds a pack in `convex/domains/coaching/natural_speech/packs/` (glue words, minimal replies, texting habits, stiff-versus-natural rewrites, example chats). Against regression to the mean, the voice prompts rotate every three learner turns (`natural_speech/rotation.ts`): rule order, one of several phrasings per rule, which examples and one-word replies are shown, a spotlight of less obvious glue words, and the order of the move list. The seed is the conversation's first message and the learner turn count, so nothing is stored and a retried turn gets the same prompt; the frequency table never rotates. The Italian frequencies come from the Easy Italian transcripts measured for the Life game; the other packs are ranked from general knowledge. `node scripts/eval-l2-naturalness.mjs <label>` runs scripted chats through the real stack on dev and reports surface metrics (minimal replies, glue words per 100 words, assistant phrases, openers).
- `conversation-recall.prompt.ts` - relevant, source-backed excerpts from earlier ordinary General Conversations
- `daily-mood.prompt.ts` - same-day, learner-reported mood modulation for General Conversation; the middle response injects no prompt
- `quick-action.prompt.ts` - focused instructions for learner-invoked coach actions
- `conversation-focus.prompt.ts` - reading and term focus context
- `phrase-practice.prompt.ts` - shared in-chat teaching guidance for phrase cards and attached terms
- `language-archetype.prompt.ts` - optional learner expression aspiration; added only to direct L2 turns, guided-learning dialogue, Plan with L2, and learner-invoked Production Assistance. Missing/cleared selections add no text. The stable foundation used by background reviews excludes it.
- `learner-portrait.prompt.ts` - updating the Learner Portrait from a conversation; `learner-portrait-context.prompt.ts` adds the portrait to a reply. The portrait is L2's running picture of the learner as a person (what is going on now, what is coming up, open threads, shared jokes, what L2 wants to find out). Conversation recall can only answer when the learner names a topic; the portrait lets L2 bring one up itself. A background writer folds new ordinary General Conversation messages in every few learner messages and catches the tail of an earlier conversation when a new one begins; every ordinary chat turn reads it.
- `check-in.prompt.ts` - the one message L2 writes first: a missed Challenge day, a Challenge about to end, or a catch-up after a few days away. It also goes out as a push notification the learner can answer from the lock screen.
- `notification-reply.prompt.ts` - the brief added to an ordinary General Conversation turn when the learner replied from a notification: one short message that reads well as a notification, no cards.
- `stack.ts` - prompt assembly and development logging

Surface-aware General Conversations reuse the shared identity, profile, and
adaptive policy, then use
`convex/domains/coaching/presence/prompts/surface-context.prompt.ts` as their activity
layer. Product domains resolve their current Surface Context under
`convex/domains/*/coach_context.ts`; the coaching domain formats that validated
context rather than scraping UI state or accepting client-authored facts.

Production Assistance prompt operations are in
`convex/domains/coaching/prompts/production-assistance.prompt.ts`:

- next-step generation - offers a useful continuation or learner-completed frame
- draft checking - identifies one consequential issue and an optional replacement
- meaning expression - turns an intended meaning into level-appropriate language support

## Practice help

`convex/domains/coaching/prompts/practice-help.prompt.ts` owns the private help shared by the practice modes: the hint ladder (`practiceSayHelp`) and **Why?** (`explainPracticeReply`). Each mode supplies a `PracticeHelpContext` (activity, facts, counterpart, transcript, extra rules). Scene builds it in `scene_description/prompts/help.prompt.ts`, Learn with L2 in `guided_learning/practice.ts`, and Roleplay in `roleplay/practice.ts`. `coaching/practice_actions_interface.ts` dispatches by Coach Session mode. It runs on the `practiceHelp` workload and never posts a message.

## Scene Description

Scene Description prompt operations are owned by `convex/domains/scene_description/prompts/`:

- `scene.prompt.ts` - turns server-derived learner context and bounded setup choices into the exact image prompt, intended visual facts, language opportunities, alt text, and opening question
- `coach.prompt.ts` - teaches the language the learner needs for the picture. It classifies the message (attempt, question, request, chat), judges only the language, and reports the language points the exchange was about. The backend keeps the teaching state (`shared/scene-description/teaching.ts`) and tells the prompt the next step. The coach can't see the drawn picture, so the learner's account of it always wins
- `lesson.prompt.ts` - prepares the scene's structures and words once, while the image is being made
- `photo.prompt.ts` - locates a few distinct objects in the finished image and supplies short words and phrases for Photo. The conversation can start before this finishes.
- `help.prompt.ts` - private help above the composer: more words, another example, why a correction is right, and building one thought step by step. It never posts a message
- `review.prompt.ts` - writes the evidence-based review from learner-authored language, with help taken marked

`convex/platform/ai/image_generation.ts` owns the OpenRouter image request and response parsing. Model routing remains in `convex/domains/access/ai_model_policy.ts`.

## Roleplay

Roleplay prompt operations are in `convex/domains/roleplay/prompts/`:

- `scenario.prompt.ts` - scenario generation
- `turn.prompt.ts` - live in-scene turns. The character is built in code from the scenario, so opening a roleplay takes one model call
- `coach.prompt.ts` - out-of-scene coaching
- `review.prompt.ts` - completed-session review, including up to four `practised` language points marked independent, helped or open
- `suggestion.prompt.ts` - situation suggestions

## In the Zone

In the Zone prompt operations are owned by `convex/domains/zone/prompts/`:

- `exchange.prompt.ts` - writes the next Zone Exchange after the learner answers, as L2 with the same character and natural-speech voice as Chat: its line, three replies with their meaning and a word to practise, and L2's reaction to each reply. It knows whether the line opens a topic, carries it on, or bridges to a new one. Code drops a line L2 already sent and anything that would give away the learner's gender
- `reply.prompt.ts` - reads one reply the learner wrote themselves, corrects it gently and answers it as L2, in the same voice, in the same call, so the learner waits once
- `tidy.ts` - cleans what both return (quotes, full stops, apostrophes) before it is stored, and turns Italian accents written as apostrophes ("cosi'") into real accents ("così")

The rules of the session itself (what the learner is asked to do, when English shows, when it offers to stop, the greeting) are code in `conversation.ts` and `openers.ts`, not prompt text.

## Learn with L2

- `convex/domains/guided_learning/prompts/session.prompt.ts` - fixed teaching, level-language, evidence, and completion policy layered onto the shared L2 identity and learner context
- `convex/domains/guided_learning/prompts/lesson.prompt.ts` - complete chapter teaching and integrated-use contract
- `convex/domains/guided_learning/prompts/practice.prompt.ts` - retrieval, transfer, assistance, and practice completion contract
- `convex/domains/guided_learning/prompts/session-review.prompt.ts` - independent lesson-readiness and scored-practice review; it does not inherit the live L2 persona
- `convex/domains/guided_learning/prompts/lesson-notes.prompt.ts` - economical background lesson-log writer; it does not inherit the live L2 persona
- `convex/domains/guided_learning/prompts/review.prompt.ts` - legacy target-memory review for sessions created before the chapter and communication-skill catalogue
- `convex/platform/ai/guided_learning.ts` - structured live-turn schema, prompt assembly, and authoritative serialized session context. Every line comes back with its English, so showing a translation never needs a second call

Model routing remains in `convex/domains/access/ai_model_policy.ts`. Chapter progress, practice pass state, and lesson notes are persisted by the guided-learning domain.

## Plan with L2


## Catch-up Journey


## Examinations

- `convex/domains/assessment/prompts/examination.prompt.ts` owns evidence-bound Italian production assessment, including final L2 feedback. It receives only the current examination evidence, not general Coach memory. Scoring and level decisions are deterministic policy outside the prompt. Examinations use metadata-only AI traces; responses and reports are stored in the assessment domain.

## Speaking

- `convex/domains/speaking/prompts/external-voice.prompt.ts` - provider-independent voice handoff, sharing L2’s comprehension and character policy with live Speaking; adds closing and transcript-return instructions without live backend delegation.
- `convex/domains/speaking/prompts/live-voice.prompt.ts` - live, full-duplex Speaking Session policy and the short opening or wind-down instructions appended through the provider sideband connection.
- `convex/domains/speaking/prompts/delegated-reasoning.prompt.ts` - private reasoning policy for bounded live-session help delegated through the Responses API; model routing and provider execution remain in `convex/platform/ai/`.

## Reading

- `convex/domains/reading/prompts/reading-lab.prompt.ts` owns the one writing prompt (title, before-you-read lines, and one sentence per line with its English) and the fact audit used only for news.
- `convex/domains/reading/reading_level_policy.ts` owns the shared proficiency contract and the deterministic sentence-shape checks.
- `convex/platform/ai/reading_lab.ts` parses the written lines, checks them in code, and asks for one rewrite when a check fails. Model routing remains in `convex/domains/access/ai_model_policy.ts`.

Other reading prompt operations currently live in the following platform files
and should move into `convex/domains/reading/prompts/` when each operation is
next changed:

- `convex/platform/ai/reading_generation.ts`
- `convex/platform/ai/reading_import.ts`

Do not duplicate prompt text in this map. It is only a route to the authoritative
builder or operation.

## Vocabulary

Phrase-pack search and generation policy is in `convex/domains/vocabulary/prompts/phrase-pack.prompt.ts`.

Say it sound guides (the respelling under the word) are authored in `convex/domains/vocabulary/prompts/pronunciation.prompt.ts`.

Term preparation is in `convex/domains/vocabulary/prompts/`:

- `preparation.prompt.ts` - one-pass, profile-aware selection of the learner's initial Term set
- `context-aware-meaning.prompt.ts` - resolves a selected learning-language span and returns its English meaning, usage note, and full context translation

Practice recall alternatives are authored in
`convex/domains/practice/prompts/distractors.prompt.ts`; model execution remains
in `convex/platform/ai/service.ts`. The prompt receives the displayed meaning
and context so valid alternatives are not deliberately used as distractors.

Reviewed Italian teaching-reference corrections live in
`convex/domains/guided_learning/italian-authoring-review.json`. Apply them to the
generated authoring with
`node scripts/generate-guided-learning-authoring.mjs --apply-italian-review`.
The generation script also reapplies them after model generation.

## Coach Access

Appointment reminder copy is in `convex/domains/coach_access/prompts/`:

- `appointment-reminder.prompt.ts` - fact-bounded phrasing after deterministic reminder eligibility and posture selection

## Production assistance

- `convex/domains/coaching/prompts/production-assistance.prompt.ts` - private L2 Production Dock help for composing a message in a chat with L2, a roleplay, or Learn with L2.
