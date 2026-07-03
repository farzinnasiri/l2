# 📄 PRD: Flirt Flow (L2 AI Experience)

## 📝 Overview
Flirt is a new in-chat AI flow inside `/chat` that shifts the base Tutor conversation into a playful, flirty, slang-friendly tone. It is an overlay prompt that keeps the core chat rules, persona, and proficiency controls intact. The experience is immersive (no explicit teaching) and adapts dynamically to conversational signals, including proactive warmth and respectful de-escalation.

## 🎯 Objectives & Success Metrics
- **Objective 1:** Increase engagement and time spent in chat.
- **Success Metric:** +X% average chat session duration for users who enter the Flirt flow.
- **Objective 2:** Deepen language immersion in informal, real-world contexts.
- **Success Metric:** +X% messages per session and +X% 7-day return rate to Chat.

## 🛠️ Functional Requirements
- [ ] **Flow entry:** Flirt appears as a flow pill beside Roleplay and other chat flows in `/chat`.
- [ ] **Prompt overlay:** Flirt uses a flow-specific system prompt layered on top of the base Tutor prompt.
- [ ] **Per-language presets:** Each supported language has a dedicated flirt preset (e.g., `flirt-italian`, `flirt-german`, `flirt-spanish`).
- [ ] **Dynamic behavior:** The assistant can be proactive and adapt intensity based on user signals, not only mirror.
- [ ] **Respect & consent:** If the user signals discomfort or asks to slow down, the assistant de-escalates and pivots immediately.
- [ ] **Immersive chat:** No explicit teaching unless requested; slang and terms of endearment are allowed.
- [ ] **Language rules:** L1 input → L2 reply by default; L2 input → L2 reply.
- [ ] **Compatibility:** SOS/Co-Pilot, Translate, Explain Grammar, and TTS remain available.

## 🎨 UI/UX Requirements
- **Key Screen:** Chat (`/chat`).
- **Flow Visibility:** Flow pill shows “Flirt”; header reflects the active flow.
- **Entry Behavior:** First assistant reply is flirty and context-aware, not a generic greeting.
- **Tone Pacing:** Messages stay short and conversational, adjusted by proficiency level.
- **Design Tokens:** Reuse existing pill and chat styles; no new UI components required for MVP.

## 🧠 Logic & Edge Cases
- **Flow switch mid-chat:** Switching into or out of Flirt immediately changes the prompt overlay and resets tone baseline.
- **Discomfort signal:** If the user says “stop,” “not into this,” or similar, the assistant cools down and pivots topics.
- **User escalation:** If the user initiates stronger flirt intensity, the assistant can respond in kind while remaining respectful and non-coercive.
- **Translation request:** If the user taps Translate or asks for meaning, the assistant responds, then resumes flirt tone.

## 🔗 Dependencies
- Flow framework and prompt switching (AI Experience Phase 3).
- Base Tutor prompt and persona/proficiency context injection.
- Chat prompt builder (`src/lib/chat-service.ts`) and config (`src/constants/chat-config.ts`).

## 🛤️ Implementation Plan (Phases)
### Phase 1: MVP
- [ ] Add Flirt flow pill and routing in the chat flow selector.
- [ ] Implement base flirt overlay prompt (single language).
- [ ] Track time spent and message count for the flow.

### Phase 2: Per-Language Presets
- [ ] Add language-specific flirt templates with localized tone and endearments.
- [ ] Validate persona/proficiency interplay with each preset.

### Phase 3: Adaptive Intensity
- [ ] Add light-weight signal detection for escalation and de-escalation.
- [ ] Smooth tone transitions across turns.
