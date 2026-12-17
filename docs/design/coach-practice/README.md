# L2 practice conversations

**Implementation handoff for Opus · 12 December 2026 · Reference checkout `42b18fad`**

> Implement Scene Description end to end on iOS, Android and web, including desktop. Start at the proposal, follow the learner through creation, writing with L2, finishing, review and return. Work inside the existing Coach workspace. Keep its routes, shell, design system, access, evidence and recovery behavior. Use the mockups for hierarchy and interaction. The rest of the modes are documented for later. Stop after Scene Description and its necessary integration points.

**The experience to protect** — I know who I’m talking to. I can understand what they said, find the part I’m missing and get back to my sentence. I can ignore every suggestion and send my own words.

A learner writes *Vedo*, opens the photo, finds *il libro*, adds *aperto* and finishes the sentence. They never have to decide whether they need vocabulary, grammar or an algorithm. Their only message is the sentence they choose to send.

### Decisions at a glance

- **Surprise me proposes. Create scene commits.** Let me review the idea, leave while it draws and return to the same picture.
- **Help belongs to what I’m doing.** Explain their words on the message, name objects on the picture and help with my reply in the writer.
- **The phone brings the picture to my thumb.** Desktop keeps it beside the conversation. Both preserve the same draft, selection and Undo.
- **Check quietly as I write.** Show the smallest useful fix. Give me the last word on every rewrite.
- **Keep L2 recognizable.** One shared composer, the existing shell and real platform controls. Only Scene Description changes in this pass.

## Read the mockups in this order

Open the HTML files in a browser with the adjacent `assets` folder intact. They run offline. The two images below are snapshots for readers without HTML preview. Source links assume this folder lives at `docs/design/coach-practice/` in the L2 checkout.

| Reference | Walkthrough | What to take into the app |
| --- | --- | --- |
| [1 · Phone](mockups/phone.html) | Starts **inside** Photo. Slide to the barista, try Add detail, Add to draft, Undo, Get a hint and the sliders. Try either hand and dark appearance. | Primary reference for the working session, thumb reach, one editor, help depth, private coaching and return. A real session opens with the picture and first question. |
| [2 · Flow board](mockups/flows.html) | Select **Start**. Change difficulty or length, confirm, leave during drawing and return. **Scene** shows phrase lookup and a mixed-language draft. | Proposal, progress and recovery, message comprehension, Today and later setup examples. The newer phone reference wins for controls. |
| [3 · Language help](mockups/language-help.html) | **Point** looks up one detail. **One phrase** fixes just the gap. **Try again** brings the idea back in a different context. | How much language to reveal, what the learner can change, and how to practise again. |
| [4 · Desktop](mockups/desktop.html) | At desktop width, open **Check**, reveal the correction, apply it, then Undo. Select text and insert a picture detail. Try Translate, Get a hint and Appearance. | Desktop translation of the same decisions. Shows the workspace inside the shell, with Photo exploration already active and a sample draft. The correction is scripted for this example. |

![Scene proposal, thumb-accessible photo lookup and return to the same draft](mockups/phone.png)

![Desktop Scene Description with the reference image beside the conversation and a correction open inside the shared dock](mockups/desktop.png)

**Authority when references disagree.** This brief incorporates Farzin’s final request for automatic draft checking on both platforms. It supersedes earlier manual-only mockup copy and the current Scene-specific passages of [DESIGN.md](../../../DESIGN.md) on instant Surprise generation, the permanent tool row and manual-only Check. Keep all other shared conventions. Update the affected passages with the implementation.

The prototype tabs, explanatory sidebars, example copy, simulated keyboards, status bars, device frames, sample limits, demo switches, duplicated expand glyph in the source screenshot and reset controls are presentation aids. Leave them out of the product. Some earlier boards compare alternatives. Choose direct, contextual help. Never ship a chooser between designs.

## Scope of the first implementation

