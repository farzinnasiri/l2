# Expo Migration Parity Checklist (`src/` vs `expo/src/`)

Audit of the original Next.js web app (`https://l2.localhost`, `src/`) against the Expo migration (`https://l2-expo.localhost`, `expo/src/`).

## Changes checked after the audit

- [x] **Home companion card** — The suggestions and invitation share a stable layout beside the face. At 1280×800, the suggestions card aligns with the original and clears the face. At 390×844, the label clears the face without horizontal overflow. At both widths, a pending invitation appeared and dismissal persisted after reloading.
- [x] **Focused composer** — At 1280×800, verified the Home writer focuses with a zero-width transparent input outline. Focus treatment belongs to the composer.
- [x] **External Speaking** — The handoff uses a full-screen form with one Back action, a collapsible prompt and validation before save. Chrome verified that the prompt copied to the clipboard and a valid result rendered in the saved transcript.
- [x] **Compact Home progress** — Chrome at 390×844 showed four named Everyday 1000 bands and Check in, Need help, and View plan on one row without overflow.

## Matched-state visual comparison

The source and behavior checks below cover individual changes. Visual verification uses the same development profile, saved content, appearance, and viewport in both apps.

| Surface | Compared in Chrome | Still to compare |
| --- | --- | --- |
| Home and header | Light and dark at 1280×800 and 390×844. Verified live Home L2 expression, Home input hint, Speaking entry, Today, Consistency, Settings (light + dark preview + Cancel), Explore All, and Your Progress desktop full-height sheets (including 2-column Language Level + Catch-up layout), plus proactive Schedule Review priority under Daily Mood and bare `/chat` redirect to `/home`. | Live multi-user push delivery on production origin. |
| General Conversation | Conversation Focus (in-place attached Reading reader + passage selection, automatic focused opening/lease retry, footer selected title persistence, focus-derived keyboard/pronunciation language), Production Assistance draft invalidation & disabled template slots, composer attachment partial-failure/overflow handling, dictation error/empty handling, reply bubble stagger/cues, and native phrase-selection sheet. | Live device dictation & native gesture feel. |
| Learn with L2 | Same saved lesson in Light and Dark at 1280×800 and 390×844, plus 2-column desktop Italian essentials setup, template hint evidence recording, exit-pause wiring on header/Back, and editable Guided-to-Roleplay handoff. | Live device keyboard/back feel. |
| Coach mode entry | Learn with L2, Roleplay, Describe a Scene, and Reading Lab choosers and setup flows at 1280×800 and 390×844; verified Reading Lab Surprise Me waits on the review step instead of auto-generating. | None on web. |
| Readings and Library | Feed (Bookmarks pill fits at 1280×800), full-screen Reader (dock cleanly hidden, active sentence scroll-following, shared TTS cache key, Ask L2 / Discuss with L2 auto-send, resolved-term pronunciation, HTML `lang`), Import draft survival across dismissal + retry, Library (persisted search/sort, Learning tint), and Term Detail reactive hydration + Enter submit + delete-to-Library. | Native camera/photo/PDF pickers on devices. |
| Practice and Examination | Practice setup clears the dock within 2px of Next at 1280×800 and 390×844; checkpoint preservation & stale-launch guard, multi-character keyboard retention, speech lookahead, Coach outcome expression & telemetry. Examination desktop/mobile heading alignment matches Next, no modal viewport focus ring, initial question focus, `lang="it"`, seekable Speaking preview, interrupted-take discard on backgrounding, `beforeunload` guard, legacy clock migration, and multi-open Review disclosures. | Native microphone/background audio interruption on physical devices. |
| Life | Episode landing verified at 1280×800 and 390×844; audio stops on tab hide/backgrounding with error & interruption messages surfaced; native renderer restores clock, locked-trattoria cue, toolbar indicator, outcome line, and ringing phone cue. | Native device touch/audio run. |
| Settings | Profile, Theme (light/dark preview + Cancel restore), Voice/Audio Cache, Language switching (stays on workspace), missing Coach Schedule recovery, draft-gated reminder enrollment, and visible save confirmations verified. | Native device notification enrollment. |
| Plan and Catch-up | Planning conversation, web date picker + save confirmation, commitment link cleanup, Today → Catch-up Journey dialog entry, Today activity & full-day completion feedback, Add Time in-flight save guard + keeping Today open, and web time picker verified. | None on web. |
| Roleplay, Scene, Reading Lab, Speaking | Roleplay situation context binding, NPC prompt anchor, direct Retry Task, review reply explanation & landing/pace cues; Describe a Scene desktop main canvas preserved until scrolled past + wind-down quick actions; Reading Lab `onExit` reflection exit, focus-mode discussion dock, generation stages & `readingLabSessionId`; Live Speaking teardown/WebRTC error recovery, startup phases, captions & native meter fallback; External Speaking select-all fallback & field error clearing. | Live WebRTC call audio & native RTP meter on physical devices. |
| Account and onboarding | Signed-out routing, `redirect_url` support, native SSO cold-start persistence, explicit Coach Persona requirement, non-blocking policy gate, 2.4s Commitment cycle + opening mute + preload, progressive Getting Ready reveals, Android `/life`/`/plan`/`/catch-up` intent filters, and web SW route caching. | Google OAuth live round trip. |
| Native iOS and Android | Clean `expo check`, `expo install --check`, iOS & Android Hermes bundle exports (zero Partners traces). | Runtime verification on physical/simulated iOS & Android devices (local host lacks Xcode/Android SDK and T3 device access is disabled). |

