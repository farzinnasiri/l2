# 📱 PRD: L2 AI Experience (v1.1)

**Core Philosophy:** "Low Cognitive Load, High Contextual Immersion."

---

## 0. Global UI/UX Architecture (The Foundation)

*Before building individual chat flows, the core chat interface must be established.*

### **0.0 The Core Product Frame**

*The AI experience is one persistent chat surface. "Modes" are better understood as chat-native flows or paths the user can enter inside the same input box and message thread.*

* **Single Surface:** The user always stays in chat. There are no separate lesson screens for Roleplay, Practice, What-to-Say, or future AI interactions.
* **Flow Kickoff:** A flow can start from Smart Entry, a suggestion chip, a slash-command style prompt, or a natural user message.
* **Flow Continuity:** Once started, the AI carries the structure forward turn by turn inside the same conversation.
* **Learning in Chat:** Corrections, hints, options, ghost text, recaps, and term reuse all happen inline without ejecting the user into a different interface.
* **Statefulness:** The active chat session acts as the context container for the current flow until the user exits, switches, or starts a new thread.

### **0.1 The "Smart Entry" Screen (Zero State)**

When the user taps the **Chat Tab**, they never see an empty history.

* **Visuals:** A clean, dark-mode canvas.
* **Central Elements (The Bubbles):** Four distinct, floating cards in the center of the screen (Vertical stack).
* **Card 1 (Context):** Dynamic. Shows "Discuss [Digest Title]" if a digest was recently read. Otherwise, shows "Daily Roleplay."
* **Card 2 (Retention):** "AI Practice Session" (Review due terms).
* **Card 3 (Fun):** "Quick Scenario" (e.g., "Order Coffee").
* **Card 4 (Translator):** "What to say" (fast, multi-option output).


* **Behavior:** Tapping a card triggers a specific chat flow via `system_prompt`. Tapping the input field clears the cards and enters the default **Tutor** flow.

### **0.2 The Input Interface**

* **Audio-First Design:** The "Send" button is replaced by a **Dynamic Waveform** button.
* *Hold:* Records audio with a live waveform visualization (think Facetime/Siri).
* *Release:* Sends audio (Auto-transcribed to text for the user to see).


* **Text Field:** Standard text input is available but secondary.
* **Smart Suggestions (The Scaffolding):** A horizontal scrollable bar above the keyboard containing dynamic chips:
* `[Translate]` `[Give Hint]` `[Correction]`
* **What-to-Say Nudges (Flow-specific):** When in the What-to-Say flow, the chip bar becomes nudges:
* `[More formal]` `[More friendly]` `[More flirty]` `[Shorter]` `[Softer]` `[More direct]` + channel chips like `[Text]` `[Voice note]` `[Work email]`



### **0.3 The "Co-Pilot" (Dynamic Scaffolding System)**

*Concept: A universal, state-aware system that helps the user construct sentences. Always available via the SOS button, regardless of the active chat flow (Tutor, Roleplay, etc.).*

#### **State A: Cold Start (The Blank Canvas)**
1.  **Trigger:** User taps SOS on an empty input.
2.  **Step 1: The Compass (Intent):** Panel shows horizontal chips with high-level *ideas* in English/L1 (e.g., `[Agree]`, `[Disagree]`, `[Ask Why]`).
3.  **Step 2: The Palette (Expression):** User taps `[Agree]`. Panel updates to show 2-3 specific Italian phrasings (e.g., `[Sono d'accordo]`, `[Hai ragione]`).
4.  **Step 3: The Trace (Execution):** User taps a phrase. It appears as **Ghost Text** (faded) in the input. User must **type over it** (or read it aloud) to solidify and send it.

#### **State B: Mid-Flight (The Partial Thought)**
1.  **Trigger:** User has typed "Vorrei..." but is stuck. Taps SOS (or system auto-detects struggle).
2.  **Analysis:** System detects "Vorrei" (Intent is likely "Request").
3.  **Step 1: The Smart Completion:**
    *   *If intent is clear:* Panel skips Intent chips and directly offers valid completions: `[un caffè]`, `[pagare]`, `[andare]`.
    *   *If intent is ambiguous:* Panel offers steering chips based on the *partial seed*: `[finish request]`, `[change mind]`.
4.  **Correction:** If the partial text has errors ("Vorei..."), the completions implicitly fix it in the Ghost Text without scolding the user.

---

## 1. Feature Phase I: The Tutor Flow (MVP)

*The default free-flow conversational engine.*

### **1.1 Functional Requirements**

* **Persona Integration:** The system must load the user's selected Persona (e.g., "Strict Professor" vs. "Chill Friend").
* *Strict:* Formal language, higher correction frequency.
* *Chill:* Informal language, slang, lower correction frequency.


* **Context Awareness:** The AI must have access to User Profile (Name, Level, Interests).
* **Language Support:**
* User can type in Native Language (L1) -> AI replies in Target Language (L2).
* User can type in L2 -> AI replies in L2.



### **1.2 UI/UX Details**

* **The "Panic" Button (SOS):**
* *Action:* User types a sentence in English/Native language.
* *Response:* AI translates it to Italian *and explains why* before continuing the conversation.


