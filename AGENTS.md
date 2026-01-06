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
    - **Term Selection Algorithm** (converges over 10-20 sessions):
      - **Session Cooldown**: Terms reviewed in last 12 hours are excluded to prevent repetition.
      - **Pool Distribution**:
        - 40% Overdue: Terms due for review based on SRS intervals
        - 20% Fresh Adds: Level 0 terms added in last 48 hours (prioritizes digest terms)
        - 20% Bridge: Terms appearing in context of other selected terms
        - 10% Stale New: Older level 0 terms
        - 10% Backfill: Priority-based fill from remaining pool
      - **Smart Allocation**: Uses Math.floor() + backfill to ensure full sessions (5 or 10 terms exactly).
    - **Dual-Task Loop**: Every term is tested twice—first via **Context Inference** (infer meaning from a sentence) then **Sentence Scramble** (reconstruct the context).
    - **Context Inference Task**:
      - Displays sentence with blurred term + **sentence translation** underneath (so learner can infer from meaning).
      - **Show Options**: Reveals 4 multiple choice answers (1 correct + 3 AI-generated distractors). Options are pre-generated via Gemini 2.0 Flash Lite before session starts.
      - **Visual Hierarchy**: "Show Options" button uses ghost/secondary styling (muted, smaller) with info icon (ⓘ). Native tooltip on hover explains: "Using hints won't count toward leveling up". "Reveal Term" is the prominent primary action.
      - **Reveal Term**: Direct reveal with self-grading ("Knew It" vs "Didn't Know").
      - Using "Show Options" counts as peeked (blocks promotion).
    - **Scoring & Promotion**:
      - **Promotion (Level Up)**: A term only levels up if **both** tasks in a session are completed successfully without peeking.
      - **Peeking Penalty**: Clicking **"Show Options"** or making wrong selection flags the term as "tough" and **blocks promotion** for that session.
      - **Self-Grading**: In Inference tasks, clicking **"Reveal Term"** shows the hidden word and requires the user to self-grade. A "Knew It" grade after reveal *can* still allow promotion if no options were shown.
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
  - **TTS (Text-to-Speech)**: Gemini-powered pronunciation. Feature flagged via `FEATURES.TTS_ENABLED`.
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
142.   - **Introduction Walkthrough**: Premium, multi-step interactive modal shown once after onboarding.
143.     - **Slides**: Navigation hub, Add Term feature, Practice mode, Daily Digest, and a "Ready" completion screen.
144.     - **UX/UI**: Consistent with 2025 design trends.
145.       - **Glassmorphism**: Translucent backdrop with high-blur contrast.
146.       - **Design Tokens**: Uses app's primary palette (no generic rainbow gradients).
147.       - **Snappy Transitions**: Fast, 150ms tween transitions for an instant, responsive feel between slides.
148.       - **Gestures**: Drag-to-dismiss and horizontal swipe navigation using `framer-motion`.
149.       - **Branding**: Completion slide features the "L2" typography logo.
150.     - **Integration**:
151.       - **Persistence**: Tracks `introWalkthroughStatus` ('completed' | 'skipped') in `users/{uid}` profile to ensure single-time appearance.
152.       - **Portal**: Renders at `document.body` via `createPortal` for absolute layout control and z-index priority (`z-[300]`).
153.       - **Responsive**: Full-screen layout on mobile (`bg-background`) with fixed-height centered modal on desktop (`600px`).
  - **Daily Digest**: AI-generated reading content personalized to user profile (`/feed`).
    - **Graded Realism + Content Entropy System** (Project RealTalk):
      - **Philosophy**: Content feels like real digital artifacts (WhatsApp, Slack, Tweet), not textbook stories. 6 dimensions of entropy ensure unpredictable variety.
      - **Director Layer** (`content-director.ts`): Selects scenario with entropy BEFORE calling LLM.
      - **Single Source of Truth** (`content-pipeline.ts`): All generation behavior in one config.
    - **6 Entropy Dimensions**:
      1. **Topic Exploration (20%)**: Adjacent topics for discovery (150 curated topics in `adjacent-topics.ts`).
      2. **Angle Directive**: Meta-instructions like `zoom_micro`, `compare`, `origin_story`, `misconception`.
      3. **Take (Stance)**: Persona-biased perspectives (Contrarian, Nostalgic, Futurist, Provocateur, etc.).
      4. **Tone (Emotional)**: Persona-biased coloring (Sarcastic, Enthusiastic, Dry, Raw/profane, etc.).
      5. **Length Jitter**: ±20% variance on target word count.
      6. **Vocabulary Seeding**: Hot (recent) + Cold (stale) terms injected naturally.
    - **Vocabulary Seeding Strategy** (`vocabulary-seeder.ts`):
      - **Hot Pool (60%)**: Terms reviewed in last 3 days (reinforcement).
      - **Cold Pool (40%)**: Terms not reviewed in 7+ days (retrieval).
      - Variable count per medium (1-4 terms).
    - **Content Dimensions**:
      - **Mediums**: WhatsApp, Work Chat, Tweet, Email, Voice Note, Fridge Note, Blog Post.
      - **Speech Acts**: Apology, Request, Complaint, Excuse, Invitation, Refusal, etc.
      - **Grime Matrix**: Linguistic constraints per level (fillers, grammar, typos allowed).
    - **Generated Content Fields**:
      - `hook`: English primer explaining the "social move" (💡 teaser on cards).
      - `medium`: Artifact type badge displayed on cards.
      - `stealables`: Native-sounding phrases with explanations.
      - `meta`: Entropy metadata (isExploration, angleDirective, take, tone, targetWordCount, vocabularySeeds).
    - **Content Generation**:
      - Uses Gemini 3 Flash Preview with Chain-of-Thought prompts.
      - **Voice Directives**: Combination of Angle + Take + Tone for unique flavor.
      - **Few-Shot Examples**: "Bad generic" vs "Good grime" examples injected per level.
      - **Streaming Generation**: Items appear one-by-one as they complete.
    - **Complexity Scaling**: Word count, sentence length, paragraph count adapt to proficiency (1-6).
    - **Three Reading Modes**:
      - **Sentence Mode**: Navigate sentence-by-sentence. Progress = 0% on first sentence.
      - **Paragraph Mode**: Navigate paragraph-by-paragraph.
      - **Article Mode**: Full scrollable article with "Mark as Complete" button.
    - **Reading Flow**: Start screen → Reading phase → End screen (🎉 completion).
    - **Business Rules**:
      - Max **10 items** generated per day (increased from 3).
      - Generation blocked if ≥5 unread items exist.
      - Stale content prompts for previous days' unread items.
    - **Collections**: `users/{uid}/digest` (content), `users/{uid}/digestLogs` (generation tracking).
    - **Config**: `src/constants/feed.ts` (FEED_CONFIG), `src/constants/content-pipeline.ts` (generation behavior), `src/constants/adjacent-topics.ts` (exploration topics).
  - **Interactive Selection & Smart Translation**:
    - **Context-Aware Meaning**: Uses Gemini 1.5 Flash to generate translations tailored to the specific context sentence.
    - **Smart Context Extraction**: `extractSentenceContext` algorithm pulls a window of +/- 5 words around the selection, strictly bounded by sentence punctuation (`. ! ? ;`) to provide clean, minimal context.
    - **Mobile Selection**: Implements a debounced `selectionchange` listener on `document` to reliably capture native mobile selections (long-press/handles) which standard `touchend` often misses.
    - **Race Condition Prevention**: Relies exclusively on the document-level listener; legacy `onMouseUp`/`onTouchEnd` handlers in sub-components were removed to ensure the smart context logic isn't overridden by full-paragraph context.
    - **Duplicate Detection**: 
      - **Case-Insensitive Lookup**: Uses Firestore `in` query to check for both the exact selection and its lowercase variant (e.g., "Senti" vs "senti").
      - **Atomic Updates**: If term exists, uses `arrayUnion` to add the new context/meaning to the existing `meanings` array without overwriting previous data.
      - **Context Deduplication**: Checks for existing `contextPhrase` before updating to prevent identical entries.
    - **UI/UX**: Bottom sheet pattern triggered by "Explain" button (🔍 magnifying glass icon). 
      - **Portal Rendering**: Uses `createPortal` to render at `document.body`, escaping parent stacking contexts to ensure proper z-index layering.
      - **Animations**: Sheet slides up from viewport bottom with `framer-motion` spring physics. Exit animation slides down smoothly (300ms delay before unmount).
      - **Drag-to-Dismiss**: Users can swipe down on the sheet to close (80px threshold or velocity-based).
      - **Z-Index**: Sheet at `z-[210]`, backdrop at `z-[200]`, trigger button at `z-[200]` - all above dock navigation (`z-50`).
      - **Responsive**: Full-width on mobile with safe-area padding for iPhone home bar, centered max-width (md:max-w-md) on desktop.
  - **Authentication \u0026 User Management**:
    - **Dual Auth Methods**: Supports both Google OAuth and email/password authentication.
    - **Sign Up with Email**: Creates account with email, password, and display name. Uses Firebase `createUserWithEmailAndPassword` + `updateProfile`.
    - **Sign In with Email**: Authentication via `signInWithEmailAndPassword`.
    - **Password Reset**: Email-based password reset flow via `sendPasswordResetEmail`.
    - **Google Sign-In**: One-click OAuth via `signInWithPopup` with Google provider.
    - **Premium Login UI**: Tabbed interface (Sign In / Sign Up) with:
      - Email/password input fields with icons
      - Password visibility toggles (eye icon)
      - Confirm password field for sign-up
      - "Forgot Password?" link with dedicated reset flow
      - Form validation (email format, password strength, confirmation matching)
      - Firebase error handling with user-friendly messages
      - Loading states and disabled form submission during auth
      - Visual separator ("or continue with") between email and Google auth
    - **Email Verification** (Feature Flagged via `FEATURES.EMAIL_VERIFICATION_REQUIRED`):
      - **Automatic Email Sending**: After signup with email/password, Firebase sends a verification link automatically.
      - **Verification Screen** (`/verify-email`): Custom page guiding users to check inbox, resend verification, and verify.
      - **Access Control**: `ProtectedRoute` component blocks unverified users from accessing protected pages.
      - **Verification Check**: "I've Verified My Email" button reloads Firebase user and checks `emailVerified` status.
      - **Resend Functionality**: Users can resend verification email via `sendEmailVerification`.
    - **Auth Context** (`auth-context.tsx`): Provides `signInWithGoogle`, `signUpWithEmail`, `signInWithEmail`, `sendPasswordReset`, `resendVerificationEmail`, and `logout` methods.
    - **Protected Routes**: `ProtectedRoute` wrapper enforces authentication and email verification. Redirects to `/login` if not authenticated, `/verify-email` if email not verified (when feature enabled), and allows access to `/` when both checks pass.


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
- **Practice System Config**: All practice-related constants are centralized in `src/constants/practice-config.ts`:
  - Session sizes, pool weights, cooldown hours, fresh window, SRS intervals.
  - Single source of truth for easy configuration.

