# Independent code review — Claude Opus 5.5

**Parent review note:** This is the reviewer’s unedited result, including hypotheses and proposed changes. Its B5 assertion that the main chat lacks a log is contradicted by the installed `@shadcn/react/message-scroller` primitive, which supplies `role="log"`; actual announcements still need testing. Its B2 description of deletion applies to ordinary Terms; Everyday 1000 Terms are archived. Refer to the main audit for current caveats. The evidence requests in section D have not yet been performed.

I've finished the independent review. I read the source and the existing audit only: no browser, no live app, no code or audit files changed.

**Overall:** the audit holds up and most of its findings check out against the source. I found two places where it misdiagnoses the cause, and it misses several issues that are more serious than some it ranks P1. These are mainly keyboard bugs in nested controls, deleting Terms without confirmation, raw per-language colours on the main Send button, missing `lang` tags in a language-learning app, and the reason reduced motion fails across the app.

Labels: **[Fact]** = shown by source · **[Hyp]** = likely from source, needs runtime confirmation · **[Opinion]** = design judgement.

---

## A. Corrections to the audit

1. **Reading rename + Enter (audit P1 #6): the stated cause doesn't match the source.** In `reading-card.tsx:101-103`, `saveTitle` calls `e.stopPropagation()` before its first `await`. The card handler also returns early while editing (`:87`). So the input's Enter can't reach the card. The reader opening after Enter needs another explanation; see live check L1. The real bug is broader (finding B1).
2. **Reduced motion is now confirmed, not suspected.** The installed `framer-motion` sets `reducedMotion: "never"` by default (`node_modules/framer-motion/dist/es/context/MotionConfigContext.mjs:10`). Nothing in `src` uses `MotionConfig`. So `globals.css:354-363` does nothing to JS animations. 36 of the 89 files that use framer-motion have no reduced-motion handling at all.
3. **"Hover should not stick on touch" is mostly already handled.** Tailwind 4.3 only applies `hover:` on devices that support hover, and Motion's `whileHover` ignores touch. Drop it as a touch issue. The "restless surface" opinion still stands.
4. **Onboarding "old content faded almost completely" has a source cause.** `onboarding-page.tsx:494` uses `AnimatePresence mode="wait"`: a 220ms exit followed by a 220ms entry is about 440ms, over DESIGN's 300ms limit. Also, `exit` reads `direction` from an inline closure (`:498-500`). `custom` is set on the child but not on `AnimatePresence`, so the exiting step keeps the old direction. Backward steps can therefore exit as if moving forward, which DESIGN.md:361 forbids. **[Fact; how visible it is: Hyp]**
5. **The 40px mobile targets are system-wide, not one component.** `ICON_BUTTON` in `src/constants/ui.ts:9` is `size-10` (40px), and the shared `Button` `icon` size is 36px (`button.tsx:31`). Fix the constant, not each screen.
6. **Some of the audit's motion advice conflicts with DESIGN.md.** DESIGN.md:360 names "Library changes: term rows settle" as a signature moment, which conflicts with the audit's advice to remove Library layout motion. DESIGN.md:358 (Home arrival stagger) conflicts with DESIGN.md:246 (no motion on first render). Decide which wins and update DESIGN.md first.

---

## B. New or under-ranked findings, in priority order

### P1

**B1. Enter/Space on buttons inside Reading and Term cards opens the card instead. [Fact; Hyp only for exact browser behaviour]**
- `reading-card.tsx:86-93,133`: the card's `onKeyDown` calls `preventDefault()` and opens the reading for any Enter/Space that bubbles up from inside it. Bookmark (`:216`), Delete (`:278`), Restore (`:269`) and Rename (`:170`) only stop *click* propagation, not keydown. For keyboard users, those keys open the reader and the action never runs.
- `term-card.tsx:157-166` has the same bug, and it's worse:
  - The Library's "Add label" input (`:219-238`) sits inside `role="link"`. Typing a space is blocked and opens the Term.
  - Enter navigates away instead of submitting the label form.
  - The TTS and "Talk with L2" buttons (`:241-252`) are affected too.
- **Fix:** handle the key only when `e.target === e.currentTarget`. Better: stop nesting controls inside the card. Make the title the link or button, and put the other controls next to it rather than inside.

**B2. Swiping a Term in the Library permanently deletes it, with no confirmation and no Undo. [Fact]**
- `term-card.tsx:82-87` → `term-list.tsx:196-206` → `convex/domains/vocabulary/interface.ts:359-369`, which calls `ctx.db.delete`. The Term's review history goes with it.
- Term detail asks for confirmation ("cannot be undone"). Reading delete is a soft delete with no confirmation and no Undo, yet plays the *success* sound (`reading-card.tsx:60-67`). The only Undo in the app is Add time (`outside-l2-activity.tsx:343`), on Sonner's default ~4s toast.
- **Fix:** one rule for destructive actions:
  - Soft-deletable items: act immediately, show an Undo toast for about 8–10s.
  - Hard deletes: confirm first.
  - Either way: give the Library swipe a confirmation or an Undo toast.

**B3. The main Send and recording buttons use per-language raw colours, not the learner's chosen accent. [Fact; contrast figures are approximate]**
- `coach-workspace.tsx:3543,3565` use `langConfig.primaryColor` from `learning-profile/languages.ts:19-44`:
  - Italian = `bg-red-500` (red is the destructive role).
  - German = `bg-amber-500 text-white`, about 2.2:1 contrast.
  - Spanish = `bg-orange-500`, about 2.8:1.
- That breaks the One Accent Rule and "Never use raw palette colour utilities" (DESIGN.md:148,156). The amber and orange icons fall below the 3:1 non-text contrast minimum.
- **Fix:** use `bg-primary text-primary-foreground`, and delete `primaryColor`, `voiceColor` and `gradient` if nothing else uses them.

**B4. Target-language text has no `lang` attribute in the core surfaces. [Fact; screen-reader and spellcheck effects: Hyp]**
- `lang` appears only in assessment, `adaptive-text.tsx`, onboarding archetypes, chat greeting and landing. It's missing from:
  - reader paragraphs (`reader.tsx`)
  - term cards and Term detail inputs
  - practice task text
  - the composer textarea (`coach-workspace.tsx:3488`)
  - roleplay and scene text
- With `<html lang="en">`, VoiceOver and NVDA read Italian with English pronunciation, and browser spellcheck and hyphenation treat it as English.
- **Fix:** reuse the `adaptive-text.tsx` `languageTag` pattern on content that is entirely in the learning language: reading body, terms, practice prompts, and the composer textarea when replying in the learning language. Don't tag mixed-language AI messages as a whole.

**B5. L2's replies in the main chat are not announced to screen readers. [Fact; runtime: Hyp]**
- `coach-workspace.tsx` and `message-scroller.tsx` have no `role="log"` or `aria-live`. The floating coach does (`omnipresent-coach.tsx:603`).
- The typing indicator's `aria-label="Thinking"` is on a plain `div` with no role (`coach-message.tsx:268`), so screen readers ignore it.
- **Fix:** put `role="log" aria-live="polite"` on the transcript, matching the floating coach.

**B6. The composer textarea is disabled during every send. [Fact; keyboard effect: Hyp]**
- `coach-workspace.tsx:3507`: `disabled={isProcessing || isSending || isLoadingSession}`. Disabling a focused field blurs it, which probably closes the phone keyboard after every message.
- DESIGN.md:393 says the composer "remains available for drafting while L2 responds."
- **Fix:** keep the textarea enabled and gate only Send.

**Add to the audit's P1 list:** the reader fix should go further. The reader is a plain `fixed inset-0 z-50` overlay (`reader.tsx:97-101`) with:
- no Escape handling,
- no history entry, so phone Back leaves `/feed` instead of closing the reading,
- an unnamed bookmark button (`:181`).

Rendering it as a full-screen Radix `Dialog` fixes focus trapping, hiding the background, Escape and focus return in one change. `feed-page.tsx:173` already reads `?reading=`, so pushing that param when a reading opens would make Back work.

### P2

- **B7. One app-wide reduced-motion fix.** Add `<MotionConfig reducedMotion="user">` in `layout.tsx`. It makes x/y/scale/rotate/width/height and layout animations instant and keeps opacity (`motion-dom/.../visual-element-target.mjs:84-85`, `create-projection-node.mjs:329`). **Caveat [Fact]:** it doesn't cover animations of a raw `transform` string (90 places in 25 files, e.g. `term-list.tsx:419`, `navigation-dock.tsx:100`, `language-character-keyboard.tsx:80`, `onboarding-page.tsx:498`). Branch those explicitly. Endless JS loops without reduced-motion handling: the age-step pulse (`age-step.tsx:101`) and the getting-ready caret blink.
- **B8. Mood check-in can interrupt a task.** It opens on any signed-in route except the public ones and `/assessment` (`daily-mood-check-in.tsx:50-57,253`), so `/practice`, the `/feed` reader and `/term/:id` qualify. It also runs endless decorative loops (`:135-145`), against DESIGN's Frequency Rule. Limit the automatic open to Home. **[Fact; Hyp for deep-link entry]**
- **B9. The floating companion sits above shared dialogs.** The draggable companion is `z-[60]` with `pointer-events-auto` (`draggable-l2-companion.tsx:217,242`); the flight layer is `z-[70]`. Shared Dialogs are `z-50`. On non-Home routes the face probably shows above modal backdrops and stays clickable, and tapping it may dismiss the dialog. The z-index scale is also ad hoc: 60 → 260, with `settings-dialog.tsx:237` at 151–153 to beat the header sheet. **[Hyp]**
  - **Fix:** a small documented layer scale, and hide the companion while a modal is open.
- **B10. Mobile bottom sheets are copy-pasted and animate the wrong way.** Five dialogs restyle `DialogContent` into bottom sheets with nearly identical long class strings: daily-mood, quick-capture, import-reading, settings, schedule-review. They keep the centred `zoom-in-95` animation instead of DESIGN.md:214's "rise with translateY + `--ease-drawer` 280ms". Only `chat-home-header.tsx` does it properly.
  - **Fix:** one `Sheet` variant in `src/components/ui/` (shadcn `sheet`).
- **B11. Blocking `alert()` for microphone and transcription errors** (`coach-workspace.tsx:1609,1639,1651`). Every other error uses a toast and the gentle-warning sound. Replace these to match.
- **B12. Navigation dock.**
  - [Fact] It uses `<button onClick={router.push}>` rather than links inside a `<nav>`: no prefetch, no open-in-new-tab (`navigation-dock.tsx:109-119`).
  - [Fact] `aria-label` replaces the unread count, so screen readers never hear it.
  - [Fact] The badge escalates to `bg-amber-500 text-white` (about 2.2:1 at 10px) and then destructive red with an orange ring (`:44-53`). That's raw colour, and pressure the "no streak pressure / shame" rule (DESIGN.md:385) forbids.
  - [Fact] There's no active item on `/term/:id` or `/practice`.
- **B13. Term status colours.**
  - [Fact] The same status scale is defined twice, as hex in `level-progress-ring.tsx:10-16` and Tailwind classes in `level-badge.tsx:12-18`.
  - [Fact] The status text in `term-card.tsx:259` uses the ring hex as text colour. "Practice" `#eab308` is about 2:1 and "New", "Struggling" and "Confident" are about 2.5–2.8:1, at 12px.
  - [Fact; dark-mode appearance: Hyp] The ring track is hard-coded `#e2e8f0` (`:41`), which won't adapt to dark mode.
  - [Fact] `{n} reviews` doesn't handle the singular (`:264`).
  - **Fix:** semantic tokens and one status map.
- **B14. Writing help uses raw amber instead of the existing tokens** (`production-assistance-view.tsx:95,115,239,330,335`). The `learning-warning` tokens exist for exactly this.
- **B15. Practice and the examination behave differently.** After each Practice task, focus isn't moved (only `audio-recall-task.tsx:115` focuses anything), so keyboard users probably fall back to the top of the page. The examination already moves focus to the heading on each question (`examination.tsx:165-167`); reuse that pattern. **[Fact; runtime: Hyp]**

### P3

- **B16.**
  - **No shared JS motion constants.** The easing curve is pasted inline 75 times, and durations have drifted (0.13, 0.36, 0.45, 0.48, …). `practice/ui/practice-motion.ts` is already a local version; promoting it beats adding a new abstraction. **[Fact]**
  - **Chat bubbles use full `layout`, not `"position"`** (`coach-message.tsx:255`). The loading-to-message size change probably stretches the text for 280ms, the effect DESIGN.md avoids for trigger morphs. **[Hyp]**
- **B17.**
  - **Font variables point at Geist, which is never loaded.** `--font-sans`/`--font-mono` use `--font-geist-*` (`globals.css:27-28`); `font-mono` code in Markdown falls back to Inter.
  - **Theme colour meta is fixed light** `#f4f8fc` (`layout.tsx:56`).
  - **Two spinner glyphs:** `Spinner` (LoaderIcon, used once) vs `Loader2` in 31 files.
  - **Sub-token text sizes:** 88 uses of `text-[10px]`/`text-[11px]`, below DESIGN's 12px label token.
- **B18. Character keyboard** (`language-character-keyboard.tsx`):
  - [Fact] No capitals, so no Ä/Ö/Ü/À/É/Ñ for German nouns or sentence starts.
  - [Fact; nested-dialog effect: Hyp] Escape is caught at document level without stopping propagation (`:44-46`), so inside a Radix dialog it probably closes both.
- **B19. Age wheel fights scrolling.** `age-step.tsx:21-28` sets `scrollTop` on every `value` change, and `value` changes during scroll (`:30-41`). That probably cancels momentum scrolling on iOS. Supports replacing it with a native `<select>` or number input. **[Hyp]**
- **B20. Reduced motion also mutes all UI sound** (`sensory-ui/config/provider.tsx:132`). It's documented, but motion sensitivity isn't a sound preference, and there's already a global sound control. Product decision. **[Opinion]**
- **B21. The red 0/3 Today capsule is your explicit request** (`activity-island.tsx:79-84`, comment "Explicit user-requested status palette"). It still conflicts with DESIGN's semantic-colour rules and the audit's first-run concern. I'm flagging the conflict, not overriding your call. **[Fact + Opinion]**
- **B22. DESIGN.md has drifted.** At 440 lines, much of it feature specs (Partners, Planning), when AGENTS.md says to keep feature inventories out. It also contradicts itself:
  - :280 (desktop strip; no strip on phones) vs :212/:406 and `chat-learning-actions.tsx` (row shown on mobile).
  - :130 "Quiet Ink default primary" vs :106 "Blue is the default accent".
  - :374 "<300ms" vs the 420ms companion flight (`companion-flight.ts:10`) and the 0.5s practice spring.
  - :122 Frequency Rule vs :417's 7-second repeating invitation wave.

  Split it into system rules and feature specs before these get worse. **[Fact + Opinion]**

---

## C. Keep

- Shared `Dialog`/`Dropdown` timing and anchoring.
- Button press feedback (`button.tsx:10`, with reduced-motion handling).
- `ICON_BUTTON`'s `motion-reduce` handling.
- `TriggerMorph`.
- Practice's resolved-state hold (650/450ms).
- The landing page's thorough reduced-motion branches.
- Activity island and companion flight reduced-motion handling.
- The examination's focus-to-heading pattern and its `lang` tagging.
- The `adaptive-text` `languageTag` helper.
- The live region in `omnipresent-coach`.
- `ThemeProvider disableTransitionOnChange`.
- The CSS duration/easing tokens.
- The Sensory roles system.

Keep the expressive moments (onboarding promise, getting-ready, first practice completion), but remove the gating.

---

## D. Live checks needed

| # | Question | How to reproduce / what to record |
|---|---|---|
| L1 | Why did rename + Enter open the reader? | `/feed`, real keyboard: Tab to Rename, press Enter, type a new title, press Enter. Then try clicking Rename instead and pressing Enter in the input. Log `event.target` of the keydown reaching the card. |
| L2 | B1 effect | Tab to a reading card's Bookmark and press Enter, then Space. Does it bookmark, or open the reader? Same for Delete. In Library: focus "Add label", type `a b`, press Enter. |
| L3 | B2 | In Library, swipe a test Term left and tap the trash. Is there any confirmation or Undo? Is it gone after reload? |
| L4 | B6 | Real iPhone and Android at 390px: send a chat message. Does the keyboard close, and does focus come back after the reply? |
| L5 | B5 | VoiceOver (macOS + iOS): send a message. Is L2's reply announced? |
| L6 | B4 | VoiceOver: open a reading and read a paragraph. Italian or English pronunciation? Desktop Chrome: type `perché sono` in the composer. English spellcheck underlines? |
| L7 | B7 | Turn on OS Reduce Motion. Open/close the character keyboard; open the coach action dock; change onboarding steps; filter Library; visit Feed. Record any movement (slow-mo video). |
| L8 | Onboarding direction (A4) | Go forward 3 steps, then Back. Record at 0.25× and note which way the outgoing step moves, and total time. |
| L9 | B9 | Desktop, `/library` with the companion visible: open Add Term. Is the face above the backdrop? Click it: does the dialog close? |
| L10 | B8 | Clear today's mood. Open `/practice` directly as the first route of the day. Does the mood dialog cover practice? |
| L11 | B10 | 390px: open Capture, Add reading and Settings. Do they rise from the bottom or zoom from the centre? |
| L12 | Toasts vs dock | 390px: favourite a Term, then trigger Add time. Does the toast cover the dock or composer? How long does Undo stay? |
| L13 | B13 | Dark mode in Library: is the ring track a bright line? Measure the "Practice"/"New" label contrast. |
| L14 | B3 | German and Spanish profiles: screenshot Send and recording-mic; measure icon contrast. |
| L15 | Focus ring visibility | Tab through Home in the blue theme, light and dark. Measure the `ring/50` and composer `primary/20` contrast against the background. |
| L16 | B16 bubble stretch | Record 0.25× slow-mo as L2's reply replaces the typing dots. Does the text stretch? |
| L17 | B15 | Keyboard-only practice: after Continue, where is focus (`document.activeElement`)? |
| L18 | B19 | Real iOS: flick the birth-year wheel. Does it scroll smoothly or jerk? |

**Suggested fix order:** B1 and B2 first (cheap, and data loss or broken controls). Then B3, B4 and B5 (core screens, small diffs). Then the reader-as-Dialog fix and B7's `MotionConfig` plus the raw-transform branches. Then the audit's composer, birth-year, narration and timer items.