* **Message Bubbles:**
* **Tapping a message:** Reveals options: `Translate`, `Explain Grammar`, `Listen (TTS)`.



### **1.3 Logic Flow**

1. User opens Chat -> Ignores "Bubbles" -> Types "Hello".
2. System clears bubbles.
3. AI responds based on Persona: "Ciao [Name]! Come stai oggi?"

---

## 1.5 Feature Phase I.5: What-to-Say Flow (Translator)

*Ultra-fast, context-aware phrasing suggestions for real-world use.*

### **1.5.1 Functional Requirements**

* **Multi-Option Output:** The AI returns 3-5 concise L2 options for each request.
* **L1 Input:** User can type or speak in L1; output is L2 only.
* **Session as Context Container:** The active chat session holds the context. To change context, start a new chat.
* **Nudge Loop:** Users can tap nudges to re-render options without retyping.

### **1.5.2 UI/UX Details**

* **Smart Entry:** "What to say" card launches this flow in one tap.
* **Option Cards:** Each option includes Copy + Listen (TTS). Labels like `Safe`, `Natural`, `Bolder`.
* **No Explanations by Default:** Any nuance is hidden behind an optional expand.
* **Flow Visibility:** Header or pill shows "What to say" to anchor expectations.

### **1.5.3 Logic Flow**

1. User taps "What to say" on Smart Entry.
2. User speaks/types the intent in L1.
3. AI returns 3-5 labeled options in L2.
4. User taps a nudge chip to refine; AI re-renders options in-place.
5. User copies or listens, then continues the chat or starts a new chat for a new context.

---

## 1.6 Feature Phase I.6: Guided Sentence Build Flow

*A chat-native production flow where the user builds an utterance one word or chunk at a time with AI guidance. The goal is not to guess a hidden sentence, but to arrive at any natural, valid expression that fits the context.*

### **1.6.1 Functional Requirements**

* **Chat-Native Trigger:** The flow can be kicked off from Smart Entry, a suggestion chip, or a user request like "help me build this sentence."
* **Context First:** The AI must set a concrete communicative context before the build starts (e.g., texting a friend, ordering, apologizing, disagreeing politely).
* **Open-Ended Success:** There is no single target sentence. Multiple correct outcomes must be accepted.
* **Incremental Input:** The user can add one word or one chunk at a time.
* **Term Reuse:** The AI can require or encourage use of previously learned terms.
* **Guided Feedback:** After each step, the AI classifies the contribution as:
    * **Works**
    * **Understandable but awkward**
    * **Doesn't fit yet**
* **Hinting, Not Spoiling:** The AI should prefer structural nudges ("you need a verb next", "this sounds too formal") before offering the full answer.

### **1.6.2 UI/UX Details**

* **Primary Object:** The sentence-so-far stays visually pinned above the input as the user builds it.
* **Chunk-Friendly Input:** The system must accept either single words or short chunks; it must not force single-token play if that becomes tedious.
* **Micro-Feedback:** AI responses are brief and actionable, not essay-like grammar explanations.
* **Variant Reveal:** At completion, the AI shows:
    * the user's final sentence
    * 1-2 more native alternatives
    * a short note on tone/register differences

### **1.6.3 Logic Flow**

1. User starts the flow: "Help me build a sentence."
2. AI sets context: "You are canceling dinner with a friend by text. Sound warm, not formal. Try to use *magari*."
3. User enters: "Ciao..."
4. AI: "Works. Now add the reason or intention."
5. User enters: "stasera non"
6. AI: "Understandable, but awkward here. You need a verb next."
7. User continues until the sentence becomes complete and natural.
8. AI returns the final version plus 1-2 native variants and a brief explanation of why they work.

---

## 2. Feature Phase II: Roleplay Flow (The Scaffolding)

*Structured, scenario-based learning with real-time feedback and collaborative sentence construction.*

### **2.1 Functional Requirements**

* **Scenario Injection:** The AI sets a specific scene (e.g., "You are at a train station buying a ticket to Rome").
* **Turn-Taking:** The AI must wait for the user. It should not produce long monologues.
* **Completion Criteria:** The AI detects when the scenario is naturally finished and offers a summary.
* **Chat-Native Branching:** The AI can offer explicit actions inside chat, but the user may always type a free response instead.

### **2.1.1 Exploratory Scenario Flow (Terminal-Game Inspired)**

*This is a roleplay sub-flow inside chat, not a separate game screen. The AI acts as both world engine and conversation partner, advancing the scene based on user choices and freeform language.*

#### **Core Interaction Shape**

* The AI establishes a place and immediate objective (e.g., a street market, train platform, bakery, phone shop).
* The AI offers 2-4 concrete next actions in plain language:
    * `[go left]`
    * `[go right]`
    * `[ask the vendor]`
    * `[look closer]`
* The user can:
    * tap/select an action
    * type their own action
    * say something freely in the target language
* The AI advances the world one beat at a time and keeps the user moving.

#### **Design Rules**