### 4. File Structure
- `src/app`: Routes.
- `src/components`: Reusable UI & Logical components.
- `src/lib`: Utilities (firebase init, gemini client).
- `src/types`: Shared TypeScript interfaces (`Term`).

### 5. Feature Flags
- `src/constants/features.ts`: Central location for toggling experimental or optional features.
  - `TTS_ENABLED`: Controls visibility and functionality of Text-to-Speech pronunciation.
  - `WIDE_EVENTS_ENABLED`: Controls wide event logging (dev-only by default).
  - `EMAIL_VERIFICATION_REQUIRED`: Controls whether email verification is enforced for email/password signups. When `true`, users must verify email before accessing the app. When `false`, users can access immediately after signup.

### 6. Wide Event Logging
- **Location**: `src/lib/wide-events/`
- **Purpose**: High-dimensional event logging for debugging user flows. Follows the "one event per unit of work" philosophy.
- **When to Use**: Instrument key user interactions—NOT every function call. Good targets:
  - Content generation/reading completion
  - Practice session completion
  - Term CRUD operations
  - AI/LLM calls with timing
- **Usage Pattern**:
  ```typescript
  import { createWideEvent } from "@/lib/wide-events";
  
  // In your function:
  const event = createWideEvent('event_type')
      .setUser(uid)
      .set('context.field', value)
      .startTiming('phase_name');
  // ... do work ...
  event.endTiming('phase_name')
      .success() // or .failure(error)
      .emit();
  ```