## Audit Scope & Verification Method

- **Matched state:** Signed-in Clerk development profile (`test1+clerk_test@example.com`, Italian, A2, `0/4` Today, `26%` Battery, `6` unread Inbox, `5` unread Readings), used for the initial read-only comparison at desktop (`1280×800`) and mobile (`390×844`) viewports. Later browser checks used the development profile for session writes and restored its saved theme after comparison.
- **Verification tags:**
  - `[browser-verified]` — Confirmed directly in both live apps via DOM, geometry (`getBoundingClientRect`), ARIA, computed styles, and read-only interactions.
  - `[source-only]` — Confirmed by comparing `src/` and `expo/src/` implementation (used for write flows, active structured sessions, onboarding/auth, dark-mode token sync, and audio/gesture internals).
  - `[platform-unverified]` — Requires native iOS/Android runtime, microphone/camera hardware, or signed-out session verification not exercisable in this web audit.
- **Screenshots:** Local Chrome captured both apps after the T3 browser returned no screenshot frames. The later captures matched profile, viewport, theme and loaded data.
- **Priority tags:** `P0` = broken flow / dead-end / data-loss / functional bug; `P1` = major UX, navigation, or architectural contract gap; `P2` = visual, geometry, copy, a11y, motion, or sound polish.

---

## Route Inventory & Shell / Navigation / Theme / Sound

- [x] **Practice navigation** — The dock shows Home as current during Practice. Verified at 1280×800 that Home opens the welcome screen with a clean URL.
- [x] **Life** — Expo has the Italian episode at `/life`. The web apps share the game view, artwork and episode controller. Native shares the controller and artwork with native audio, dictation and controls. In Chrome, both apps entered the market and opened L2 help.
- [x] **Term Detail dock** — Term Detail now includes the dock with Library selected. Verified by opening a Term from Library at 390×844.
- [x] **Floating Navigation Dock** — Home and Chat use a floating web dock with Hover, press scale and the shared tab sound policy. The matching spacer reserves composer clearance. Source checked.
- [x] **Browser theme** — Apply saved appearance and accent to the HTML root, align its color scheme with Expo, and bootstrap from the cached choice before paint. Verified the development profile’s green accent and light color scheme.
- [x] **Sheet dismissal** — Header utilities close Home progress when they open. In Chrome, Today → Add time kept one active dialog. Escape closed Add time first and then Today. At short desktop height, scrolling to the end of Home kept the progress entry above the dock and allowed a continued wheel gesture to open the sheet. Escape returned to Home.
- [x] **Dock Read label** — The dock now uses the original Read label and appends the unread count. Verified in the live Feed.
- [x] **Sound engine** — Web uses the original decoded-audio engine with Expo’s bundled URLs. Native reuses loaded players. Both follow the original semantic cue policy, including its single active playback and disabled interaction and navigation categories. Native playback remains in runtime validation.

