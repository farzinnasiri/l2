# AGENTS.md

> **Purpose**: Guide AI agents to understand and modify this codebase effectively.
> The code is the ultimate source of truth—this file points you in the right direction.

---

## Quick Reference

| What | Where |
|------|-------|
| App routes | `src/app/` |
| UI components | `src/components/` |
| Shadcn primitives | `src/components/ui/` |
| Core logic | `src/lib/` |
| Type definitions | `src/types/` |
| Config & constants | `src/constants/` |
| Feature flags | `src/constants/features.ts` |
| Custom hooks | `src/hooks/` |

---

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4, Shadcn/UI (Radix Primitives)
- **Backend**: Convex
- **Auth**: Clerk
- **AI**: LangChain/OpenAI
- **Animations**: `framer-motion` for gestures and transitions

### Commands
```bash
npm install          # Install dependencies
npm run dev          # Dev server (localhost:3000)
npm run lint         # ESLint
npm run build        # Production build
npx convex dev       # Convex dev sync/type generation
```

---

## App Routes

| Route | Purpose | Key Files |
|-------|---------|-----------|
| `/` | Main dashboard (term library) | `src/app/page.tsx`, `src/components/term-list.tsx` |
| `/feed` | Daily Digest reading | `src/app/feed/page.tsx`, `src/components/digest/` |
| `/practice` | Practice sessions | `src/app/practice/page.tsx`, `src/components/practice/` |
| `/chat` | AI Chat interface | `src/app/chat/page.tsx`, `src/components/chat/` |
| `/game` | Terminal text adventure | `src/app/game/page.tsx` |
| `/login` | Auth (sign in/up) | `src/app/login/page.tsx` |
| `/verify-email` | Email verification | `src/app/verify-email/page.tsx` |
| `/onboarding` | New user profile setup | `src/app/onboarding/page.tsx`, `src/components/onboarding/` |
| `/term/[id]` | Term detail view | `src/app/term/[id]/page.tsx` |

---

## Data Models

### Term (`src/types/index.ts`)
```typescript
interface Term {
    id: string;
    uid: string;
    term: string;
    meanings: TermMeaning[];  // Array of translations with context
    notes?: string;
    favorite?: boolean;
    status: number;           // 0-4 (SRS level)
    reviewCount: number;
    lastReviewedAt: number | null;
    createdAt: number;
    updatedAt: number;
}

interface TermMeaning {
    translation: string;
    grammaticalContext?: string;
    contextPhrase?: string;
    contextTranslation?: string;
}
```
**Table**: `terms` with `userId` + `language`

### ContentItem (`src/types/content.ts`)
```typescript
interface ContentItem {
    id: string;
    uid: string;
    title: string;
    topic: string;
    paragraphs: ContentParagraph[];
    hook?: string;              // English primer (e.g., "How to apologize without losing face")
    medium?: string;            // Artifact type (whatsapp, work_chat, tweet, etc.)
    stealables?: StealablePhrase[];  // Native-sounding phrases to learn
    meta?: { ... };             // Entropy metadata
    status: ContentStatus;      // 'unread' | 'in_progress' | 'complete'
    readProgress: number;
    generatedForDate: string;   // "YYYY-MM-DD"
    // ... timestamps
}
```
**Table**: `digestItems` with `userId`

### UserProfile (`src/types/user.ts`)
```typescript
interface UserProfile {
    displayName: string;
    birthYear: number;
    targetLanguage: string;     // 'it', 'de', 'es' (expandable)
    proficiency: number;        // 1-6
    domains: string[];          // e.g., ['tech_software', 'food_dining']
    persona: number;            // 1-5
    missions: number[];         // 1-5
    onboardingStatus: 'completed' | 'pending';
    introWalkthroughStatus?: 'completed' | 'skipped' | null;
}
```
**Table**: `users`

### ChatMessage (`src/types/chat.ts`)
```typescript
interface ChatMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    createdAt: Date;
}
```
**Tables**: `chatSessions`, `chatMessages`

---

## Context Providers

The app uses several React Context providers. Most wrap the app in `src/app/layout.tsx`:

| Provider | File | Purpose |
|----------|------|---------|
| `AuthProvider` | `src/components/auth-context.tsx` | Clerk auth compatibility wrapper |
| `LanguageProvider` | `src/components/language-context.tsx` | Current target language |
| `ContentProvider` | `src/components/content-context.tsx` | Daily digest state, generation triggers |
| `FilterProvider` | `src/components/filter-context.tsx` | Term list sorting/filtering |
| `OnboardingProvider` | `src/components/onboarding-provider.tsx` | Onboarding flow state |
| `WalkthroughProvider` | `src/components/walkthrough-provider.tsx` | Intro walkthrough state |
| `TTSProvider` | `src/components/tts-context.tsx` | Text-to-speech playback |

---

## Core Logic Files

### Term Management
- `src/lib/ai-service.ts` — AI translation, meaning suggestions, transcription
- `src/components/add-term-modal.tsx` — Add term UI + logic
- `src/components/term-list.tsx` — Main term list with caching, pagination, search
- `convex/terms.ts` — Term persistence, duplicate checks, and SRS review writes

### Practice System
- `convex/practice.ts` — Authenticated practice session term selection and cooldown eligibility
- `src/lib/practice-logic.ts` — Practice task types and task generation helpers
- `src/constants/practice-config.ts` — Frontend mirror of Convex practice mode names
- `src/components/practice/` — Practice UI (Minimal Modern Noir carousel)
- `convex/terms.ts` — Final SRS outcome application (`recordPracticeResult`)

**Practice Modes**:
1. **Smart**: Balanced SRS algorithm (Pools: 40% overdue, 20% fresh, 20% bridge, 10% stale new, 10% backfill)
2. **Newest**: Focuses on the most recently added terms (Level 0 and Level 1)
3. **Hardest**: Targets terms with high review counts but low SRS status
4. **Random**: Pure shuffle across the entire library (respects 12h cooldown)

**Session Configuration**:
- **Duration**: Short (5 terms / 10 tasks) or Long (10 terms / 20 tasks)
- **Cooldown**: 12-hour window owned by `convex/practice.ts` to prevent immediate repetition
- **Task Types**: `context-inference` and `sentence-scramble` (2 tasks per term)
### Daily Digest / Content Generation
- `src/lib/content-service.ts` — CRUD operations, generation orchestration
- `src/lib/content-generation.ts` — Story-first 3-pass chain (idea → storyteller → tutor/polisher)
- `src/lib/vocabulary-seeder.ts` — currently disabled placeholder; Convex owns term reads
- `src/constants/feed.ts` — Feed configuration (limits, complexity by level)
- `src/constants/story-pipeline.ts` — Story length configs, pass temperatures, and prompt-agent settings
- `src/constants/story-language-instructions.ts` — Per-language tutor instruction sets (it/de/es)
- `src/constants/adjacent-topics.ts` — 150 exploration topics
- `convex/digest.ts` — Digest listing, generation eligibility, generated-item persistence, and generation logs

**Generation Notes**:
- Uses a 3-pass system:
  1. Non-deterministic idea generation (topic + premise + conflict + ending style)
  2. Story draft generation (quality-first storytelling, no learner simplification yet)
  3. Tutor polishing (level adaptation, native flow cleanup, translations/sentence alignment)
- Story output is currently storytelling-only with 3 configurations: `short`, `medium`, `long`.
- Prompt architecture:
  - Pass 2 (Storyteller): shared main storytelling prompt body only
  - Pass 3 (Tutor/Polisher): shared tutor prompt + appended language-specific instruction set
- Seed salt is user-specific (uid) and offset by previous daily count to avoid repeat combos.
- User profile signals are split by pass:
  - Pass 1: interests/domains + exploration
  - Pass 2: persona voice + story length
  - Pass 3: proficiency constraints + vocabulary seed injection + language-specific realism constraints
- Convex owns durable generation limits and log updates; `FEED_CONFIG` still controls UI labels and generation prompt complexity.

### Authentication
- `src/components/auth-context.tsx` — All auth methods
- `src/components/protected-route.tsx` — Route protection wrapper

### Local Test Users

Use these Clerk test users for local browser testing and agent-driven QA. Both
have completed onboarding and have seeded Convex terms for practice/feed work.