- **In scope** — Scene Description from every current entry, including prescribed activities, history, deep links, retry and unfinished practice. Include real proposal and job state, grounded picture lookup, message and draft help, automatic Check, practice preferences, completion and review. Cover compact web and desktop as well as native.
- **Integration only** — A small pending/ready return affordance in existing Today and History surfaces, existing notifications when available, shared composer extensions needed by Scene. Preserve behavior elsewhere.
- **Later** — Changes to Roleplay, calls, Learn with L2, General Conversation, Reading Lab, other practice modes and the unrelated Home appearance bugs. No new app shell, global nav, settings area, standalone chat system or cross-mode framework.

## 1. Before the first reply

| State | Learner experience | Implementation rule |
| --- | --- | --- |
| Enter | Show a real proposed scene as soon as possible. If the existing entry offers **Surprise me**, it leads here. **I’ll choose** lets the learner supply a subject and lands on the same review. | Avoid an extra mandatory chooser. If preparing an idea takes time, acknowledge immediately, retain the current choices and expose retry. No picture generation yet. |
| Review | A small relevant illustration, **The corner table**, “Two friends are chatting at a café. Describe what they’re doing.” Then editable Difficulty, Length and In the picture rows. **Create scene** is primary. **Surprise again** changes the idea. | Use a representative illustration without implying the image exists. Show the real profile level when known. Preserve selected options, custom subject, applicable practice focus and prescribed constraints. Allow removal of optional carried points. |
| Confirm | Keep the same title, illustration and choices visible. Show real milestones such as **Scene planned** and **Drawing your picture…** with an indeterminate indicator during unknown work. | Confirm the idea the learner saw. Guard repeated taps, reconnect and back/forward. One confirmed creation maps to one session and one access settlement. Never replace the reviewed subject with another random plan. |
| Leave or wait | Offer **Back to Today** and optional **Notify me when ready**. The learner can leave without losing the job. At the waiting screen, ready flows directly to the picture and question. Elsewhere, show **Open scene** without hijacking navigation. | Persist pending/ready/failed state. Resume the same Coach Session from History, Today or the notification. Send once only for a requested, still-unopened result while away. Ask OS permission on opt-in. Denial or unavailable push leaves in-app return intact. |
| Recover | On failure, say which part failed. Keep the approved brief, show **Try again** and let the learner edit it. If only extra help is delayed, open the usable scene. | Use actual server events for stage changes. Omit a time estimate until measured durations support one. No fake percentage, invented countdown, silent second charge or spinner-only dead end. |

**Keep the product’s settings.** Simple gives more support, Adaptive follows the learner’s level, Challenge stretches it. Quick is about 5 replies, Standard about 10, Extended 15 or more. Focused, Layered and Bustling control picture density. These are separate decisions. Remember ordinary choices as today. A prescribed activity must preserve its activity ID and constraints without overwriting personal defaults.

**Phone** — Keep Back outside the scroll content. Let the proposal use the available height. Edit a single value with the native selector or one short sheet. Anchor Create and reroll above the safe area. On short screens the content scrolls clear of the actions.

**Desktop** — Use the existing centered structured setup lane and Back to Home control. Keep the proposal and editable summary together, with inline options or anchored menus and actions immediately below. Retain the same footprint during progress and failure. No enlarged phone frame, new dashboard or overlay over the entire workspace.

## 2. The conversation

L2 is the person asking about a shared picture. Green face and voice belong to L2. The picture never speaks. One concise header carries the title, mode and session actions. Show the picture and one answerable question, for example *Che cosa vedi al bar?* Omit the art-style caption, duplicated identity bar, permanent instructions and second Finish row. After the first reply, make Finish reachable in session actions and from the lower controls on phone.