---

## Home (Companion, Invitations, Starters, Explore All, Your Progress)

- [x] **Home session entry** — Direct Home entry uses the welcome screen. Opening a saved chat keeps its explicit URL and returning Home clears its session parameters. Verified both paths in the browser.
- [x] **Your progress content** — Inline Language Level and Everyday 1000 replace the generic stats. Verified both cards in the live Home sheet. The compact four-band treatment is tracked separately below.
- [x] **Planning invitation** — The Home entry opens Planning within the Coach workspace. The existing header and navigation dock stay visible.
- [x] **Composer handoff** — Desktop web keeps the writer mounted, measures its Home and Chat anchors, and animates between them. The face uses the companion flight. Live send and motion are covered by the runtime checks below.
- [x] **Home companion** — Web shares the original fine-pointer gaze. The existing Expo companion flight now lands in the Speaking or Production surface. Source checked.
- [x] **Home greeting and availability** — The greeting reveals by word and honors reduced motion. L2’s resting line comes from the shared Coach Access presentation.
- [x] **Explore all gloss** — Reading Lab includes the English gloss when the adapted title is in the Learning Language. Chrome confirmed Scrivi una lettura and its English gloss together.
- [x] **Mobile plan controls** — Chrome showed Check in, Need help and View plan on one row at 390×844.

---

## Today / Battery & Header Overlays

- [x] **Desktop Profile rail** — Verified the rail opens at the avatar’s 54px width with Current, readiness, and Next, then restores focus on Escape.
- [x] **Schedule preview** — Reuses the header morph and shows the seven-day strip, slot ranges, timezone, and a direct link to the coach schedule editor. Verified the desktop panel and focus return.
- [x] **Desktop Inbox and History panels** — Open from their right-aligned header controls. The Inbox omits the Schedule Review card. Verified panel geometry, dismissal and focus return for both.
- [x] **Conversation header** — Roleplay and limited Chat show turn counts. Planning and Catch-up have conversation labels. Eligible active General Conversation offers New conversation. Source checked.
- [x] **Today feedback** — The header uses the shared goal-completion trigger, stretch, tint and confirmation badge. The unfinished entry pulse is finite. Source checked.

---

## Composer & Adaptive Production Dock

- [x] **Composer image-only and clipboard input** — Pasting an image attaches it and enables Send with an empty draft. Browser verified through the send control. The live upload and AI reply still need a write test.
- [x] **Composer attachment menu anchor** — Web anchors the menu above the plus control, with the original file and focus guidance. Verified the menu and Escape focus return at 1280×800. Native uses the adaptive sheet.
- [x] **Coach composer special characters** — Web opens a compact popover with language label, Shift and Close, dismisses on outside press or Escape, and returns focus on explicit close. Verified open, close and keyboard focus return at 1280×800, and accent insertion at 390×844. Practice and Examination retain their own open checklist items.
- [x] **Template slot actions** — Restore Finish this part and show Try only when there are hints. Slot styling still needs a matched visual check.
- [x] **Adaptive Production Dock** — Active material focus supplies the target. Automatic draft checks use current-draft guards, pulse when an issue arrives and allow dismissing the result. Source checked.

---

## General Conversation, Conversation Focus & Session History