| User | Email | Language | Notes |
|------|-------|----------|-------|
| Bach Hahn | `bachhahn+clerk_test@example.com` | Italian (`it`) | 15 seeded terms |
| Marco Rubio | `marcorubio+clerk_test@example.com` | German (`de`) | 15 seeded terms |

Do not commit test-user passwords to this file or any tracked source file. The
shared local password should come from a local secret such as
`L2_TEST_USER_PASSWORD` in `.env.local`, or from the project owner.

Clerk development test emails use the `+clerk_test` suffix. If a verification
code is requested in local development, use Clerk's fixed test code `424242`.
For automated browser sessions, prefer Clerk Agent Tasks or Clerk testing
helpers over adding an app-level auth bypass.

**Clerk Agent Tasks**: Clerk's beta Agent Tasks API can create a short-lived
URL that signs an automated agent into the app on behalf of an existing user and
then redirects to the requested app URL. This is the preferred future direction
for local agent testing because it exercises real Clerk sessions without
teaching application code how to bypass authentication.

### Text-to-Speech (TTS)
- `src/components/tts-context.tsx` — TTS state management and playback
- `src/app/tts-actions.ts` — OpenAI speech generation
- `src/lib/tts-config.ts` — Voice configuration (2 voices: Female 1, Male 1)
- `src/lib/tts-cache.ts` — IndexedDB cache with 3-day TTL
- `src/components/tts-play-button.tsx` — Reusable play button component

**TTS Integration Points**:
- Term cards and detail pages
- Daily Digest content reader (Sentence, Paragraph, Article views)
- Settings dialog for voice/speed selection

**Voice Mapping**:
- Female 1: `TTS_FEMALE_VOICE`
- Male 1: `TTS_MALE_VOICE`

### AI Chat Experience
- `src/lib/chat-service.ts` — Core AI logic, prompt building, history management
- `src/types/chat.ts` — Chat-specific type definitions
- `src/constants/chat-config.ts` — Chat model and behavior configuration
- `src/components/chat/` — Chat UI components (MessageList, ChatInput, etc.)
- `convex/chat.ts` — Chat sessions, message history, and turn-count persistence

**Key Patterns**:
- **History Management**: Uses a `RollingWindowStrategy` (configurable limit) to manage context window.
- **Turn Persistence**: Normal chat send flow should use `beginTurn` and `completeTurn`; avoid manually pairing low-level message writes with separate turn-count updates.
- **System Prompts**: Templates powered by user context (persona, proficiency, domains).
- **Hybrid Input**: Unified bar for text (`Shift+Enter` for newline) and audio (hold-to-record).
- **Audio Feedback**: Live waveform visualization during recording.

---

## Feature Flags

Located in `src/constants/features.ts`:

```typescript
export const FEATURES = {
    TTS_ENABLED: true,                               // Text-to-speech
    WIDE_EVENTS_ENABLED: process.env.NODE_ENV === 'development',  // Debug logging
    EMAIL_VERIFICATION_REQUIRED: false,              // Clerk handles verification policy
}
```

**To add a new flag**: Add to this object, import where needed.

---

## UI/UX Conventions

### Styling
- Use `src/components/ui/` (Shadcn) for base elements
- Theme: System/Dark/Light via `next-themes`
- Aesthetic: "Premium" feel — glassmorphism, subtle borders, smooth transitions
- Dark mode: Use `bg-card` for overlaying elements (not transparent backgrounds)

### SRS Level Colors
Source of truth: `levelConfig` in `src/components/level-progress-ring.tsx`

| Level | Name | Color |
|-------|------|-------|
| 0 | Slate | `#94a3b8` |
| 1 | Orange | `#f97316` |
| 2 | Gold | `#eab308` |
| 3 | Teal | `#14b8a6` |
| 4 | Emerald | `#15803d` |

### Interaction Patterns
- **Swipe actions**: Use `framer-motion` — delete is immediate (no confirmation)
- **Dialogs**: Use `DeleteAlertDialog` for destructive actions in full-page views
- **Tabs**: Sliding pill pattern with `framer-motion` layout animations
- **Bottom sheets**: Portal-rendered at `document.body` with drag-to-dismiss
- **Hybrid Chat Input**: Unified bar where the record button transforms into a send button when text is present. Supports tap-to-send and long-press-to-record.