| The learner wants to… | Put help here | First response |
| --- | --- | --- |
| Understand L2 | On the incoming phrase or message, with an equivalent latest-question action near the writer | Tap *si sporge* for “leans forward” in this sentence. Offer the whole question, listen and return. Keep copy and word saving accessible. |
| Name something visible | **Photo** or the picture itself | One selected detail, *il libro* and “the book”. **Add detail** gives *il libro aperto*. |
| Get started | L2 face and **Get a hint** in the dock | “Pick one thing you see.” Then **Give me a start** → *Vedo…* → **Full example** → *Vedo un libro aperto.* Replace the prior hint in place. |
| Say one missing part | Select the gap or ask in their own words within draft help | In *Vedo un libro open sul tavolo*, offer *open → aperto*. Explain agreement on request. Apply only the chosen range. Preview a wider edit if another word must change too. |
| Understand the grammar | **Why?** beside the exact teaching point, correction or example | One explanation and one contrast. Explain *sta parlando* for an action in progress. A lesson about *c’è* belongs with a question about what is there. |
| Check a reply | Compact **Check** in the writing surface | One verdict and the affected words. Offer self-repair, a proposed correction or a clearly optional alternative. |

**Keep the depth.** Words becomes picture lookup plus searchable/browsable scene vocabulary under the current help when needed. Structure becomes a usable frame tied to this question, with other prepared patterns reachable beneath it. Say it becomes help expressing an intended thought, by typing or dictating. Keep the existing word → key phrase → unfinished sentence → example progression available. The first tap should deliver help. Never begin with a taxonomy or expand every prior step into a scrolling stack.

**One editor.** The short localized placeholder, e.g. “Reply in Italian”, occupies one line at rest. Real text can grow to the shared limit. Preserve dictation, language characters, selection, multiline editing, focus treatment and Send reveal. Dictation gives an editable draft. A private question temporarily replaces the active input, shows the unsent draft read-only and has a distinct **Ask** action. Returning restores the draft. Only the main Send creates a Coach Turn. Sending, failure and retry use the existing optimistic turn and deduplication path.

### Automatic Check is part of the writer

1. Reuse the main composer’s actual eligibility, normalization, debounce, cache, in-flight deduplication and trusted-output rules. Today that means at least three normalized words settled for 2.4 seconds. Keep manual Check for shorter attempts. Respect access, pending sends, dictation/composition and unfinished slots. Do not audit unchanged generated or accepted text.
2. Keep the draft and keyboard still. A compact, silent icon and text can show progress, clear or one suggestion. Keep Check in a stable place as the learner types. A small screen can shorten its visible label and retain the full accessible name. Leave Photo and hint reachable. No automatic sheet, rewriting, blocking, alarm or interruption when the learner pauses.
3. Opening the result shows **Needs fixing**, **Could be misread**, **Correct with a more natural option** or **Correct**. Mark the relevant span. With *Vedo due persona*, let the learner try, then reveal *Vedo due persone*. Distinguish an optional stylistic suggestion from an error. For a rewrite, show the full affected text and let the learner keep theirs, apply once or undo. Applying never sends.
4. Bind the result to profile, session, relevant message/context and draft. A late response cannot annotate or overwrite a changed draft, another conversation or a new selection. An already open result may remain readable with **Check again** and stale Apply disabled. Preserve the draft on error. Keep sending available.
5. The practice setting for **feedback after sending** governs L2’s teaching cadence. It is independent of quiet pre-send Check. Record automatic evaluation, opening a hint, inserting a phrase, accepting a correction and using a full example distinctly. Keep [Scene support rules](../../../shared/scene-description/teaching.ts) authoritative. A background check or a word lookup alone leaves authorship with the learner. Preserve the difference between self-repair and using L2’s correction.

## 3. Phone interaction contract

Make every repeated action possible from the lower part of the screen with either hand. A tap high in the picture or on a message is a shortcut. Provide an equivalent lower path for inspecting the picture, understanding the current question, tuning help, leaving and finishing.