- [x] **Coach transcript selection** — General Conversation, Learn with L2, Roleplay and Scene use the shared Explain, Listen and Save actions. The original chat and Roleplay popovers omit Ask L2. Verified selection highlight, actions, and close in a saved General Conversation. Other session modes and native partial selection still need testing.
- [x] **Conversation Focus** — Phrases and Reading use the source labels, filtering, selected phrase tray and pinned footer. The shared Term Editor adds and selects a phrase in the flow. Source checked.
- [x] **Reply bubble motion** — The pending reply retains its identity while its measured height changes. Follow-up bubbles arrive with a stagger. Source checked.

---

## Structured Sessions

### Learn with L2 (Guided Learning)
- [x] **Guided Learning help evidence** — Pass the active Learning Target to draft help and record accepted templates, wording, corrections and revealed translations. Source and build checked.
- [x] **Guided-to-Roleplay handoff** — Take the structured Learning Target through Roleplay setup and replays. Source and build checked.
- [x] **Guided setup** — The chooser restores source icons and chevrons. Setup reuses profile-scoped context and shows the communication family icons.

### Roleplay
- [x] **Roleplay header and dock** — The Coach Home header carries the turn count. Private Coach and Read the situation use the existing Production Dock. Situation and Coach replies render Markdown. Source checked.
- [x] **Roleplay review** — The review puts scoring, expandable pace, and bookmark actions in the original card order. The face-led Coach entry sits above the read-only composer. Chrome verified scoring and pace expansion at both viewport sizes without horizontal overflow.

### Describe a Scene
- [x] **Desktop Scene Lens** — Wide layouts place the image and close control in the side rail. Narrow layouts use the floating shelf. Chrome verified collapse, restore, the full image dialog, and Escape at both viewport sizes.
- [x] **Scene actions and completion** — Quick actions live in the Production surface and Finish sits above it. Finish keeps the eligibility count and uses the quiet settling state before review. Retry, New scene, and Back to chat share the review card. Chrome verified Back to chat at both viewport sizes.

### Reading Lab
- [x] **Reading Lab reading and discussion** — Orientation lives in the conversation dock. The face leads discussion and focus mode hides the shared chrome. Chrome verified opening and closing orientation, discussion, and focus at both viewport sizes.

### Speak with L2 & External Speaking
- [x] **Speaking voice mapping checked against source** — Both clients map the profile’s male voice to `meridian` and the other profile voices to `gleam`. The shared Speaking model exposes those two voices.
- [x] **Live Speaking** — Remote audio level drives the face. Native background grace lasts 30 seconds. Finalization has a 20-second bound and returns to Chat after completion. The end control and allowance error match the source. Device and provider behavior remain in runtime validation.
- [x] **External Speaking tooltip** — The help control uses hover, focus and tap on web. Source checked.

---

## Readings / Feed / Reader

- [x] **Reader web selection** — Use the same settled selection handling and 24-word, 300-character limits as Coach. Selected words remain accented while the gloss is open. Source and build checked.
- [x] **Reader overlay** — Regular Reading opens over the Feed. Chrome at 390×844 verified that the Feed was inert while covered and that closing the Reader restored its scroll position and focus. Reading Lab keeps its separate entry.
- [x] **Reader selection action bar** — Web range selection opens a compact anchored action bar and expands for the explanation. Native retains the sheet and word-range controls. Source and build checked.
- [x] **Reader narration cache** — Narration prefetch and playback reuse the shared pronunciation cache. Source checked.
- [x] **Mobile Feed geometry** — The language control and Reading actions use the original compact sizes. The companion was repositioned and the extra Reading Lab entry button removed. Source checked.

---

## Library & Term Detail

- [x] **Library labeling** — Tabs expose explicit selected state and Term titles are level-three headings, verified at 390×844. Terms and meanings now wrap.
- [x] **Term Detail CTA and pagination** — The current Term Detail source already omits the duplicate CTA. Library pagination now uses icon controls with accessible labels.

---

## Practice & Examination (Assessment)

