# AGENTS.md

## Project Context
**L2** is a language learning application designed to help users learn new vocabulary with context. It uses a Spaced Repetition System (simplified "levels") to track progress.
- **Goal**: A personal, fast, and beautiful vocabulary manager.
- **Core Features**:
  - **Dashboard**: List of terms with levels.
  - **Add Term**: AI-powered auto-translation and context generation (Gemini). **Language Aware**: Automatically injects source language from context to ensure accurate suggestions (e.g., Italian vs English "locale").
  - **Practice**: Scientific review flow based on Spaced Repetition (SRS).
    - **Mode Selection**: Before starting, users choose between:
      - **Quick Session**: 5 terms (10 tasks, ~5 minutes)
      - **Standard Session**: 10 terms (20 tasks, ~10 minutes)
    - **Dual-Task Loop**: Every term is tested twice—first via **Context Inference** (infer meaning from a sentence) then **Sentence Scramble** (reconstruct the context).
    - **Scoring & Promotion**:
      - **Promotion (Level Up)**: A term only levels up if **both** tasks in a session are completed successfully without peeking.
      - **Peeking Penalty**: Clicking **"Peek Meaning"** reveals the translation but immediately flags the term as "tough" and **blocks promotion** for that session.
      - **Self-Grading**: In Inference tasks, clicking **"Reveal Term"** shows the hidden word and requires the user to self-grade ("Knew It" vs "Didn't Know"). A "Knew It" grade after reveal *can* still allow promotion if no other peeks occurred.
      - **Engagement Tracking**: `reviewCount` and `lastReviewedAt` are updated for every term encountered in a session, even if the user fails or peeks.
    - **Meaning Variety**: Intelligently selects different example sentences for the same term if available to prevent rote memorization. 
    - **Redacted UX**: Hidden terms in inference tasks use a "black bar" redacted aesthetic with a shimmer effect.
    - **Feedback Interstitials**: Detailed review screen after every task showing the term, its translation, and the full context phrase.
    - **Stable Layouts**: Flexbox containers are locked to full-width to prevent UI "jitter".
  - **Lazy Loading**: Term list uses buffered pagination (20 items/batch).
  - **Swipe to Delete**: Interaction pattern for quick management.
  - **Favorites**: Swipe right to star terms. Favorites shown in dedicated tab with gold star indicator.
  - **Tabs**: Smooth **Sliding Pill** interaction using `framer-motion` layout animations. 
  - **Flicker-Free Filters**: Optimized data fetching and state management (splitting `isLoading` from `isFetchingMore`) to prevent skeleton "flashes" when switching tabs or changing sort/search filters.
  - **Client-Side Search Cache**: Implements an `allItems` cache (persisted in component state for the session) to allow instantaneous search and sorting without frequent Firebase re-reads. Syncs automatically on update/delete.
  - **Tooltips & Accessibility**: Interactive buttons (like Sort) provide context-aware tooltips (e.g., "Oldest first" vs "Lowest level first") based on the active sort key.
  - **Level Indicators**: 
    - **Dashboard**: Circular `LevelProgressRing` with icons (Star, Zap, Activity, GraduationCap, Check). Fills 25% per level.
    - **Detail/Add**: Highly visual `LevelSlider` with progressive fill and color-shifting labels.
  - **TTS (Text-to-Speech)**: Gemini-powered pronunciation.
    - **Caching**: In-memory caching for repeat plays (50 entries).
    - **Optimized Prompts**: Specific prompts for single words vs. phrases for better pronunciation accuracy.
    - **Lifecycle Aware**: Automatically stops playback on navigation or tab switch.
    - **Concurrency Safe**: Handles rapid clicks without overlapping audio or race conditions.
  - **Floating Dock Navigation**: Persistent, glassmorphic bottom navigation using `framer-motion`. Transitions smoothly between Library, Chat, and Game modes.
  - **AI Chat**: Dedicated chat interface (`/chat`) built with Shadcn UI components. Foundation for future full AI integration.
  - **Terminal Game**: Retro terminal-style text adventure (`/game`) with system boot sequence and command-line interactions. Designed for practice in the target language.
  - **Onboarding & Personalization**: Multi-step flow to capture identity and learning goals.
    - **Metadata**: Stored in `users/{uid}`. Includes `birthYear`, `proficiency` (1-6), `domains`, `persona` (1-5), and `missions` (1-2 selection).
    - **AI Persona**: Users select a "voice" (e.g., The Insider, The Journalist) that dictates the tone and complexity of AI-generated content.
    - **Conversation Domains**: Users select up to 5 situations (e.g., Food, Work, Tech) that bias where examples and dialogues are drawn from. This grounding captures context without changing the curriculum.
    - **Settings Integration**: Profile summary is viewable via the "Profile" tab in Settings, with deep-linking back to onboarding for edits.
    - **Adaptive UI**: Settings tabs use a responsive hiding strategy (labels hidden on mobile) to maintain layout integrity.
  - **Daily Digest**: AI-generated reading content personalized to user profile (`/feed`).
    - **Content Generation**: 
      - Uses Gemini 3 Flash Preview to generate 3 daily content items based on user's proficiency, domains, and persona.
      - **Streaming Generation**: Items generated in parallel and appear one-by-one as they complete (not all at once).
      - **Real-time UI Updates**: Each item is saved and displayed immediately via callback as it's generated.
    - **Topic Diversity**: Random sampling (Fisher-Yates shuffle) ensures diverse topics across user's selected domains.
    - **Complexity Scaling**: Word count, sentence length, and paragraph count adapt to proficiency level (1-6).
    - **Three Reading Modes**:
      - **Sentence Mode**: Navigate sentence-by-sentence with prev/next buttons. Progress = 0% on first sentence, increments per sentence.
      - **Paragraph Mode**: Navigate paragraph-by-paragraph. Same navigation pattern as sentence mode.
      - **Article Mode**: Full scrollable article with "Mark as Complete" button. No incremental progress.
    - **Reading Flow**: Start screen → Reading phase → End screen (🎉 completion).
    - **Progress Tracking**: 0-based indexing (item 1 of 10 = 0%, item 2 = 10%, completed = 100%).
    - **Translation Toggle**: Inline translations available in all modes.
    - **State Management**: Global `ContentProvider` context for items, unread counts, and generation status.
    - **Navigation Badge**: 
      - Unread count badge on dock icon with color thresholds (blue < 4, orange < 9, red ≥ 9).
      - Orange ring appears when there's unacknowledged stale content.
      - Badge returns to normal blue after user dismisses stale prompt (persisted via localStorage).
    - **Stale Content Prompt**:
      - Dismissible via X button or "Continue Reading" button.
      - Dismissal state persisted in localStorage per-day (resets next day).
      - Badge color and generation block reason update when dismissed.
    - **Business Rules**:
      - Max 3 items generated per day (enforced even with force generation).
      - Generation blocked if ≥5 unread items exist.
      - Daily limit uses UTC timestamps with local timezone comparison.
      - Generation log accumulates counts instead of overwriting.
    - **Date Handling**:
      - **Storage**: UTC timestamps (`Timestamp.now()`) for all logs.
      - **Queries**: Converts local date to UTC range for accurate timezone-independent comparison.
      - **Content Items**: Use local date strings for `generatedForDate` field.
    - **Animations**: Smooth spring-based entrance animations for new items (no layout thrashing).
    - **Collections**: `users/{uid}/digest` (content items), `users/{uid}/digestLogs` (generation tracking).
    - **Config**: Centralized in `src/constants/feed.ts` (FEED_CONFIG).