| Surface | When it appears | What stays available and how it closes |
| --- | --- | --- |
| Conversation | Default and after sending | One 4:3 picture, latest question, quiet row with sliders, L2 hint and Photo, then the shared writer. When the picture scrolls away, keep the compact Scene Lens and lower Photo action. Show the picture once. |
| Inline help | A hint, translation, explanation, Check or Undo | A bounded region joined to the writer. Keep the keyboard and latest relevant turn visible. Replace the previous help in place. Close, choose or continue typing. Avoid nested scroll areas and automatic jumps. |
| Photo | Tap Photo or a visible detail | Save caret, selected range, draft, scroll and prior keyboard state. The picture takes the keyboard’s space. Keep the prompt and a read-only draft above, current meaning and controls below. Back restores the exact state. Add returns to writing, with Undo. |
| Sheet | Session options, adjusting help or a genuinely private side conversation | One sheet with a grabber, reachable close/back and pinned actions. Replace its content for a deeper step. Suspend the background editor and accessibility focus. Swipe down, Android Back or Cancel discards unapplied changes and returns focus. |
| Full-screen viewer | Explicit zoom and pan | Use the shared image viewer. Returning restores the same selected detail and scale where possible. No mandatory pinch, drag, long press or top-corner target. |

**Photo details.** Let people look first. Reveal targets during exploration. Tap an object directly or scrub the strip of thumbnails at the bottom to reach an object at the very top. Next detail cycles from the reachable edge. Keep both hands usable without a mandatory handedness preference. The photo stays still as selection moves. Highlight one target, update one gloss and announce the change. Zoom on request. Support buttons, screen reader labels and a linear list for people who cannot use the strip.

**Grounding matters.** Verify regions against the final generated pixels. Store normalized geometry tied to the correct image and account for aspect fit, crop, rotation and zoom. Never turn planned nouns or hard-coded café coordinates into claimed detections. If a detail is uncertain, let the learner describe it or browse prepared words. If the image or regions fail, the conversation, existing lesson and retry still work. L2 can correct the learner’s language and must respect their account of the picture.

**Return matters as much as entry.** Insert at the saved cursor or replace only the chosen selection. Handle spacing, accents and punctuation. Preview any expansion beyond the selection. Undo restores the previous text and caret without erasing subsequent typing. Invalidate outdated edits. A prepared frame inserts only its fixed text, keeps the learner’s slot editable and never sends placeholder copy. Preserve the existing incomplete-slot rules. Closing, switching tools or losing connectivity cannot discard work.

## 4. Desktop interaction contract

Use the [desktop reference](mockups/desktop.html) at 1120px or wider. Keep the existing app sidebar and header outside this illustrated workspace.

- **Keep the reference beside the work.** Use the existing `useSessionAside` geometry, with the picture and notes in the left 40% of the bounded workspace. Keep the transcript and attached writer on the right. Preserve collapse/restore, zoom and independent scrolling. Show one active detail and its actions immediately beneath the image. Keep the current practice points and useful patterns available lower down.
- **Use pointer precision and keyboard focus.** Click the picture to explore. Hover may preview a region, click or Enter pins it, and Tab or Next detail reaches the same words without a mouse. Expose a visible focus ring and accessible names. Keep a touch path for tablets. A pointer leaving the image must never insert text or discard a selection.
- **Protect the writing position.** Preserve the selected text when the learner clicks a detail. Show explanations and edits beside their source or in the joined dock. Escape dismisses the active layer and restores focus. Preserve shared submit, newline, IME composition and keyboard navigation. Reserve the actual dock height. Keep the last turn visible while following, and preserve the reader’s position when scrolled up.
- **Use desktop controls.** Anchor session preferences to their trigger in a popover or existing web dialog. Use inline rows for small choices. A confirmation that truly interrupts work can be modal. Maintain a single writer and clear route back to it. Avoid bottom drawers for ordinary desktop lookups.
- **Window changes.** Keep L2’s 640-point compact/wide convention and its existing Scene-only 1120px web aside rule. Below the aside threshold, use the inline picture and Scene Lens. Compact web keeps web input behavior and reachable touch controls. Resizing through either threshold preserves the same session, draft, detail and check. Desktop HTML illustrates the wide state only.

## 5. Tuning, voice and feedback

**How L2 helps** is reachable through the low sliders and session actions. On desktop use the same choices in the anchored surface. Show a live preview against the current question. Let people change just one setting, cancel safely or **Apply to this practice**. Resume that practice with its choices. Keep profile level, plan and other sessions unchanged.