* **Action Over Exposition:** Every AI turn should create an immediate opportunity to act.
* **Short Beats:** The AI should describe only what the user needs for the next move.
* **Freeform Reward:** If the user says something outside the listed options, the AI should interpret the intent and continue whenever possible.
* **Inline Learning:** Corrections and phrasing support remain lightweight and embedded in the roleplay flow.
* **Natural End State:** The scenario ends when the user achieves the local goal, exits the scene, or the interaction reaches a satisfying stopping point.

### **2.2 The "Correction Gradient" (UI)**

* **Non-Intrusive Correction:** When the user makes a grammar mistake:
    * Do **NOT** interrupt the chat flow with a text explanation.
    * **Visual:** The specific incorrect word/phrase in the user's sent message glows **Yellow**.
    * **Interaction:** User can tap the yellow glow to see the corrected form in a small tooltip.

### **2.3 Logic Flow**

1.  **Scenario:** "Order a drink."
2.  **User (Cold Start):** Hits SOS. Chooses `[Order Coffee]` -> `[Vorrei un caffè]` (Global Co-Pilot).
3.  **User (Trace):** Ghost text: *Vorrei un caffè*. User types "Vorrei u...".
4.  **User (Mid-Flight):** Changes mind, deletes "caffè", types "un cornetto".
5.  **System:** Adapts Ghost Text to *Vorrei un cornetto* (Co-Pilot predictive).
6.  **User:** Hits Send.
7.  **AI:** "Ottimo. Crema o marmellata?"
3.  **User (Trace):** Ghost text: *Vorrei un caffè*. User types "Vorrei u...".
4.  **User (Mid-Flight):** Changes mind, deletes "caffè", types "un cornetto".
5.  **System:** Adapts Ghost Text to *Vorrei un cornetto* (predictive).
6.  **User:** Hits Send.
7.  **AI:** "Ottimo. Crema o marmellata?"

### **2.4 Exploratory Scenario Example Flow**

1. User starts a roleplay flow from chat: "Let's do a market scenario."
2. AI: "Sei in un mercato di strada a Palermo. Cerchi della frutta, ma non sai dove andare. Puoi andare a destra, a sinistra, o fermarti a chiedere."
3. AI offers inline actions: `[go right]` `[go left]` `[ask someone]`
4. User types: "Scusi, dov'è la frutta più fresca?"
5. AI advances the world: "Il venditore sorride: 'In fondo a destra.' Vedi un banco molto affollato e uno quasi vuoto. Che fai?"
6. User continues by choosing, asking, negotiating, or reacting in freeform language.
7. AI keeps the scene moving while correcting lightly and surfacing useful phrases.
8. When the user completes the interaction, the AI gives a short recap: what they accomplished, useful expressions, and one stronger native phrasing.

---

## 3. Feature Phase III: Digest Integration (Contextual Immersion)

*Linking content consumption to active production.*

### **3.1 Functional Requirements**

* **Deep Link Entry:** Add a "Discuss with L2" button at the bottom of every Daily Digest card.
* **Context Injection:** The chat session must initialize with the *full text* or *summary* of the specific Digest article.
* **Contrarian Persona:** The AI should arguably take a stance *opposite* to the user or the article to provoke discussion (configurable).

### **3.2 UI/UX Details**

* **Visual Anchor:** A small "pinned" reference to the article appears at the top of the chat (e.g., "Topic: Smart Working").
* **Smart Prompts:** The AI's first message is *never* "Hello." It is a specific question about the text.
* *Example:* "Marta was pretty harsh about remote work. Do you agree with her?"



### **3.3 Logic Flow**

1. User finishes reading "The Rain in Rome."
2. User taps "Discuss."
3. App switches to Chat Tab.
4. AI initializes: "That article was nostalgic. Do you prefer rain or sun?"

---

## 4. Feature Phase IV: AI Practice Session (The Retention Loop)

*The most complex integration: SRS (Spaced Repetition System) meets GenAI.*

### **4.1 Functional Requirements**

* **Term Retrieval:** System queries the backend for:
* 3 terms marked `status: due_review`.
* 2 terms marked `status: new`.


* **Stealth Injection:** The AI must validly use these terms in the conversation *or* prompt the user to use them.
* **Evaluation Engine:**
* Did the user use the term correctly? (Context + Grammar).
* If Yes -> API call to Backend to increment SRS interval.
* If No -> API call to mark as "Hard".



### **4.2 UI/UX Details**

* **Target Cards:** A small widget at the top of the chat shows the 5 terms (e.g., `stanco`, `almeno`, `pioggia`).
* **Success State:** When a user uses a term correctly, the specific term in the widget turns **Green** + Haptic vibration.
* **Session Report:**
* When all 5 terms are used, the chat pauses.
* **Modal appears:** "Session Complete. +50 XP. 3 Words Mastered."



### **4.3 Logic Flow**

1. User selects "AI Practice" bubble.
2. AI: "Let's practice. Tell me about your week using: *stanco* (tired)."
3. User: "Sono molto stanco."
4. UI: "stanco" turns green.
5. AI: "I get it. Do you hope it gets better? Use: *spero*."