## Tech Stack
- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4, Shadcn/UI (Radix Primitives)
- **Backend**: Firebase (Client SDK + Firestore)
- **AI**: @google/genai (Gemini Flash Lite)
- **State/Animations**: generic React state, `framer-motion` for gestures.

## Setup & Commands
- **Install**: `npm install`
- **Dev**: `npm run dev` (Runs on localhost:3000)
- **Deploy**: `firebase deploy --only hosting`
- **Lint**: `npm run lint`

## Codebase Conventions

### 1. UI & Styling
- **Components**: Use `src/components/ui` (Shadcn) for base elements.
- **Theme**: Supports System/Dark/Light via `next-themes`.
- **Aesthetics**: "Premium" feel. Use `glassmorphism`, subtle borders, and smooth transitions.
- **SRS Palette**: Source of truth is `levelConfig` in `level-progress-ring.tsx` or `level-slider.tsx`.
  - Level 0: Slate (#94a3b8)
  - Level 1: Orange (#f97316)
  - Level 2: Gold (#eab308)
  - Level 3: Teal (#14b8a6)
  - Level 4: Emerald (#15803d)
- **Dark Mode**: Avoid transparent backgrounds on stacked cards (composite color issues). Use `bg-card` for overlaying elements (like swipeable cards) to prevent "grey box" glitches.

### 2. Interaction Patterns
- **Swipe Actions**: Use `framer-motion` for generic swipe-to-reveal.
  - **Delete**: Action is **immediate** on click (no confirmation dialog required for swipe actions).
- **Dialogs**: Use `DeleteAlertDialog` (shared component) for critical destructive actions in full-page views (e.g., Term Detail).

### 3. Data & State
- **Firestore**: Use generic client-side SDK.
  - **Collections**: `users/{uid}/terms` (or dynamic collection name via `LanguageContext`).
  - **Pagination**: Use `startAfter` cursor-based pagination. Buffer size = 20.
  - **Search & Caching**: 
    - **Local Cache**: Uses a component-level `allItems` buffer and `lastCacheTime`.
    - **Syncing**: CUD operations (Create, Update, Delete) must call `updateCache` helper to keep the local view consistent with Firestore.
    - **Filtering**: Search queries filter against the local cache for immediate feedback; results are sorted client-side.
- **User Profile Updates**: Use `setDoc(..., { merge: true })` when updating profiles to preserve manual meta-fields like `createdAt`.

### 4. File Structure
- `src/app`: Routes.
- `src/components`: Reusable UI & Logical components.
- `src/lib`: Utilities (firebase init, gemini client).
- `src/types`: Shared TypeScript interfaces (`Term`).

## Known Issues / History
- **Vanishing Dialogs**: Native `window.confirm` interacts poorly with some React/Touch events. Always use controlled Shadcn `AlertDialog` components.
- **Swipe Click-Through**: Swiping a card can trigger the `onClick` navigation. Use a `useRef` based lock (`isDragging`) to prevent this.
- **Gemini Response**: The `response.text` is a getter/property in the installed SDK version, not a function.
- **TTS Loop/Slowness**: Resolved by implementing request ID tracking and in-memory caching. Single-word vs phrase prompts specifically tuned to prevent "INVALID_ARGUMENT" from Gemini TTS model.
- **Terminal Cursor Alignment**: Custom terminal cursor in `/game` uses a hidden absolute input overlaid on a visual text container to ensure the blinker always hugs the text correctly.
- **Strict Mode Side Effects**: Boot sequence in `/game` uses a `useRef` guard to prevent double-initialization in React Strict Mode dev environment.
- **Search "Reload Effect" Glitch**: Fixed by implementing explicit `isLoading` state (separate from initial mounting) and keeping a client-side cache of terms to prevent the list from clearing and re-rendering when the query changes.

## Roadmap / Future Context
- **Multi-language**: Foundation exists (`LanguageContext`), but verified fully only for switching collections.
- **Mobile**: PWA is configured (`next-pwa`). Ensure touch targets are large enough (44px+). The `LevelProgressRing` in term cards is sized at exactly 44px for optimal hit area.

## Rules for Agents
1.  **Aesthetics First**: If the user asks for a UI change, prioritize visual polish (animations, spacing, colors).
2.  **Verify**: Always verify complex interactions (like Swipe) with a Plan -> Execute -> Browser Test loop.
3.  **Refactor**: If a component grows too large (like `TermList`), suggest splitting (e.g., extract `FetchLogic` hook).