| Setting | Options | Default behavior |
| --- | --- | --- |
| When I ask for help | A clue · A start · Example | Start small, then let me reveal more. Changing this changes the first hint. |
| Feedback after sending | If I ask · Each reply · At review | Preserve current teaching cadence until explicitly changed. Answer direct questions in every case. Make review-only feedback retrievable even when a short session gets no formal review. |
| Translation | On request · Always alongside | On request. Use the actual languages. Show the translation beneath its source. |

Give instructions at the point of use. For example, “Tap a detail or slide below” belongs inside Photo. An explanation should reference the learner’s sentence. Answer a direct “why?” before advancing. After repeated trouble, change the example or simplify the attempt. Silence while drafting is thinking time. Avoid repeated offers, automatic full answers and praise for text L2 supplied.

**Sensory rules.** Use [shared motion](../../../expo/src/platform/sensory/motion.ts) for press, fast feedback, UI and surface transitions (120, 160, 220 and 280 ms). Follow the system keyboard’s own timing. Preserve the location of the photo and editor through transitions. Use opacity or immediate state changes with reduced motion. Use [existing haptics](../../../expo/src/platform/haptics.ts) once per meaningful event on supported devices. Light opens a surface, selection marks a changed detail or segment, soft confirms a send and success marks a real outcome. No tick per pixel, double feedback from nested controls, buzz on a mistake or new typing/check sound. Respect existing sound settings and accessible progress announcements.

## 6. Finish, review and reuse

Follow [Scene policy](../../../shared/scene-description/policy.ts) and server evidence. Finish becomes available after one authored reply. Warn once inline if ending won’t count. At three authored replies a review is possible. Plan credit currently requires five authored replies and three attempts. Keep these decisions in existing policy. A review does not imply credit. Length is guidance, with server-bounded closure and a quiet **Nearly done** state.

Lead with one thing the learner can now say, then the actual points practised and the support used. Preserve **Working on it**, **With help** and **On your own**. Show one next attempt, relevant terms to save and optional score details. A short session ends cleanly with available next actions. Keep review generation, failure and retry in the conversation lane.

Preserve retry on the same picture and **Practise this in a new scene** with removable unfinished points. A learner may try again before seeing a model answer. Later, the same idea can reappear in another situation, as in *un po’ prima* at a restaurant and then when arranging a cinema visit. Keep that practice voluntary and separate from finishing the conversation. No new scheduling system in this pass.

## 7. Build this inside L2

Read [AGENTS.md](../../../AGENTS.md), [DESIGN.md](../../../DESIGN.md), the [Expo UI contract](../../architecture/expo-ui-contract.md), [product vocabulary](../../../UBIQUITOUS_LANGUAGE.md), [L2 character](../../product/l2-character.md) and [intelligence](../../product/l2-intelligence.md). Check the [refactor plan](../../refactor/plan.md) before structural work. Follow the repository’s Convex guidelines before backend edits.

**Match the mockups in hierarchy, spacing relationships, focus and transitions.** Inherit the app’s actual typography, colors, appearance selection, icon weights, glass, radii, tap targets, headers, safe areas and keyboard behavior. Keep the L2 face asset and the current theme’s accent for Send. Test non-blue appearances. Use the real native controls even when the mockup has a simpler drawing. Do not copy the prototype CSS, fixed dimensions, hard-coded strings or JavaScript state into Expo.

