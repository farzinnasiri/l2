# PRD: L2 AI Experience - Build Order (v1.1)

This document defines product and UX requirements for the L2 AI chat experience.
It is intentionally semi-technical and avoids implementation details, code, or architecture.

## Scope
- Covers the AI chat experience across all major chat flows: Tutor, Roleplay, Digest Discussion, Practice Session, Quick Scenario, and future in-chat flows.
- Defines flow-agnostic scaffolding that must exist from day one, regardless of the active flow.
- Includes a dependency-ordered build plan to prioritize implementation.

## Principles
- Low cognitive load, high contextual immersion.
- One persistent chat surface: learning, corrections, hints, and guided interactions all happen inline inside chat.
- Flow-agnostic assistance: SOS/Co-Pilot and corrections are always available.
- Persona and onboarding data are always respected and locked for each user.
- The AI adapts to proficiency while keeping responses concise and conversational.

## Dependency Priority List (Build Order)

### Phase 0: Chat Foundation (UI Shell) [FINISHED]
Goal: A production-grade chat interface that can later connect to AI.
- [x] Core chat layout: header, message list, input bar, empty state.
- [x] Audio-first input: hold-to-record waveform, release-to-send, transcription shown in input.
- [x] Text input parity: fast typing, shift+enter newline, send button.
- [x] Message bubble styling for user vs AI.
- [x] Tap actions affordances (even if not yet wired): Translate, Explain, Listen.
Exit criteria: A user can type or speak, see their message in the list, and interact with UI affordances.

### Phase 1: Tutor Mode AI Core (Base Conversation) [FINISHED]
Goal: The default free-flow conversational engine using onboarding context.
- [x] AI replies are generated and streamed into the chat.
- [x] Persona is enforced and consistent (strict vs chill, etc).
- [x] Context includes onboarding data for personalization.
- [x] Language rules are respected (L1 or L2 input; replies in L2 by default).
Exit criteria: A full conversation loop exists with correct persona and context.

### Phase 2: Global Scaffolding and Quality Layer (Flow-Agnostic)
Goal: Assistance and feedback are available everywhere, without changing the active chat flow.
- SOS/Co-Pilot states (cold start and mid-flight).
- Corrections are non-intrusive via visual highlights and tap-to-reveal fixes.
- Tap actions on any message: Translate, Explain Grammar, Listen (TTS).
- Smart suggestions chips above keyboard are dynamic and context-aware.
Exit criteria: Any chat flow can call SOS, show corrections, and provide actions on any message.

### Phase 3: Flow Framework + Smart Entry
Goal: Flow selection and prompt switching without breaking base behaviors.
- Smart Entry zero state cards.
- Flow switching changes system instructions and conversation goal.
- The active flow is visible to the user and can be switched intentionally.
Exit criteria: A user can enter Tutor, Roleplay, Digest, Practice, or Quick Scenario from the entry screen.

### Phase 4: Roleplay Flow
Goal: Scenario-driven, structured conversations with real-time feedback.
- The AI sets a clear scenario and maintains turn-taking.
- The AI prompts and waits; no long monologues.
- Scenario completion is detected and summarized.
Exit criteria: A full scenario feels guided but conversational.

### Phase 5: Digest Discussion Flow
Goal: Connect reading to conversation with contextual immersion.
- Deep link from Digest into chat.
- Chat is anchored to the specific article content.
- The AI opens with a specific question and may take a contrarian stance.
Exit criteria: A completed discussion feels anchored to the article and personalized.

### Phase 6: Practice Session Flow
Goal: SRS-informed term practice inside natural conversation.
- The system injects target terms into the dialogue.
- The AI evaluates usage and updates mastery state.
- Session ends with a report and visible progress.
Exit criteria: A user can complete a term session with clear feedback and progression.

## Global Experience Requirements (All Flows)

### Chat Interface
- The chat screen never appears empty. Smart Entry is the default zero state.
- Message bubbles clearly distinguish user vs AI, with readable typography.
- The input bar supports text and audio without flow-specific changes.
- A dynamic waveform indicates live recording; recording is cancelable.
- The send button appears when text is present; audio remains the default action.

### Smart Entry (Zero State)
- Three cards are shown in a vertical stack:
  - Context: "Discuss [Digest Title]" if a recent Digest exists; otherwise "Daily Roleplay."
  - Retention: "AI Practice Session."
  - Fun: "Quick Scenario" (short roleplay).