- [x] **Practice resume entry** — Regular Practice opens the mode chooser and companion. Saved progress appears as a resume action, and explicit launches still let learners choose what to do with a saved run. Verified the chooser and Resume Practice in the browser.
- [x] **Practice controls** — Audio Recall uses the anchored character keyboard. The web task uses one floating companion at both viewport sizes. Live Chrome opened recall feedback and confirmed that End session returns Home.
- [x] **Examination controls** — Writing uses the anchored keyboard. Saved report audio is seekable and Done sits beside the report information control. Source checked.

---

## Learning Plan, Catch-up & Add Time (Exposure)

- [x] **Planning workspace** — The in-app route uses the shared Coach header. The planning actions form a compact row above the transcript and the compact bubbles use the original accent and muted fills.
- [x] **Add time** — Web shares the original linear DurationDial. Native uses an accessible slider and stepper. The source icons, comprehension scale and eight-second undo feedback are wired. Source checked.
- [x] **Catch-up** — Both the in-app action and direct links open a compact dialog over Home. Chrome verified that Escape dismissed the direct link at both viewport sizes. Coach completion feeds the Today feedback in code.

---

## Settings

- [x] **Settings overlay and audio cache** — Settings opens over Home. Chrome confirmed the Voice tab and Clear Cache control through the mobile profile menu.
- [x] **Draft appearance and sound** — Settings sends draft choices through the shared app providers. The browser’s HTML theme updated immediately when changing the draft to Dark.

---

## Onboarding, Getting Ready & Signed-Out / Account Entry

- [x] **Commitment** — The opening expression cycle, spoken highlights, progress and animated seal are restored. Source checked.
- [x] **Birth year** — Expo already uses a year picker. The picker and both save paths now use the same year bounds as the original.
- [x] **Getting Ready** — Preparation stages the source artwork, preview content, introduction and celebration. Source checked.
- [x] **Native signed-out entry** — The native landing includes a language chooser and interactive teaching sample. Account route validation is tracked below.

---

## Platform-Specific & Unexercised Validation Required

- [x] **Home screenshot comparison** — Matched the signed-in profile and actual Light and Dark settings at 1280×800 and 390×844 in Chrome. Both clients fit the viewport. Desktop composer fields aligned within one pixel. The final mobile retest matched the original field’s 340×48 px bounds at (25, 629) and confirmed no inner focus outline.
- [x] **Coach browser writes** — Confirmed the same Home composer node survived the first send, Learn with L2 accepted a new turn and reached the review flow, Roleplay finished and opened a review with the Coach entry, and External Speaking copied the prompt and rendered the imported transcript. Reading Lab generated a reading, opened and exited reading focus, and reached Done and the reflection prompt.
- [x] **Describe a Scene review** — Chrome verified a generated scene image, opening the full viewer, collapsing and restoring the lens, passing the ten-turn finish threshold, and reaching the completion flow.
- **Deferred** — Live endpoint migration belongs to its separate branch.
- [ ] `P1` `[platform-unverified]` **iOS & Android native runtime** — Both bundles export successfully. The local machine lacks simulator tooling and T3 agent device access is disabled. Verify safe-area insets, keyboard avoidance (`KeyboardAvoidingView` / `automaticallyAdjustKeyboardInsets`), haptics/sound coexistence with TTS/recording (`setLearningAudioMode`), Android hardware Back handling, camera/photo/PDF Reading Import, native OAuth (`startSSOFlow`), and `@expo/ui` `Host`/`Switch` rendering on physical/simulated iOS and Android devices.
- [x] **Signed-out routes** — Confirmed the anonymous landing, the Login alias, Verify email returning to the landing, the OAuth callback without valid state returning to Sign in, and a development account signing in to Home.
- [x] **Fresh email signup and first-profile setup** — Clerk’s development testing flow verified the email code. At 390×844, the verified account completed the Learning Profile and Coach Schedule, signed Commitment, passed Getting Ready, and reached Home. Ordinary automated sign-up reaches Clerk’s human verification challenge.
- [ ] **Google OAuth round trip** — Requires an authorized Google account. The signed-out callback fallback was checked separately.