| Start here | Keep or extend |
| --- | --- |
| [Workspace](../../../expo/src/domains/coaching/coaching-workspace.tsx) · [History](../../../expo/src/domains/coaching/coach-history.tsx) · [Setup](../../../expo/src/domains/coaching/structured-setup.tsx) | Keep entry, preset, launch, access, return and navigation. Change the Scene branch of `SceneSetup` and its review/creation states. |
| [Structured UI](../../../expo/src/domains/coaching/structured-ui.tsx) · [Sessions](../../../expo/src/domains/coaching/structured-sessions.tsx) · [Turn state](../../../expo/src/domains/coaching/structured-session-state.ts) | Keep `SetupStage`, `SetupActions`, `SessionHeader`, `StructuredThread`, `SessionComposer` and `useStructuredTurn`. Compose the new experience in `SceneSession`. Preserve its support tracking, scroll-follow and retry behavior. |
| [Picture controls](../../../expo/src/domains/coaching/structured-scene-controls.tsx) · [Notes](../../../expo/src/domains/coaching/structured-scene-notes.tsx) · [Help](../../../expo/src/domains/coaching/structured-scene-help.tsx) · [Review](../../../expo/src/domains/coaching/structured-results.tsx) | Extend `useSceneControls` and `useSceneHelp`. Reuse the viewer, prepared Scene Lesson, term saver, frames, explanations and `SceneResult`. Keep photo exploration local to Scene. |
| [Shared writer](../../../expo/src/domains/coaching/coach-composer.tsx) · [Phone row](../../../expo/src/domains/coaching/phone-composer.tsx) · [Main composer](../../../expo/src/domains/coaching/persistent-composer.tsx) | Reuse the existing field, character picker, dictation, `PhoneComposerRow`, `PhoneSend` and selection tools. Match the main writer’s behavior without mounting another composer. |
| [Production Assistance](../../../expo/src/domains/coaching/production-assistance.tsx) · [Check result](../../../expo/src/domains/coaching/draft-check-result.tsx) · [Shared contract](../../../shared/coaching/production_assistance.ts) | Scene already mounts Production Assistance and supplies an external help panel. Remove the specific Scene auto-check exclusion. Retain the four-verdict renderer, diff, manual self-repair and context guards. Coordinate tools through one active panel. |
| [Messages](../../../expo/src/domains/coaching/coach-message.tsx) · [Word lookup](../../../expo/src/domains/coaching/word-lookup.tsx) · [Components](../../../expo/src/components/) · [Theme](../../../expo/src/theme/) | Reuse message actions, `Sheet`, `ActionMenu`, `Segmented`, `PressableScale`, `HeaderButton`, `Glass` and existing web adapters. Prefer an optional variant where the same behavior recurs. Keep Scene-only choices in Scene. |

**Two pieces need real backend work.**

1. [Current generation](../../../convex/domains/scene_description/actions_interface.ts) plans and starts drawing within one awaited action. [Session storage](../../../convex/domains/scene_description/interface.ts) already has lifecycle states. Separate an editable proposal from confirmed rendering. Bind confirmation to the reviewed inputs, persist and observe progress, and allow reconnection without repeating work. Preserve access reservation, settlement, failure cleanup, compatibility for installed apps and client request IDs. Route with the returned Coach Session ID. Reuse background and notification infrastructure. Never depend on a mounted screen or a timer to complete the job.
2. [The coach prompt](../../../convex/domains/scene_description/prompts/coach.prompt.ts) explicitly sees the plan and warns that the result can differ. The lesson currently runs in parallel with image creation. Add post-render grounding for selectable details and cache results with the scene. Keep this optional enrichment off the path to the first reply. Respect ownership, cost and uncertainty. Use the existing AI routing, traces and feature gates. Validate real generated images before exposing targets.

Keep domain decisions and durable session preferences in their owning Convex domain. Expo owns transient presentation, focus and gestures. Favor existing APIs and support contracts. If a capability is unavailable, explain the limitation and retain a usable path. Never ship a simulated success. Update [the prompt map](../../ai-prompts.md) if prompt ownership changes. Add new shared colors only when needed via `appearance-tokens.css` and its generator.

## 8. Suggested order and acceptance

Complete each step on both platforms before widening scope.

1. Proposal → confirmation → resumable creation → first question. Cover preset and custom subjects, reroll, offline failure, repeated confirmation, background return and notification denial.
2. Replace the permanent tool row with the joined editor and contextual help. Restore automatic Check. Exercise short drafts, stale results, selection, Undo, dictation, manual rewrite, IME, send failure and retry.
3. Ship grounded photo interaction and fallback. Reach the top-left barista from the bottom using either hand. Select by keyboard and screen reader. Test crop, zoom, collapse, rotate and return with the same draft.
4. Wire practice preferences, coaching behavior, finish and evidence through review and retry. Verify all modes outside Scene retain existing behavior.