- Tapping a card starts the corresponding flow and clears the entry screen.
- Tapping the input field immediately enters Tutor Mode.

### SOS / Co-Pilot (Flow-Agnostic)
The Co-Pilot is always available via the SOS button in any chat flow.

State A: Cold Start (Blank input)
- Step 1 (Intent): chips with high-level ideas in L1 (e.g., Agree, Disagree, Ask Why).
- Step 2 (Expression): chips with 2-3 L2 phrasings for the chosen intent.
- Step 3 (Trace): selected phrase appears as ghost text in the input; user types or speaks it.

State B: Mid-Flight (Partial input)
- The system detects the likely intent and offers completions.
- If intent is clear, completions are offered directly.
- If intent is ambiguous, steering chips are offered.
- Corrections are applied in the ghost text without scolding the user.

### Corrections (Non-Intrusive)
- Errors in the user's message are highlighted in yellow after send.
- Tapping a highlight reveals the correction in a small tooltip.
- Corrections never interrupt the main chat flow.

### Message Actions
Any message (user or AI) supports:
- Translate to L1.
- Explain grammar in short, user-friendly language.
- Listen via TTS.

### TTS
- TTS is available for any AI message and for selected phrases.
- Voice and speed are user-configurable and persistent.

### Error States
- If transcription fails, the user keeps their recording and sees a retry affordance.
- If AI fails, the chat displays a retry prompt and preserves the user message.
- If the microphone is unavailable, the UI gracefully falls back to text-only.

## AI Context and Prompt Contract (All Flows)

### Required User Context
The AI must have access to:
- Display name and target language.
- Proficiency level (1-6).
- Domains of interest and missions.
- Persona selection and tone preference.
- Recent learning artifacts (last Digest, recently added terms).

### Language Rules
- If the user writes in L1, the AI replies in L2 and may include a brief L1 explanation only when requested.
- If the user writes in L2, the AI replies in L2 and prioritizes natural conversation.
- The AI keeps responses short and interactive, avoiding monologues.

### Output Expectations
For each AI turn, the system should produce:
- Primary reply text.
- Optional correction metadata for the user message.
- Optional SOS/Co-Pilot suggestions and ghost text.
- Optional follow-up question to keep the conversation moving.

## Flow Requirements

### Tutor Mode (Default)
Purpose: Free-flow conversation with personalization and light correction.
- Persona determines tone and correction strictness.
- The AI adapts vocabulary to the user's level.
- The AI uses the user's name naturally but not excessively.

### Roleplay Flow
Purpose: Scenario-based practice with guided turn-taking.
- The AI sets a clear context and role for both participants.
- The AI waits for the user after each turn and keeps replies short.
- The AI detects when the scenario ends and provides a short recap.
- The user remains in the same chat thread and can choose between suggested actions or freeform responses.

### Digest Discussion Flow
Purpose: Deepen comprehension by debating a specific reading.
- The AI is seeded with the Digest content or summary.
- A pinned reference to the article is visible in the chat.
- The AI opens with a specific, opinionated question.
- The AI can take a contrarian stance to provoke discussion.

### Practice Session Flow
Purpose: SRS-informed usage practice inside chat.
- Target terms are visible in a compact widget.
- Each term turns green on correct use with haptic feedback.
- Incorrect usage triggers a correction highlight and a prompt to retry.
- Session ends when all target terms are used correctly.
- A completion modal summarizes progress and rewards.

### Quick Scenario Flow
Purpose: Short, low-stakes roleplay for quick practice.
- Scenarios are lightweight and finish in 3-6 turns.
- The AI keeps a playful, low-pressure tone.
- Completion provides a one-line confidence boost and next-step suggestion.

### Guided Sentence Build Flow
Purpose: Build natural utterances incrementally inside chat without a single hidden target answer.
- The AI sets a communicative context before the build starts.
- The user can add one word or one chunk at a time.
- The AI accepts multiple valid outcomes and guides with brief structural hints.
- Previously learned terms can be required or suggested inline.
- Completion reveals the user's final sentence plus 1-2 natural variants.

## Success Criteria (Product)
- Users can start a chat in under 5 seconds from the Chat tab.
- SOS is used without leaving the chat flow and yields usable ghost text.
- Corrections are discoverable but never feel punitive.
- Each flow completes with a clear end state (summary or session report).