- **Event Types**: `content_generation`, `content_read_start`, `content_read_complete`, `practice_session_start`, `practice_session_complete`, `term_add`, `term_update`, `term_delete`, `translation_request`.
- **Output Location**:
  - **Client components** (`"use client"`) → Browser console
  - **Server actions/API routes** → Terminal running `npm run dev`
- **Production**: Automatically disabled (`WIDE_EVENTS_ENABLED` is false when `NODE_ENV !== 'development'`).

## Known Issues / History
- **Vanishing Dialogs**: Native `window.confirm` interacts poorly with some React/Touch events. Always use controlled Shadcn `AlertDialog` components.
- **Swipe Click-Through**: Swiping a card can trigger the `onClick` navigation. Use a `useRef` based lock (`isDragging`) to prevent this.
- **Gemini Response**: The `response.text` is a getter/property in the installed SDK version, not a function.
- **TTS Loop/Slowness**: Resolved by implementing request ID tracking and in-memory caching. Single-word vs phrase prompts specifically tuned to prevent "INVALID_ARGUMENT" from Gemini TTS model.
- **Terminal Cursor Alignment**: Custom terminal cursor in `/game` uses a hidden absolute input overlaid on a visual text container to ensure the blinker always hugs the text correctly.
- **Strict Mode Side Effects**: Boot sequence in `/game` uses a `useRef` guard to prevent double-initialization in React Strict Mode dev environment.
- **Search "Reload Effect" Glitch**: Fixed by implementing explicit `isLoading` state (separate from initial mounting) and keeping a client-side cache of terms to prevent the list from clearing and re-rendering when the query changes.
- **Walkthrough Transition Delay**: Fixed potential sluggishness by replacing spring animations with 150ms tween eases for instant-feeling tab switches.
- **Modal Shadow Artifacts**: Prevented edge bleeding on rounded corners by using `overflow-hidden` and removing excessive shadows from overlapping elements.

## Rules for Agents
1.  **Aesthetics First**: If the user asks for a UI change, prioritize visual polish (animations, spacing, colors).
2.  **Verify**: Always verify complex interactions (like Swipe) with a Plan -> Execute -> Browser Test loop.
3.  **Refactor**: If a component grows too large (like `TermList`), suggest splitting (e.g., extract `FetchLogic` hook).
4.  **Introduction Walkthrough**: If the user asks for changes to the onboarding walkthrough, prioritize the "premium" feel, snappy transitions, and consistent branding.