**Acceptance walkthrough.** Propose a café scene, edit difficulty, confirm once, leave and reopen it. Translate part of the question. Type *Vedo*, open Photo, pick a book, add it, undo, then finish the sentence yourself. Try *Vedo due persona al tavolo.* Wait for the quiet signal, inspect the issue and keep your own wording or accept the correction. Only Send should add a learner bubble. Return through History, finish and verify the actual review and credit outcome. Repeat on desktop using the keyboard. In a separate run, ignore every helper and complete the exchange unaided.

**Verify the implementation** with `make lint`, `make check`, `make build` and focused behavioral tests. Use `make dev` and `https://l2.localhost` for web. Check smaller phones, 390×844, large text, light/dark, reduced motion, real native keyboards and safe areas, compact web, both sides of 640 and 1120, and a wide desktop. Confirm no clipped last turn, unreachable CTA, stacked keyboard/sheet, duplicate image or layout jump. Report any native, network, push or assistive technology behavior that could not be exercised.

**Observe outcomes.** Extend [Scene events](../../../expo/src/domains/scene-description/scene-description-observability.ts) and [assistance events](../../../expo/src/domains/coaching/production-assistance-observability.ts). Measure confirmation to ready, ready to first authored reply, abandonment and return, help to resumed writing, changes kept or undone, failed and stale checks, and later independent attempts. Use existing identifiers and event categories. Keep draft text, private questions and image contents out of analytics. Success is getting a thought across and being able to use it again.

## 9. Other modes — preserve for later

> **Status (2026-12-17).** Learn with L2 and Roleplay (in person and Practice Text) now use the shared practice kit; see the practice anatomy paragraph in [DESIGN.md](../../../DESIGN.md). Practice Call and Reading Lab are deliberately unchanged.

Keep the same distinction everywhere. Help on the incoming message explains it. Help by the writer helps me express something. The main action always names or clearly implies the person who will receive it.

| Mode | Who receives my words | Phone and desktop behavior |
| --- | --- | --- |
| General Conversation | L2, my conversation partner | Keep the ordinary chat, voice and attachment tools. Explain a phrase under the incoming message. Offer a start, a missing phrase or a quiet Check beside the draft. Keep desktop’s existing transcript and writer lanes. No forced exercise, score or end screen. |
| Learn with L2 | L2, my teacher | Preview one goal and a real use for it. “Order politely” leads to a request. Teach *vorrei* beside the attempt and let me try with water instead of coffee. Use inline Why and Try again. Desktop can keep the current example beside the exchange. |
| Roleplay · Practice Text | The named character, e.g. Nina | Brief the situation, goal, channel, role and difficulty. **Reply to Nina** stays public to the roleplay. **Ask L2 privately** opens one private sheet or an anchored desktop panel with the recipient and unsent draft visible. Suspend public Send during a private question. **Add to draft** inserts *un po’ prima*. Undo or edit, then Send to Nina. No private text enters the character’s context or advances the scene. |
| Roleplay · Practice Call | The character while the call is active | Pause character playback and microphone capture before private coaching. Show **Call paused · Mic off**. Pin a phrase and return muted. Require explicit resume/unmute. Asking the character *Può ripetere?* is a separate, deliberate public action. Keep status visible on desktop too. |
| Reading Lab and other guided practice | L2 in the context of the current passage or task | Anchor explanation to selected material. Preserve reading position, unanswered task, draft and evidence. Use the compact lower surface on phone and an anchored adjacent explanation on desktop. Keep the original activity in charge of progression. |

**Separate Home defect.** See Today on the flow board. Extend the existing sky behind the status area during pull and scroll. Make tab glass and the message accessory follow the resolved dark appearance, including contrast over moving content and reduced-transparency fallback. Preserve Home hierarchy. Track separately from the Scene return affordance.

**Later refinements.** After reliable single-object lookup, consider connecting two visible objects to ask how they relate, e.g. cup and table → *sul tavolo*. A learner pointing to a hand and a book may need an action such as *tenere in mano*. Keep these as later extensions, alongside voluntary transfer practice in a new context. They are outside the first implementation.