### Z-Index Hierarchy
- Dock navigation: `z-50`
- Selection popup trigger: `z-[200]`
- Bottom sheet backdrop: `z-[200]`
- Bottom sheet content: `z-[210]`
- Walkthrough modal: `z-[300]`

---

## Data & State Patterns

### Convex
- Tables and indexes live in `convex/schema.ts`
- Public queries/mutations live in `convex/users.ts`, `convex/terms.ts`, `convex/practice.ts`, `convex/digest.ts`, `convex/chat.ts`, and `convex/settings.ts`
- Client code should call Convex hooks/mutations and let Convex derive identity from Clerk auth

### Client-Side Caching
- Convex live queries are the source of truth for backend-backed state
- TTS uses IndexedDB cache (50 entries, 3-day TTL with LRU eviction)

---

## Wide Event Logging

**Location**: `src/lib/wide-events/`

High-dimensional event logging for debugging user flows. Development only.

```typescript
import { createWideEvent } from "@/lib/wide-events";

const event = createWideEvent('event_type')
    .setUser(uid)
    .set('context.field', value)
    .startTiming('phase_name');
// ... do work ...
event.endTiming('phase_name')
    .success()  // or .failure(error)
    .emit();
```

**Event types**: `content_generation`, `content_read_start`, `content_read_complete`, `practice_session_start`, `practice_session_complete`, `term_add`, `term_update`, `term_delete`, `translation_request`

**Output**: Browser console (client) or terminal (server actions)

---

## Server Actions

Located in `src/app/`:

| File | Purpose |
|------|---------|
| `actions.ts` | General actions (future use) |
| `tts-actions.ts` | Text-to-speech generation |
| `transcribe-actions.ts` | Audio transcription |

---

## Known Issues & Workarounds

| Issue | Solution |
|-------|----------|
| Vanishing dialogs | Use Shadcn `AlertDialog`, not `window.confirm` |
| Swipe click-through | Use `useRef` lock (`isDragging`) |
| Search "reload" flicker | Separate `isLoading` state + client-side cache |
| Modal shadow artifacts | `overflow-hidden` on rounded containers |
| React Strict Mode double-init | `useRef` guard for boot sequences |
| PWA accidental reload | `overscroll-behavior: none` in global CSS |

---

## Rules for Agents

1. **Aesthetics First**: UI changes must prioritize visual polish (animations, spacing, colors)
2. **Verify in Browser**: Complex interactions need Plan → Execute → Browser Test loop
3. **Single Source of Truth**: Check constants files before hardcoding values
4. **Update AGENTS.md**: When adding new patterns, conventions, or major features
5. **Feature Flags**: New experimental features should be flag-gated
6. **No Testing Required**: Manual testing only (no Jest/Playwright setup)

---

## Common Tasks

### Add a new feature flag
1. Add to `src/constants/features.ts`
2. Import and use: `if (FEATURES.MY_FLAG) { ... }`

### Add a new language
1. Languages are stored as `targetLanguage` in user profile ('it', 'de', 'es', etc.)
2. Terms are stored in the Convex `terms` table and partitioned by the `language` field
3. Update language selector if needed: `src/components/language-selector.tsx`

### Add a new reading mode
1. Add to `ReadingMode` type in `src/types/content.ts`
2. Update `FEED_CONFIG.readingModes` in `src/constants/feed.ts`
3. Implement UI in `src/components/digest/`

### Add a new medium (content artifact type)
1. Add to `MEDIUMS` in `src/constants/content-pipeline.ts`
2. Update `DOMAIN_TO_MEDIUM_MAP` for domain associations
3. Add prompt examples if needed for grime levels

### Add a new practice task type
1. Update `TaskType` in `src/lib/practice-logic.ts`
2. Add task generation logic in `generateTasks()`
3. Create UI component in `src/components/practice/`

### Change practice term selection
1. Update the authenticated selection query in `convex/practice.ts`
2. Keep final SRS writes in `convex/terms.ts` via `recordPracticeResult`
3. Do not reintroduce full-library term selection in React components

<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`npx convex ai-files install`.

<!-- convex-ai-end -->
