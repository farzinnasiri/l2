---
name: L2
description: Calm, responsive language learning for adults.
colors:
  background: "oklch(0.995 0.004 252)"
  foreground: "oklch(0.17 0.008 252)"
  surface: "oklch(0.999 0.003 252)"
  muted: "oklch(0.97 0.007 252)"
  muted-foreground: "oklch(0.54 0.012 252)"
  border: "oklch(0.91 0.01 252)"
  primary: "oklch(0.55 0.18 252)"
  primary-foreground: "oklch(0.985 0.004 252)"
  destructive: "oklch(0.577 0.245 27.325)"
  notification: "oklch(0.68 0.17 55)"
  theme-blue: "oklch(0.55 0.18 252)"
  theme-green: "oklch(0.53 0.15 155)"
  theme-orange: "oklch(0.68 0.17 55)"
  theme-rose: "oklch(0.58 0.2 12)"
typography:
  display:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.08em"
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  surface: "16px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
    height: "36px"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
    height: "36px"
  input:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "4px 12px"
    height: "36px"
  surface-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.surface}"
    padding: "16px"
  navigation-current:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.pill}"
    size: "56px"
---

# Design System: L2

The [Expo UI contract](docs/architecture/expo-ui-contract.md) maps this design to shared components and the shipping screens used for parity checks.

## Overview

**Creative North Star: "The Quiet Conversation"**

An adult opens L2 during a focused ten-minute break, sometimes on a train with sound off and sometimes at home with headphones. The interface should feel like an attentive partner: calm enough to disappear during effort, responsive enough to feel alive, and warm enough that progress feels personal rather than graded.

L2 uses a restrained color strategy. Tinted paper and ink neutrals carry the product; the learner may choose one accent family for action, selection, and focus. Light and dark follow the user's environment instead of being treated as a product personality. Motion and sound are one feedback language: frequent actions receive tiny acknowledgment, occasional state changes receive spatial explanation, and rare learning milestones earn the richest response.

Blue is the default accent. Theme color is a pre-paint concern: a valid local preference is applied by the head bootstrap before content can render. When no preference is cached, the document uses blue but remains hidden until authentication and the durable setting resolve. Only `ThemeColorProvider` may reconcile server color into the cache; feature screens may preview explicit user choices but must not independently hydrate server color into the document.

**Key Characteristics:**

- Adult, calm, intelligent, and personal.
- One dominant action per state; secondary controls stay quiet.
- Tactile controls, origin-aware surfaces, and fast state transitions.
- Expressive details appear at discovery, recovery, and genuine progress.
- Every sound has a visual equivalent; every flow remains complete in silence.

### Brand Mark

The mark is L2 smiling up from the bottom of a green tile: only the top of the face shows, tilted a little, and the tile is the green of L2's outer ring. It lives at `expo/assets/brand/l2-mark.svg`, and `expo/scripts/l2-icon.py` draws it with every app, web and Android icon. The mark always smiles; round eyes that low look like a snout.

### L2's Face

One face everywhere: `L2Face` in `expo/src/platform/sensory/l2-face/`, drawn on iPhone and web from the same `face-motion.ts`.

- **It keeps one colour.** Mood shows in the eyelids and the way it moves, never in a new colour. Dressing up for a language in onboarding is the one exception.
- **The rings are its voice.** They ripple when it speaks, gather in when it listens, and open into a turning arc when it thinks. In the Zone the outer ring also fills as the Battery does.
- **Mood and activity are separate.** `expression` is how L2 feels and may come from the server. `doing` (listening, thinking, speaking) is what is happening on this screen, and only the screen knows it.
- **A mood passes.** L2 smiles, then goes back to looking around. It moves in short bursts and rests between them, and holds one pose when Reduce Motion is on.
- **One living L2 on a screen, with a job.** It thinks where a page would show a spinner, and reacts to an answer. Do not add small frozen copies as decoration.

**The Significance Rule.** Feedback intensity must match learning significance. A routine tap is nearly invisible; a saved term is affirmative; an incorrect answer is a gentle nudge; a completed session may become a short ritual.

**The Frequency Rule.** Repeated controls use only press, color, and focus feedback. Overlays and view changes may animate. Hero motion and sound are reserved for completion or milestones and never block the next action.

## Colors

The palette is a cool, lightly tinted neutral field with one user-selected accent. Color communicates action, selection, focus, and consequence; it is never scattered as decoration.

### Primary

- **Learner Accent:** Blue (the default), green, orange, or rose carries primary action, current navigation, selection, and focus.
- **Quiet Ink:** The neutral fallback for primary roles when no learner accent applies, and for high-emphasis text.

### Secondary

- **Soft Context:** Low-chroma accent surfaces used for selected rows, hints, and related information.
- **Warm Signal:** Notification emphasis for new material that requires attention but is not an error.

### Neutral

- **Paper:** Page background. It is subtly cool, never pure white.
- **Raised Paper:** Cards, dialogs, and popovers. Separation comes from tone and a quiet border before shadow.
- **Soot:** Primary text and the dark-theme foundation. It is tinted, never pure black.
- **Pencil:** Secondary text for supporting context, metadata, and inactive controls.
- **Hairline:** Borders and dividers. Use them to explain structure, not to box every element.

### Named Rules

**The One Accent Rule.** A screen uses one learner accent for primary action, current selection, and focus. Semantic success, warning, and destructive colors are the only exceptions.

**The Color Earns Meaning Rule.** If removing a color does not make state or hierarchy harder to understand, remove it.

### Semantic Feedback

- **Success:** `success`, `success-foreground`, and `success-soft` communicate a correct answer or earned promotion.
- **Learning Warning:** `learning-warning`, `learning-warning-foreground`, and `learning-warning-soft` communicate hints, review, and recoverable difficulty without implying failure.
- **Destructive:** Reserved for errors, deletion, and explicit failure states. Never use raw palette color utilities for product feedback.

## Typography

Inter carries the entire product. It stays familiar and legible across controls, reading surfaces, and dense learning states. Product hierarchy uses fixed sizes and weight contrast, not display-font novelty.

- **Display:** Rare companion statements and major learning moments. Keep lines short.
- **Headline:** Page titles and primary state headings.
- **Title:** Card titles, dialog titles, and high-value row labels.
- **Body:** Default UI copy and supporting prose. Long reading text must stay within 65 to 75 characters per line.
- **Label:** Compact metadata and short category labels. Uppercase is allowed only when the label is genuinely categorical.

**The Adult Voice Rule.** Typography must never make L2 feel like a children's worksheet. Avoid oversized reward numbers, bubbly display faces, and excessive all-caps encouragement.

## Elevation

L2 is flat by default. Tonal layering and quiet borders establish most hierarchy; shadows appear when a surface actually floats above the current task.

### Shadow Vocabulary

- **Quiet Edge:** A minimal one-pixel shadow for inputs and outlined controls.
- **Surface Lift:** A soft, compact shadow for cards that need separation from a nearby tinted field.
- **Floating Lift:** A broader shadow for the navigation dock, dialogs, and temporary overlays only.

The navigation dock uses layer 40, below the shared dialog backdrop and content at layer 50. Bottom sheets and their backdrops cover the dock, so navigation never obscures sheet controls. Home's isolated workspace rises to layer 45 while its progress or Practice sheet is visible, including opening and closing motion; shared dialogs remain above it.

**The Flat-by-Default Rule.** Resting content surfaces do not compete through shadow. If every panel floats, none of them has hierarchy.

**The Temporary Surface Rule.** Dialogs, popovers, tooltips, and the dock may float because they sit above the task. Their shadow disappears with the surface.

## Components

### Buttons

Buttons are compact, legible, and tactile. Primary buttons use the active learner accent; outline and ghost buttons remain visually subordinate. Leading icons identify actions. Forward arrows follow the label when the action advances. All pressable variants acknowledge pointer press with a subtle scale to 0.97 over 120ms using the standard ease-out curve. Disabled controls do not move.

### Inputs and Fields

Fields use a quiet border and background tone. Focus strengthens the border and adds a restrained three-pixel ring without changing layout. Error state uses the destructive role and must include explanatory text, not color alone.

### Interest Picker

The shared interest picker owns categorized browsing, search, the selected-interest summary, and the selection limit for reading interests. Onboarding and Settings reuse it rather than creating local catalogue selectors. Category and item emojis accelerate recognition, while borders, checkmarks, labels, and pressed state remain the authoritative selection cues. Show one category at a time on mobile and keep search available across the full catalogue.

Settings edits to onboarding-backed profile data are focused: each row-level edit action opens only its existing onboarding editor with a compact title bar and Cancel/Save navigation. Saving patches only that profile section and returns home; it must not replay onboarding, mark completion, or resubmit unrelated profile values. Feature-specific data with its own editor and mutation, such as reading interests, stays inline in Settings.

### Expression choice cards

Optional Language Archetype choices reuse the onboarding transition, progress, and navigation shell. Show three portrait cards side by side on desktop and compact portrait rows on mobile, with a name, description, and translated example. Source portraits use 2:3 framing; mobile crops keep the face visible. A border, checkmark, and pressed state identify selection. Selecting a card does not advance. “I’m still discovering” clears the choice; the empty onboarding action is “Skip for now”. Settings reuses this single editor with Cancel/Save.

Desktop wizard steps should fit within the viewport with their actions clear of the navigation dock. When a preview and many choices share a step, place them side by side and use balanced, compact option rows. Mobile can stack the preview and choices and scroll.

### Chat Composer

The writing surface carries the visible focus treatment. Keep the text field itself free of a second outline. An attached image is enough to send a General Conversation message, and the web composer accepts pasted images through the same preparation and validation as dropped files. On desktop web, keep the writer mounted while the first message moves it from Home to the Conversation Dock. The companion follows into its dock position. Reduced Motion goes directly to the settled layout.

On wide web screens, General Conversation and Learn with L2 share a 672px transcript lane and a 768px composer lane. The transcript follows the latest turn above the dock and fades into the fixed header as the learner scrolls. On compact web screens the writing tools sit below the draft. On native screens the shared composer uses the same glass text field, microphone and Send control in every context. Show a separate glass + only where attachments or conversation tools are available. Keep the help chips in a horizontally scrolling row with room for their full height. Keep the glass outside opacity transitions. Return inserts a line break and a long draft can expand until the learner closes it or sends.

Structured practice keeps setup navigation outside the scrolling content. During a session the header keeps context and Finish reachable, and the transcript scrolls independently of the composer. L2's reply keeps one row from the waiting dots to the settled message; a reply that arrives taller than the view opens at its first line, and a bubble that grows in place, such as a translation, never moves the reader. Mode-specific help sits above the editor. Photos and scenes open in the same full-screen viewer with zoom and pan.

Home offers three quiet message starters alongside the composer, below it on desktop and above it on mobile: one real-life preparation idea, one conversation idea drawn from a saved interest or the Learning Language's natural openers, and one supported-practice idea. For A0, offer first words and brief supported exchanges in English instead of independent stories or immersion. Select them from a broad curated pool once per browser session and learning profile, suppress recently shown messages across sessions, and keep the set stable during internal navigation. They use small intent icons and low-chroma blue, amber and violet backgrounds without a subheading, introduce real situations, and send the visible text verbatim. The empty Home composer types through a small fixed rotation of English and Learning Language invitations; these decorative prompts cannot be sent and do not reveal the send button. During General Conversation, optional structured replies from L2 appear above the composer only for the latest completed assistant message. Keep two to four distinct choices, including a defer or change-direction path; never supply practice answers. Chips have a 44px minimum touch target, visible keyboard focus, and horizontal overflow on narrow screens. Hide them while drafting, recording, sending, or showing a structured activity. They use the normal message-send path and its feedback, with no separate tool execution or hidden consent.

Chat keeps Capture, Add time and Practice words below the Home message starters and above the Practice choices. They are not present during a conversation or structured session. The welcome screen links down to a focused learning-progress section containing the existing plan, language level, and active Everyday 1000 Journey. It uses compact, softly grouped regions instead of a dashboard heading or horizontal section dividers. The header Battery is itself an interactive status control; it morphs into consistency details and the 16-week heatmap on demand. While its value is unavailable, show only the quiet battery icon; a known empty battery still shows 0%. The composer’s + retains its conversation-focus action. The Today island contains scheduled activities; its completion count excludes the quick tools and long-term progress.

Chat's compact desktop header centers the Activity Island between two balanced groups of circular controls: avatar, language and availability on the left; inbox, history and settings on the right, with New chat joining them as another circle during a conversation. On desktop the pill separates its progress ring, Today label and count with thin dividers, and the Battery hangs from it as a chin in the pill's own colour: about two thirds of the pill's width, joined by small concave curves, rounded at the bottom, with the battery centred and equal space above and below. Only the battery's charge fill carries the Battery colour; its outline and percentage use the pill's text colour. The chin hangs below the header row without making the header taller, and the conversation turn counter sits beneath the right-hand circles. Mobile uses one non-wrapping row: Language, a primary Today capsule combining the daily Activity count and Battery percentage, Inbox with its unread badge, and Avatar. The mobile Today sheet owns daily Activities, Battery/Consistency, current availability, and Weekly Schedule; the Avatar sheet owns session history, settings/profile, New conversation, progress, and account actions. Mobile header overlays open as one family of bottom sheets: they rise with `translateY` and `--ease-drawer` over 280ms, dim the same backdrop, use a top handle, rounded top corners, safe-area padding, and internal scrolling. Reduced motion keeps an opacity-only change. Desktop header utilities still expand from their trigger. Its collapsed state shows Today's completed/total Activity count on every screen size and a progress ring, without repeating a remaining count. The capsule background uses a status palette that deliberately differs from the learner accent: red at zero, blue at halfway, and green at completion, blended between those anchors, with dark readable text. Unknown or unpublished plans stay neutral. The pill and expanded panel have no decorative outline; keyboard focus remains visible. A brief, finite pulse of the internal progress icon signals unfinished Activities on the welcome screen; active sessions and reduced-motion mode suppress the pulse. Opening the island expands from the same capsule into a keyboard-accessible dialog containing the existing daily Activities. The composer and session-mode cards retain their own layout. Counts refer to the daily Activity plan, not optional exposure time or Real-world Commitments.

The expanded Today island leads with one compact day summary. The authoritative planned-Activity count and its progress ring sit over the morning, daytime, evening, or night PNG stretched across the summary width; do not repeat that state with a second path or motivational line. Outside-L2 exposure follows as the first distinct action and remains outside the planned count. Beneath it, the published plan remains one continuous grouped list with quiet launch-kind icons, explicit completion markers, availability locks, Swap, Real-world Commitment follow-up, and bounded **Also completed today** evidence. **Add another activity** appears only after the base plan is complete and stays explicitly optional. The landscape is the panel's one decorative moment; it never replaces status text or repeats elsewhere.

The **Add time** dialog keeps its header and action footer visible while only expanded details can require scrolling on a standard desktop viewport. Duration uses a stepped control with five-minute choices through 45 minutes and coarser choices for longer sessions. Comprehension uses five direct choices; attention uses Focused, Casual, and Passive choices with icons. These controls are independent. Source, topics, and note share one row of optional disclosures. Film / TV reveals subtitle choices for none, the Learning Language, English, or both.

The authenticated desktop Home entry places the existing composer in the upper-middle of the viewport beneath a smaller adaptive greeting. The L2 face and its invitation or quick actions form one joined control; neither appears as a detached speech bubble. Beneath the composer, Practice shows four compact choices in one row on desktop and two rows on mobile; **Explore all** opens a full-width sheet below the app header, matching the **Your progress** sheet's geometry and handle, with the same choices described in more detail. **Your progress** stays below the Practice choices and remains available outside a Coach Appointment. When Practice is hidden, center the remaining welcome content lower in the available viewport and let its spacing grow with screen height. Keep compact screens scrollable above navigation. Desktop Home does not document-scroll. On desktop, trackpad, wheel, and touch rubber-band against a progress sheet; a small gesture snaps back, and a committed pull, flick, or **Your progress** slides that sheet up to rest just below the header. The sheet's grabber is always part of the panel, so arriving does not change layout. While open, the sheet owns inner scrolling, and a committed pull from its top returns to Home. Reduced motion jumps between the two rests. The Home workspace owns the header data and inbox behavior. Starting a conversation moves the same mounted composer to its lower anchor using a short position transition; reduced motion skips that movement. Language-specific transparent corner illustrations remain decorative, fade out during sessions, and stay quiet on mobile and in dark mode. Short screens must allow the entry content to scroll above the navigation dock; mobile uses the single scrolling surface described below.

Planning with L2 is retired. Learners who want to get ready for something make a Challenge with L2: from the Challenge list (a "Make your own with L2" card that expands in place into a goal field, a day-count control and a minutes-per-day control) or from Main Chat as a challenge card. The draft shows its outcome, deadline, minutes, steps, final test and finale, with **Lock in until {date}** and **Try another goal**. Nothing starts until the learner locks in.

A Challenge's finale (doing it for real) sits under the steps on the lock-in card as a bordered panel: "For real · by {date}", the finale title and detail, and **I did it**. Once marked, it reads "Done for real" with a quiet Undo. Never show a finale as overdue or failed.

General chat and the roleplay coach share the composer surface, microphone action, and send reveal from `expo/src/domains/coaching/coach-composer.tsx`. Feature code owns recording and send behavior; the shared module owns only interaction styling and reveal motion. New conversational surfaces must reuse these parts before adding a local variant.

Live speaking enters directly through the explicitly labelled **Speak with L2** action; the adjacent microphone remains **Dictate a message** and keeps its text-composer meaning. Before microphone access or paid-session admission, offer **Start in L2** and a quiet **Use my own AI** alternative. Its separate info control explains the handoff on hover or keyboard focus, and toggles the same help on tap. The external handoff exposes one copy action and a paste-and-save return path; pending exports resume across visits, and imported conversations use the existing transcript surface with their external origin visible. The saved Learning Profile voice supplies the Live voice, the composer and Home material leave, and the same L2 face expands into the center of the Chat surface. Use a positive green L2 expression throughout speaking and vary it deterministically with listening and speaking state. Show elapsed speaking time in a calm liquid-progress pill above the face. Five minutes is a soft daily stopping point: offer another five minutes visually and let L2 begin a gentle wrap-up without ending the session. The learner may add five-minute intervals repeatedly while the appointment and 30-day allowance have time. Starting another conversation after the daily target requires an explicit choice to use the remaining 30-day allowance. There is no ten-minute product boundary; only the appointment, allowance renewal, or exhausted 100-minute allowance closes the session. Keep only the latest two or three caption groups in an unboxed, smoothly replacing stack, with microphone, help, caption, and end controls inside the safe area. Keep saved transcripts in a bounded inline scroll region rather than a dialog or document-height list. Do not add speaking status to the app header or decorate the face with an audio-reactive ring. Reduced motion removes positional transitions without weakening state changes. Ending uses a bounded finalization state so the learner can return to Chat while authoritative usage settles. Speaking uses the shared semantic sound system: starting gets a quiet interaction cue, a ready connection confirms once, microphone changes use toggle cues, help controls stay subtle, ending uses the close cue, and an unexpected connection or startup failure uses the gentle warning role. These cues follow the global sound preference and never accompany transcript updates or L2 speech.

The ordinary General Conversation composer invites an unstructured start. On Home it types rotating first lines into the empty field — personal, language-specific, and sendable. When a line finishes, Send appears so one click can break the ice; typing replaces the prompt. It does not require the learner to choose a topic, lesson, or exercise before saying hello.

Assistant message bubbles render safe CommonMark and GitHub-flavored Markdown through the shared message renderer. Keep Markdown typography compact and native to the bubble: paragraphs, emphasis, lists, quotations, links, tables, and code may change structure without adopting document-sized prose styling. Learner messages remain literal text. Model-supplied HTML and externally loaded Markdown images are not rendered.

Embedded composers reuse one shared surface variant: the enclosing Production Dock owns the background, blur, outline, and shadow, while the input keeps matching bottom corners without applying a second blur. Floating character and slot-hint palettes remain free to extend above that surface. Partner lists show name, relationship type, and chosen personality traits with a separate Edit action; message previews stay inside the conversation. Partner Conversations keep the name in the top bar and float a larger portrait above the composer on the right, directly on the conversation background. Reserve transcript clearance for the portrait without adding an identity panel or repeating editing controls in chat. The transcript and composer share one bounded vertical layout above the navigation dock; expanding assistance reduces the transcript viewport instead of covering messages. New turns follow the latest message only while the learner is at the end, and sending explicitly returns to the latest turn.

The shared composer also owns the learning-language character picker. Its trigger remains beside voice and send in every conversational mode; the origin-aware character palette floats without reflowing the draft, inserts at the current caret, and returns focus to writing. Production-help surfaces must not duplicate this utility.

General Conversation and Learn with L2 may attach the Adaptive Production Dock directly above the composer. Dock and composer form one surface: one outer outline, radius, background, and shadow; only a quiet internal divider separates coaching from writing. The dock's L2 face is both the expressive anchor and the entry point for meaning help. Face and invitation form one accessible interactive row rather than separate targets: after hesitation, the invitation unfolds from the face with a short question and directional chevron, and the entire row opens the compact text-or-voice prompt. That prompt returns two to five target-language suggestions. With an empty composer, a suggestion starts the message. With an existing draft, Help treats the learner's stated meaning as the next word, phrase, or idea and appends only that target-language fragment; it replaces the whole draft only when the learner explicitly asks for a rewrite. Opened assistance results remain visible while the learner writes from them and close only through an explicit interaction or after a suggestion is chosen. Do not label the face with “L2,” and do not duplicate this flow with a Say it button. The invitation stays visually compact during active writing, then reveals one short, rotating, state-aware question after hesitation; this is also the only place for the general “want some help?” recovery invitation. The separate dock actions use personal, predictive labels—**Help me start** when empty, **Keep me going** when drafting, and **Check my words**—with small semantic icons. Ideas and continuation help return level-appropriate chunks or frames while preserving productive sentence formation. When a draft exists, every continuation card shows only the suffix that will be inserted after the cursor, with a directional add cue; it never previews or merges a reconstructed copy of the learner's draft. Both the provider boundary and composer merge boundary remove an accidentally repeated draft prefix. The English translation sits directly beneath the target-language suggestion as one language block.

Generated suggestions have two independent contracts: insertion is either append or replace, and completion is either ready or requires input. Ready suggestions are grammatically complete, insert atomically, and remain immediately sendable. A required-input suggestion may contain exactly one terminal slot in this phase. Its card uses a display-only trailing ellipsis, then a separator and green pencil instruction without an extra “Your turn” label. Selecting it stores only the fixed language in the draft and temporarily turns the composer into a focused slot surface: the fixed phrase and a compact single-line slot render as one wrapping sentence, so the insertion point is visible without creating a second form or increasing the composer by another card. The model-supplied prompt appears inside that slot and the same short instruction appears beside L2. Placeholder copy never becomes message text and the learner never has to select or delete it. Sending pauses only while the slot contains no meaningful letter or number; whitespace and punctuation alone do not resolve it. The slot remains visible after typing so the learner can revise it, then merges into the ordinary composer only when they explicitly finish the part or send the message. Each required slot also carries two or three level-appropriate target-language possibilities in the original structured AI response. These stay hidden behind a compact reveal control and appear in a temporary overlay that does not change composer height. They are read-only retrieval hints and can never be selected to fill the slot; the learner must type, adapt, or ignore them. While the slot is active, unavailable continuation and Check actions are removed rather than occupying mobile space as disabled controls. Clicking the fixed phrase, pressing Escape, or backing out of an empty slot hands the whole draft back to the ordinary composer instead of restoring or policing template text. The model never decides whether sending is enabled, and no hidden word-count or edit-distance threshold may gate the composer. Clearing the draft abandons the template and restores ordinary writing. While a slot is unresolved, continuation help cannot be stacked and Check is unavailable because there is not yet a complete learner attempt to evaluate; the full L2 meaning-help entry remains available. Every generated option carries an always-visible English translation from the same structured AI response, so translation needs neither another request nor a separate control. A ready generated suggestion or accepted Check replacement is trusted until the learner changes its semantic text, so automatic Check never audits its own output; a completed template includes learner-authored language and may be checked normally. Result panels begin directly with their content and do not repeat the selected action as a top-left heading. Assistance results are cached only for the mounted dock and the semantic input/context fingerprint, so closing and reopening an unchanged tool never repeats an AI call and whitespace-only edits reuse the same result. Draft changes invalidate reusable cache entries without hiding visible guidance; a check for an earlier draft stays readable with a Check again action, but cannot mark the current draft as correct or replace newly written text. Refreshing retains prior guidance while the new request runs; mode, Learning Target, page or conversation context, and stated-meaning changes reset the relevant result, and a page reload clears all of them. After a meaningful draft of at least three normalized words settles, a bounded background check may briefly signal progress and then mark Check as clear or needing attention; auto-check debounces for 2.4 seconds and keys its cache to normalized words so whitespace and punctuation-only changes do not create new calls. Issue motion is a single restrained pulse, includes a non-color cue, stays silent, and respects reduced motion. Manual Check remains available for partial drafts. Opening Check presents the one concrete issue and its proposed full-draft fix rather than an ambiguous list of checking capabilities. Check is evaluative assistance and is instrumented separately from generative help and full rescue. The help surface opens above the anchor and transitions between tools with a short transform, opacity, and blur morph; the message history must reserve the dock's measured height so the latest bubble and latest-message control remain above it throughout expansion. Explicit open, close, tool-switch, and accepted-suggestion actions use their existing semantic sound roles. Guided learning uses the same interaction while supplying its current Learning Target; it is not a separate dock mode the learner must configure. Keep dock copy to one natural coaching line per state; option labels and language fragments carry the rest of the explanation.

General Conversation may add a leading `+` action for Conversation Focus. Opening it uses one full-screen picker on mobile and a centered dialog on larger screens. Terms and readings switch within that surface rather than adding an intermediate choice screen. The picker owns its scrolling and action footer and must sit above all fixed coaching chrome. Term creation suspends the picker instead of stacking focus traps. Keep its visual treatment quiet: literal headings, one-column source lists, one clear primary action, and no decorative samples or nested promotional cards. Term browsing mirrors the library's All/Favorites, search, sort, and pagination controls; automatic five-term choices call the existing practice modes and explicitly replace the current selection. Reading filters separate source (Recent, Daily reading, My reads) from status, and the picker selects existing readings rather than importing new ones. An active focus appears as one plain structural row above the composer, with its material, Change, and Remove actions; it is not a nested card. Keep the material visible until removed, change the placeholder to reflect it, and replace general quick actions with focus-specific actions. Pending and recoverable failed openers belong immediately above this row. Focus transitions use the standard 160–220ms control timings and must preserve keyboard focus and reduced-motion behavior.

The first General Conversation send is an optimistic spatial handoff, never a server-gated page change. The practice chooser exits in a short stagger while the learner message and waiting response enter immediately; L2 moves from the chooser into the Production Dock as the persistent anchor. A failed send reverses the handoff and restores the draft. Reduced motion keeps the same immediate state acknowledgment with opacity only.

Describe a scene, Roleplay, Learn with L2 and Reading Lab start the same way (`practice/proposal.tsx`). There is no step-by-step wizard. The setup opens on one suggestion: a picture or the mode's mark, a title, one line on what will happen, and a few settings rows that each open a menu. **Create** or **Start** sits at the bottom, with **Something else** and **I’ll choose** beneath it. On the phone L2 itself fills the page above the settings, with the mode's mark as a small badge. I’ll choose opens one sheet: write your own idea, or pick from the mode's lists (scenes; situations and skills; skills and chapters; topics and today's news). Something carried in from elsewhere shows as **To practise · …** with Remove. A prescribed practice hides Something else and I’ll choose and fixes its settings. **Nothing L2 prepares may block or get lost.** Create opens the practice at once; while L2 works, the page is one large thinking face, what it is making and an honest time (`PracticePreparing`). The learner can leave: the practice is in history from the first second and at the top of Practice and Today (`carry-on.tsx`), which says when it is ready. A picture still shows its real stages. The top **Back to Home** control stays outside the content. Partners meeting follows the shared setup anatomy. The learner makes one meaningful decision per stage: relationship, female or male gender, name, personality, type-specific meeting context, overall color, hair, or accessory. The progress strip has a Meet a Partner title and a step count. After relationship selection, one live Partner face stays centered above the changing stage content. All type cards begin with happy eyes at offset motion phases. The Partner type owns an eye-motion pattern; gender selection changes the expression and default palette. The live preview follows a fine pointer and blinks on choices, Back, and Continue. Reduced motion suppresses these effects. The overall palette colors all three face layers. An expandable advanced control sets the outer ring, middle ring, and inner circle with eight-color swatch rows; Match overall sits beside the layer label. Meeting context shows six choices per Partner type, the separate hair stage offers six transparent PNG styles for the selected female or male gender and four hair colors (black, brown, grey, blond), with Continue allowing no hair, and suggested accessories show six choices. The color stage keeps a compact Partner preview visible at the top of the viewport as the learner scrolls. Advanced colors, custom name, and extra accessories expand with the same short height and opacity transition, and the setup leaves enough bottom clearance for its actions above the floating dock. Accessories are suggested from Partner type, Learning Language, and gender, with the full set available below the six stable suggestions. Each choice shows only the accessory art. Hair PNGs use proportional, style-specific placement above the face at every avatar size, with their two layers overlapping at the face edge to hide the seam; longer styles stay clear of the name below. Inside the face surface they render behind the shared animated eyes; outside the surface they frame the rings. Headwear sits above both hair layers. Choosing hair or an accessory swaps that layer with a short lateral fade; reduced motion uses opacity alone. The setup uses spacing rather than repeated dividers between the preview, disclosures, color layers, and actions. Headwear sits above the face in fabric colors that contrast with hair; facial hair follows the selected hair color, glasses align with the eyes, and jewelry sits behind hair at the face edge. There is no recap screen: the final accessory stage creates or saves the Partner. Eight name suggestions stay visible; a custom name is behind an expandable control. Trait choices have a small matching icon. Selected traits use a stable trait-specific tint and border so two choices remain distinct; the pressed state carries the accessible selection cue. Partners use the existing animated L2 face, never a separate human-style face. Romantic women default to rose and men to blue unless the learner chooses another color. City and backstory are not personalization controls. Creating another Partner never bypasses the meeting steps. The setup frame stays top-anchored below the header. Forward and backward steps animate only the stage contents with a short directional shared-axis transition; the shell does not interpolate position as card height changes. The large preview enters only after the initial type card exits so the outgoing card never jumps beneath it. Entering setup fades the composer and Capture/Add time/Practice words row away and drops their reserved geometry so the frame does not sit on stale bottom clearance. Reduced motion keeps an opacity-only state change. The practice chooser renders at full opacity on mount and reload; motion is reserved for an intentional handoff after learner action, not initial hydration.

When a setup stage changes, its scroll region returns to the top so the new heading and decision are always visible, including after a long mobile choice list.

Conversational assistance reuses the established Production Dock anatomy rather than introducing a second dock language: one continuous outer surface contains an expressive L2 face, compact contextual actions, a quiet divider, and the composer. The shared dock owns that outer geometry, inline panel motion, structured suggestions, draft insertion, and **Check my words** behavior; each session domain owns its context, additional actions, and prompt policy. Inline assistance is height-bounded relative to the viewport and scrolls internally when its content is long, so generated output can never displace the dock actions or composer beyond reach. General Conversation and Learn with L2 keep the default **Help me start** / **Keep me going** and **Check my words** lanes. Live Roleplay reuses both lanes and the face's compact private coach conversation with scene-bound context, then adds **Read the situation**. Read the situation is a one-off analysis rather than a coach chat turn: it explains mainly in clear English, mixes short scene-grounded target-language excerpts and examples with immediate English clarification, and presents a few plausible paths calibrated to the learner's level. Its response is cached for the mounted dock's current roleplay context and draft. It must not open a fixed side coach, a separate action rail, or a second scene composer. Review uses **Explain my review** and **Plan a retry** in the same surface. The learner's main composer remains the only place that sends language into the scene.

Learn with L2 ends with a compact review in the message lane: one 1-10 session-performance gauge, one short verdict, and one next step. Roleplay and Learn with L2 reuse the same Review Score Gauge component and score-tone policy; review surfaces must not redraw local approximations of it. Longitudinal Coverage and Confidence estimates are private teaching memory rather than learner-facing review metrics. Coverage accumulates across sessions and never decreases; Confidence may rise or fall as new evidence changes how reliable the covered capability appears. Review loading and retry use the same compact card footprint so completion does not shift the conversation geometry.

Reading Lab keeps the reading as a stable, centered main canvas rather than moving it into a fixed sidebar, portal, or dock panel. The reading surface owns article TTS, translation, text selection, and completion. Its Reading Lab adapter reuses the shared Conversation Dock for the L2 face, a bounded reading-aware conversation, the composer, and **Check my words** while a draft exists; it does not add the generic production-help lanes or a separate reading-action menu. Opening L2 expands above the composer without moving or replacing the article, and a selected passage may remain pinned inside that conversation as local context. The open conversation has one stable height and owns its internal scroll, so loading and message arrival never resize the dock. Inside that frame, Reading Lab reuses the established chat bubbles, follow-latest behavior, and scroll-to-latest recovery control without repeating the L2 identity already expressed by the dock face.

Scene Description proposes one picture with its difficulty, length and density before creation. **Something else** changes the idea. **Create scene** confirms it. Show the real stages, planning then drawing, with an indeterminate motion and no invented percentage; reduced motion keeps a still marker on the current stage. The learner can leave and return via Today or History. Offer an optional ready notification on supported devices as a quiet text action under the stages, not a competing button. Keep the approved choices through a retry.

Keep one Generated Scene in view while the learner writes. In a browser window at least 1120px wide, the picture and useful language sit beside the conversation in a collapsible column. On narrower windows and the phone, a 4:3 picture starts above the messages. The compact **Scene Lens** keeps it accessible once it scrolls away. **Photo** brings the picture within thumb reach in place of the keyboard. Tapping the image and stepping through the details below it reach the same words. Use only details located in the rendered image. Allow a word or expanded phrase to be inserted and undone. When details are unavailable, offer the prepared vocabulary.

L2 asks the question. The shared Production Dock holds one writer and a quiet row for **How L2 helps**, **Get a hint**, **Photo** and, while writing, **Check**. Keep the empty field on one line. Give one hint at a time, with a start and a full example on request. Deeper vocabulary, patterns, explanations and private phrasing help stay within reach from the hint. A selected draft phrase opens private help directly. Changes stay editable and only Send posts a Coach Turn. Preserve the draft, selection and route back to writing through every surface.

In Scene Description, a sentence start uses the ordinary editable draft. Label a destructive insertion “Replace my draft”. Keep suggested endings tappable inside the same help card. Undo steps back through insertions until the learner types.

Check quietly evaluates a settled draft using the shared eligibility and delay. The learner can check a shorter draft manually. Show the verdict and affected words on request, distinguish errors from optional rewrites and allow self-repair, explicit application and Undo. Keep post-send feedback, translation and the first hint independently adjustable for this practice. Use the existing adaptive Sheet for choices and private questions, anchored on wide web when a trigger is available. Keep short assistance inline and bounded.

A Scene Description session is Quick, Standard, or Extended (about 5, 10, or 15 replies before L2 may start closing). **Finish** is available after the first reply. When the scene is too short to count toward the plan, Finish asks once, inline, and says so. L2 closes when nothing is left open, and the backend bounds every length. The header keeps the scene's name and counts replies against the chosen length, then says **Nearly done**. Finish keeps its place in the header from the start, disabled until the first reply and emphasized once L2 is wrapping up; history sits in **How L2 helps**. After three or more replies the Scene Description Review enters the message lane: what the learner can say now, what they practised and with how much help, one thing to try next, terms to save, and the actions. The score and its three criteria sit behind one row at the end. With fewer replies the session simply ends with the same actions. **Practise this in a new scene** carries unfinished points into setup, where the learner can remove them. Setup remembers the last support, length and picture detail on the device for the next proposal.

Scene Description, Learn with L2 and Roleplay (in person and Practice Text) share one practice anatomy, built from `expo/src/domains/coaching/practice/`. The header holds Back, the title with one progress line, and **Finish**. The progress line is the replies counted against the length for Scene and Roleplay, and **Step N of 4** for Learn with L2. The row above the writer has **How L2 helps** (hint depth, feedback and translation preferences, Leave, History, Finish), **Get a hint**, and one thing to look back at: **Photo** for Scene, **Brief** for Roleplay, **Pattern** for Learn with L2. A hint opens in one boxed panel above the writer, led by L2's face. On the phone, things to look at (Pattern, Brief, Why, words) open in a sheet instead, and How L2 helps saves each change as it is made. The hint ladder runs clue, then a word or phrase, then a start, then an example, and it can **Add to draft**, **Replace my draft** and **Undo**. Every line of L2's message carries its own English directly under it when Translate is on; for beginners in Learn with L2 it starts on. The last line, the one to answer, sits in a tinted box. Touching a word opens its meaning at once. L2's latest message offers Listen and Translate, plus **Why?** when it corrected or supported the learner. Finishing before a practice counts asks once, inline. Every review runs in the same order: summary, **What you practised** (Needs another go, With help, On your own), Try next, words, actions, then the score behind one row. The kit owns layout and interaction and never branches on mode. Each mode owns its content, rules and extra help: Scene's words and structures, Roleplay's Read the situation, Ask L2 privately and "Non ho capito", and Learn with L2's lesson steps. Reading Lab keeps its reader and discussion, with the same header (Reading, Reading review) and **Finish reading**. Finishing asks how clear the reading felt, then the review appears at the end of the reading: how it felt, Try next, and the actions. Roleplay calls keep their own call screen. On the phone the practice header replaces the app header, except during a call.

Reading Lab is a guided progression rather than a learner-configured set of reading modes. A new reading opens straight on the article, with a short **Before you read** box in both languages above the first paragraph. Nothing covers the text. The ordinary reader stays calm and unannotated, with Listen, Translate, manual text selection, and an optional focus control that hides global navigation chrome. Its optional **Listen first** pass hides the source and translation in every reading mode, keeps persisted progress at zero, and reveals the selected reading mode only after an explicit learner action. Finishing TTS never marks a Reading as read; only the learner's explicit completion control persists completion and moves it to Archive. Archive provides a restore control that returns a Reading to the active collection with progress reset to zero. **Mark as read** persists completion first; only after success does a separate popup offer the optional four-anchor comprehension reflection. Selecting a short passage presents **Explain**, **Listen**, **Save**, and **Ask L2** as explicit choices. Across Readings and selectable Coach text, this shared action surface keeps the original passage visibly accented until the surface closes. Listen always pronounces the selected Learning Language text, including from the expanded explanation; Save acknowledges immediately while contextual Meaning resolution and persistence continue in the background, with a recovery toast only if that work fails. Explain resolves through the cached quick gloss, while Ask L2 opens the reading-aware conversation with the passage as context.

Long-form reading TTS uses one shared audio cursor across ordinary Readings and Reading Lab. Pause and resume preserve the exact spoken position; previous and next move by source-language sentence even when translated audio is interleaved; the active sentence remains highlighted and follows into view. The speaker control remains present while the player is expanded and stops playback to collapse it. Hover or keyboard focus reveals one reachable play-from-here control in the text gutter; clicking an unselected sentence starts there. On touch, one tap on a word opens its meaning, as it does in In the Zone, and a long press plays from that sentence. With translation on, the English sits under each sentence. Starting from a sentence or replaying it must not change reading mode, toggle translation, or interfere with text selection.

On narrow web Readings, narration controls stay in a single row and passage navigation stays in the layout outside the text. Mouse clicks leave time for a double-click selection before starting narration.

Reading Lab sound follows the same semantic hierarchy as its motion: translation reveals use restrained interaction cues; focus and dock expansion stay silent like every other surface change; reflections confirm only after persistence succeeds; recoverable failures use the gentle warning role; and successful **Mark as read** earns the completion cue. The completion reflection suppresses its automatic open sound so the milestone and dialog never stack two cues, while its structural close remains owned by the shared Dialog primitive. TTS playback does not add interface sound over spoken audio.

Semantic self-reflections reuse one shared slider: one changing meaning card, a colored snapped track, explicit anchor labels, and an initially empty state when no answer is required. Selection may use restrained icon, color, sound, and content-morph feedback, but every optional reflection must preserve a visible skip path.

### Coach Availability

L2 has two legible states: fully available during a scheduled coach window, and resting between appointments. Present this through the companion rather than an outage banner or quota language. While resting, L2 uses the sleepy expression and one concise first-person speech bubble that gives the next full-availability window. Starting an ordinary chat wakes the face into the existing conversation-expression system.

Between appointments, the learner may use one ordinary general-chat session with the standard session turn limit. Hide new-session creation, structured-flow entry points, and Conversation Focus; do not describe the allowance as daily check-ins. A structured activity started while L2 was available remains open after the appointment ends so the learner can finish it; resting state blocks starting another activity, never ejects the learner from the current one. Missions are grouped as Anytime and With L2; unavailable coach Missions remain visible with their opening time. Schedule editing uses a weekly day-and-time rhythm plus reversible one-day exceptions, and never implies that changing an appointment changes the recurring pattern.

The compact phone-style language battery in the Home header and the full Consistency meter share one charge scale, fill percentage, and semantic color mapping. The compact indicator keeps its percentage visible rather than relying on color alone.

### Cards and Containers

Cards group one coherent object or task. Use the shared surface radius and moderate internal spacing. Nested cards are prohibited. When a simple divider, section, or spacing boundary communicates the relationship, do not introduce a card.

Home answers "what should I do now?" once: an **Up next** card showing the next activity on Today's plan, with Start (or Resume) and a link to the whole day in Plan. Beside it sit the two actions people open L2 for outside a session, **Capture** and **Add time**. Everything else the learner can choose to do lives in the Practice tab, and the full day, progress and goal live in the Plan tab; Home does not repeat them. On phones Up next and the two actions sit under the face, and the composer is at the bottom with a scrolling row of conversation starters above it. On desktop the composer sits under the face while Home is empty, the starters wrap below it, and Up next shares a row with Capture and Add time.

An incomplete Today’s Activities card may use a learner-accent halo to direct the next action. It pulses only until the learner first engages with that day’s card, then remains still and fades as Activities are completed. The halo disappears when the day is complete, and reduced-motion mode never pulses it.

Today’s Activities distinguishes the published plan from useful work completed elsewhere. Compatible work may satisfy an open capability row while naming the experience that actually fulfilled it. Other bounded completions appear in a quiet **Also completed today** group beneath the plan; they use the completed-row treatment but never increase the required denominator, add another call to action, or turn voluntary learning into more assigned work.

The optional **Everyday 1000 Journey** is always an explicit enrollment. Before enrollment, Home shows one concise discovery card; onboarding offers the same choice with an off-by-default switch. Starting from Home uses one three-state embarkation dialog: a brief L2-led invitation, visible preparation of the first ten Terms and Today Activity, then a first-Practice handoff. The surface stays in place while these states replace one another, keeps its copy conversational and short, and cannot be dismissed while activation is being persisted. Practice never starts a Journey, and neither its dedicated choice nor the Library filter exists until enrollment succeeds. After enrollment, Home replaces discovery with one compact, progress-only card. Its four colored segments represent Essential, High-use, Situational, and Extended bands; fill always means Mastered Terms, while one short line states how many Terms have been introduced in the active band. Daily execution belongs to Today’s Activities as a guaranteed ten-Term Anytime Activity, and voluntary extra work belongs to the dedicated Practice choice. The Library keeps only its Everyday 1000 filter and Term labels. The Home card shows an action only when the next band can be explicitly unlocked after 250 introduced and 200 Mastered. Segment fill uses the standard ease-out transition and becomes instantaneous under reduced motion. Treat the Home surface as the first member of a future Journeys collection, but do not expose generic Journey controls or persistence until a second concrete Journey establishes the shared primitives.

When L2 detects a recurring Coach Schedule mismatch, Home may open one proactive adjustment dialog. The dialog pairs the thinking companion expression with exact observed evidence, one concrete schedule proposal, and the choices **Just this week**, **Resize my plan**, and **Keep my plan**. Dismissing it leaves one quiet tonal cue on Home instead of reopening repeatedly. Resizing reuses the canonical commitment and day/time controls; it does not introduce a second schedule editor. Suggested target cells retain a complementary outline while the learner edits. For a timing mismatch, L2 accepts any alternative that avoids the detected bad day or time band. For an excessive appointment load, L2 recommends a staged day count while leaving the exact weekdays to the learner. Keep the surface flat, factual, and adult: no guilt, mood inference, decorative urgency, or nested cards.

### Navigation

The Expo client uses platform navigation with four tabs, each with one job: **Home** (talk with L2), **Practice** (the Challenges to lock in to, then free practice: review, the practice modes and Everyday 1000), **Library** (what they saved: Words & phrases and Readings) and **Plan** (the active lock-in and today's block, or, without one, the maintenance plan, the Language Battery, level and the Challenges to start; see [Lock-in Challenges](docs/product/lock-in-challenges.md)). Read joins them when Daily Delivery is on. iOS uses the system tab bar, which iOS 26 draws as the floating Liquid Glass bar; Android uses the Material bar; phone-width browsers draw a floating pill to match iOS; wide browsers use a floating, collapsible sidebar whose foot is the account: one menu with Settings and Sign out, so the wide Home header has no avatar (see [the Expo UI contract](docs/architecture/expo-ui-contract.md)). The desktop sidebar toggle stays at the same top-left position and keeps keyboard focus as the sidebar changes width. The navigation remains visible throughout. Home's Today pill shows today's count (labelled "Day N of D" during a lock-in) and, on desktop, the Battery; it opens Today in place (the day's count and today's activities, as a popover when wide and a sheet on phones) with a link to the full Plan. Settings is a page like the tabs when wide.

### Omnipresent Coach

On the Chat welcome surface, the central L2 face owns the Home-style proactive invitation and the two bounded “what next?” prompts. Accepting an invitation starts the durable General Conversation in place; it never navigates away and never creates a second compact chat surface. The face may follow meaningful pointer travel with a small shared-eye translation, then returns to its state-derived expression and centered gaze after the pointer rests. Reduced-motion mode disables the gaze response.

Chat header utilities use compact, rounded Card buttons with a visible border and shallow shadow. Their expanded panels animate from and back to the actual trigger bounds through the shared TriggerMorph component. One shell owns its dimensions and corner radius; content retains its natural size and fades during the same transition. The trigger remains hidden until collapse finishes. This bounded dimension animation is intentional to prevent icons and text from stretching. The profile is a narrow vertical rail exactly as wide as its circular avatar control, showing only current level, progress, and next level. Reduced motion changes geometry immediately. Chat's progress cue uses a weighted spring to the progress page; the learning actions below the composer have a 24px gap.

Outside General Conversation, L2 may remain present as one companion face, draggable on larger screens. Pressing the face opens a compact, non-modal coaching surface identified only by the current product context, with at most two context-specific starting actions and one quiet composer. General Conversation does not render this surface because L2 already owns that experience.

The shared module owns placement, responsive sizing, open and close behavior, accessibility, and the conversation shell. Each product surface supplies only its context label, resting expression, placeholder, default response, and optional page-specific actions. Page-specific actions must not appear in other domains. Removing the coach from a surface is a configuration change, not a conditional inside the shared interaction.

On larger screens, the face has one motion owner and always settles on the left, right, or top viewport edge; it cannot be activated mid-snap. Leaving Home, the central face continues to that edge instead of appearing there. Side positions reserve one full companion height above the lower viewport edge, so a corner placement never reads as bottom-docked. Dragging closes an open coaching surface, which may be reopened from the settled edge without overlap. The surface reserves clearance for the floating navigation dock even in short desktop viewports. On phones the face never floats over a tab screen's content: on iOS it docks in the tab bar's bottom accessory, in phone browsers it sits in a row above the floating tab bar, and on Android it stays a corner button where Material puts a screen's main action. Tapping it opens the compact coaching surface above the tab bar. Desktop drag position persists locally. The surface is non-modal so the learner can still inspect the page it is discussing, and reduced-motion preferences collapse its spatial transitions.

The surface header includes one quiet expand/shrink control. Expansion preserves the current draft, messages, and page context while increasing the bounded conversation area; it never opens a second mode or covers the full desktop task. The compact panel yields height to the keyboard. Its transcript scrolls independently of the inset composer.

After the first exchange, one quiet **Continue in General Conversation** action may promote the same durable conversation into the main chat. The handoff preserves the transcript and active session ID; it does not copy messages, summarize them, or start a lookalike thread. The floating surface disappears on the chat route because General Conversation becomes the sole owner of that session.

The composer reuses the General Conversation surface, microphone action, send reveal, and multiline growth behavior, expanding up to 140 points on native and 200px on web before the text itself scrolls. Contextual starting actions occupy space only while the composer is idle; typing or recording collapses them so the learner's current task owns the compact panel. Composer and message insertion changes use the standard short layout transition and must not introduce an intermediate reflow when sending.

Conversation history owns its scroll position. Typing never moves it. New messages follow automatically only while the learner is already at the latest turn; if the learner has scrolled away, new turns preserve that reading position and expose one compact down-arrow action with an unread count. The composer sits on a translucent fade rather than an opaque separator so history and input read as one continuous surface. Product surfaces register compact typed references; domain-owned server resolvers validate and expand them into current facts only when a turn is sent. The coach must not scrape page markup, trust client-authored facts, or imply that L2 can see state it has not received.

### Dialogs, Popovers, and Tooltips

Dialogs scale from the viewport center because they are not anchored to a trigger. Popovers, selects, menus, and tooltips use the Radix transform origin so they emerge from their trigger. Entry uses 180 to 220ms ease-out timing; exit is faster at 100 to 150ms. The first tooltip waits 450ms, while adjacent tooltips may skip the delay for fluent exploration.

The **Daily Mood check-in** is not an automatic dialog. During a lock-in, the
Plan tab's lock-in card asks "How's today?" before the day's block starts,
with five one-tap answers. A low answer drops the Learn part from today's block
and keeps the deadline; the other answers change nothing. Outside a lock-in L2
does not ask.

### Practice Feedback

Keep progress and Ask L2 in the header. Scroll the effort area independently of the bottom action. Check and Continue stay above the keyboard, with special characters in flow. Reserve accent for the primary action and use semantic success and warning colors with explicit feedback.

Practice tiles use short transform and opacity transitions, never `scale(0)`. An answered item remains in a brief resolved state before the feedback surface replaces it, so the learner can connect their action to the result; this perceptual hold is not removed with reduced motion. For choice tasks, the selected option's state carries that immediate result and must not be repeated in a separate status line that changes the card height. Correct feedback uses the success role. An incorrect answer uses the warning role rather than an error buzzer because mistakes are expected learning evidence. Reveals use the expand role. Session completion may use the complete hero role.

Practice keeps the effort surface centered on larger screens. Choice-based recall always shows its answers and is scored directly; it never collapses into a reveal-and-self-grade flow. Sentence reconstruction has two contracts: guided placement keeps its remaining-attempt count visible, validates the next word, and ends after three misses, while free placement makes editability explicit, keeps the meaning visible, supports tap-to-edit and direct drag reordering with visible edit motion and spring settlement, provides an attached removal control, and checks only when complete. Reordering remains available from the keyboard and reduced-motion mode communicates editing without continuous movement. After an incorrect free-placement check, preserve the learner's submitted order beside the correct order so the difference remains inspectable. Audio tasks prefetch speech in the active Learning Language, omit punctuation from spoken Practice text, remain fully skippable without penalty, and always keep a silent visual path. Accepted reconstruction tiles may speak the word, and a completed sentence may play once; neither behavior blocks progress.

### In the Zone

The gold button is the first action on Home and Today, in the same place every day. It says "Get in the zone", or "Carry on in the zone" while a session is open. It is the only filled main action on those screens while it is there, so the lesson's Start uses the soft accent. Gold belongs to this feature only.

The screen is a practice: the shared practice header with Finish, L2's bubbles, and the learner's bubbles in the accent. There are no speaker labels or avatars; L2 is the face in the sky. Today's sky for the hour runs from the top of the phone, behind the status bar and the header, whose text takes the sky's ink, down to L2's face, which takes the face of L2's latest line. It melts into the page with no edge, and the conversation scrolls softly under it. The header shows the Language Battery with this session's gain in green; tapping it opens "This session": the gain, the replies, and each word used with how it went and its Library status. The conversation only grows at the bottom; nothing above it moves or disappears. The reply tray keeps one height and starts with one row: what to do now on the left, and Help and Skip as pills on the right. Replies are full-width tiles with the text on the left and Listen and Translate on the right; when the learner has to produce something, the tiles show what they want to say in English, and the reply waits in their bubble with a dashed outline and a gap until they finish it.

After a reply, L2 reacts, pauses for about a second, thinks, and then writes its next line, so the learner has time to read each bubble. Its face in the sky shows this; there are no typing dots. When a bubble arrives, the ones above glide up instead of jumping, and the reply tray keeps its place and crossfades what it asks. The Zone opens with the ordinary push, and the ending fades in. A correction sits under what the learner wrote, so what they wrote always stays in their own words. Every bubble, L2's and the learner's, has Listen and Translate under it; English shows only when asked. On wide web the same column is centred. Keys 1 to 3 choose and Esc leaves.

The ending shows the face, a goodbye that fits the hour, the Battery, the words that levelled up, and one word to save. It has two actions: leave, and "One more".

### Motion and Sensory Feedback

The motion vocabulary is 120ms for press, 160ms for fast control state, 220ms for standard UI change, and 280ms for larger surfaces. The standard ease-out curve is `cubic-bezier(0.22, 1, 0.36, 1)`; on-screen movement may use `cubic-bezier(0.83, 0, 0.17, 1)`. Animate transform and opacity by default. Reduced motion collapses movement and repeated animation while retaining clear color and opacity feedback.

Sound uses the sound provider in `expo/src/platform/audio/interaction-sound.tsx`. L2's semantic `l2` pack (`expo/src/platform/sensory/l2-pack.ts`) plays the SND01 "sine" kit from `expo/assets/sounds/snd01/` (free to use; see its LICENSE.txt) at a master volume of `0.38`: soft transition tones for surfaces, a gentle notification for information and success, a caution tone for warnings, a muted tone for recoverable errors, and the celebration for milestones. Files are decoded after the first interaction and cached by the engine. Taps, toggles and navigation are silent: the interaction and navigation categories are switched off because these happen too often to deserve sound, and their motion and state already explain them. Surfaces opening, closing, expanding and collapsing, notifications (success, info, warning, error) and hero milestones keep their cues. Application code calls the 18 semantic roles through `useSoundEffects`, while the Sensory UI provider owns synthesis, overlap prevention, volume, and reduced-motion behavior.

Shared Dialog, AlertDialog, DropdownMenu, Select, Tabs, Switch, and pagination primitives own their structural sound. Feature code must not replay the same cue. Feature code owns meaning that primitives cannot know: save confirmation, learning outcomes, content navigation, reveals, and milestones. Generic Button sound is opt-in through its semantic `sound` prop; not every button deserves audio.

| Category     | Weight        | Use                                         |
| ------------ | ------------- | ------------------------------------------- |
| Interaction  | Silent        | Tap, subtle tile placement, toggle, confirm (switched off) |
| Overlay      | ~100ms        | Open, close, expand, collapse               |
| Navigation   | Silent        | Forward, backward, tab change (switched off) |
| Notification | 200 to 600ms  | Info, success, warning, error               |
| Hero         | 800 to 1800ms | Completed session or meaningful milestone   |

Sound is globally optional and never used on hover, every keystroke, or decorative motion. Reduced motion is a visual preference and does not mute sound; the learner's own sound setting is the only switch (`reducedMotion: "force-on"` in the L2 Sensory UI config). Hero roles are explicitly enabled for practice completion, completed reading imports, and onboarding completion.

Everyday 1000 uses milestone sound only for starting the Journey, unlocking a new band, and completing the full Journey. Its daily ten-Term session keeps the normal Practice completion cue, and full-Journey completion replaces that cue rather than layering a second sound over it. Activation and unlock failures use the recoverable error role alongside visible feedback. Discovery, automatic Today Activity insertion, progress rendering, and eligibility changes remain silent; shared Dialog and Tabs primitives continue to own their structural cues.

### Signature Motion Moments

- **Home arrival:** the coach brief, companion face, and next learning action enter as one short 30–60ms-offset sequence once per app visit. Internal re-renders, restored history, and the practice chooser never replay it.
- **Proactive L2 invitation:** The current arrival surface may reveal one compact speech card beside the L2 face after a bounded random delay. L2 reacts first, then the card unfolds from the face with the dedicated `notification.companion` cue as the words settle. The sound plays once, follows the global sound preference, and is suppressed with reduced sensory feedback. The card uses the normal Card surface, offers one clear path into General Conversation, and has an independent dismiss control. It never blocks the page, reappears during the same browser session, or opens a parallel conversation stream.
- **Library changes:** rows fade in and settle into new positions when the result set changes; there is no entry stagger and no hover movement, and reduced motion removes the settling.
- **Onboarding movement:** steps move in the chosen direction; backward navigation must never animate as forward movement.
- **Practice completion:** a restrained success ring leads into the session evidence and next actions. This is the richest motion moment in the core practice loop.

**The Paired Feedback Rule.** Audio enhances a simultaneous visual state; it never carries information by itself.

**The Reassuring Error Rule.** Incorrect answers and recoverable failures sound gentle and low-weight. Harsh buzzers, alarms, and punitive tones are forbidden.

## Do's and Don'ts

### Do

- **Do** make the next useful learning action visually dominant.
- **Do** use the shared motion durations and ease-out curve for product feedback.
- **Do** keep all interaction motion interruptible and under 300ms. Named exceptions: the companion's 420ms edge flight, Practice's settling spring for reordering, perceptual result holds, and milestone/hero moments.
- **Do** map sound by semantic intent, not by component name or audio filename.
- **Do** provide visible focus, visual feedback, reduced-motion behavior, and a global sound control.
- **Do** reserve the coach's expressive reactions and hero feedback for moments that carry learning meaning.

### Don't

- **Don't** imitate childish lesson games, noisy reward mechanics, or mascot-dependent motivation.
- **Don't** build sterile deck administration or dashboards made of equal-weight cards.
- **Don't** create generic AI chat surfaces with no memory, learning direction, or product point of view.
- **Don't** use decorative motion, punitive error sounds, or feedback louder than the learner's actual progress.
- **Don't** use manipulative streak pressure, artificial urgency, shame, or accidental consent.
- **Don't** animate from `scale(0)`, use `transition: all`, bounce routine UI, or attach motion to frequent keyboard actions.
- **Don't** use gradient text, decorative glass surfaces, colored side stripes, nested cards, or pure black and white neutrals.

Phrase cards display their broad library label. Each bookmark saves that phrase to the library; Save all saves the card. Saved state comes from the library and survives reloads and chat saves. A saved bookmark is an acknowledgement, not a remove toggle. Saving keeps the chat open while usage examples are prepared in the background. Retrieved library phrases use the same card.

Rewards and saved completion come from backend state, never from conversational claims. Journey invitations (Everyday 1000) require explicit enrollment.


On mobile, Home keeps the greeting, suggestions, quick actions, and Practice
choices above a compact composer within thumb reach. The surface uses 16px side
gutters and ends above the navigation dock. Available height is distributed between
suggestions, quick actions, and Practice with equal section spacing and a 12px minimum gap. The mobile mascot scales from 80px to 96px with viewport height; quick actions use 52px targets, 12px labels, and 18px icons.
The composer settles at the bottom
when space permits and stays reachable with a sticky bottom anchor on shorter
screens. Its empty writing row is 48px high and grows with the draft; attachment,
voice, language characters, and send controls retain 44px touch targets beneath
it. Your progress is a compact inline action. Home scrolling does not open the
progress sheet on mobile; Your progress and Explore all are explicit entry
points. Desktop keeps the anchored composer and gesture-driven sheet. The progress
entry point remains available outside booked coach hours, even when Practice
choices are hidden.

Journey recommendations on Home belong to the header, directly below Today and above L2. Use the existing primary-colored text-link treatment and arrow, with a 44px hit area; do not add another outlined capsule. Keep spacing from the header fixed rather than deriving it from the composer position. Your progress also shows unenrolled Journeys, with a lock and a short requirement when unavailable, or a manual Start action when unlocked. Header invitations add a softly tinted icon with a brief transform/opacity wave, at most three times after arrival, and a separate 44px dismiss target. Keep the label still; pause motion during hover/focus and disable it for reduced motion. Persist invitation cooldowns per Learning Profile, independently of manual discovery.


## Shared interaction rules

These rules came out of the November 2026 UI audit and apply across domains.

**Selection.** Single-choice questions use radio semantics (`role="radio"` in a `radiogroup`, arrow keys move and select) with a round marker; multiple-choice questions use checkbox semantics with a square tick marker. Selected cards share one tint and border, and counts read "N of M selected". `expo/src/components/choice.tsx` owns these primitives; questions may vary card content, never the selection cues.

**Onboarding shell.** Every step shares one top bar (global step count and progress, Cancel for an additional language) and one solid footer (labelled Back on the left, the step's primary action on the right) from `onboarding-chrome.tsx`. Content reserves the footer's height plus the safe area. The schedule designer keeps its expressive header but shows the same progress and labels its exit Back (setup) or Cancel (editing). Its final action is Continue during setup, because setup only drafts the schedule. The summary lists every meaningful choice with an Edit action that returns to that step and comes straight back. Steps move in the chosen direction through `AnimatePresence custom`, exit in about 120ms, enter in about 200ms, and scroll to the top.

**Full-screen surfaces.** Readers and focused sessions use a full-screen overlay: the covered app and dock become `inert`, focus moves into the surface and returns on close, Escape closes it unless a nested surface owns Escape, and `useHistoryDismiss` makes browser Back close it. They are not modal dialogs, so the L2 companion stays usable above them.

**Layers.** Dock 40; dialogs, sheets and full-screen surfaces 50; the companion and the onboarding footer 60; companion flight 70. The companion yields to modal dialogs: when a Radix modal hides the rest of the page, the companion layer becomes invisible and non-interactive instead of floating above the dialog.

**Sheets.** Phone overlays are bottom-anchored with a grab handle, rounded top corners and safe-area padding. Adaptive sheets on wider web layouts become centered dialogs. Actions that open another surface or navigate wait for the Sheet’s dismissal to finish.

**Nested controls.** A card that navigates exposes one title link or button with a stretched hit area; actions inside the card are siblings above it and never trigger card navigation.

**Deletion and undo.** Hard deletes (ordinary Terms) are confirmed and say they cannot be undone. Soft deletes (Readings) act immediately and offer an 8-second Undo backed by a real restore. Everyday 1000 Terms are removed from the Library while Journey progress is kept, and the copy says so. Toasts sit above the floating dock.

**Touch targets.** Icon controls are at least 40px; icon-size `Button`s reach 44px on coarse pointers through an invisible hit area. Do not shrink a control below 36px visually.

**Chat identity.** An optimistic message keeps its render key when the persisted copy arrives (matched by the turn's client id, which the first coach reply also carries). Only messages that arrive during the current view animate in; history never replays entry motion. Sending never disables the draft field.

**Term status.** One map owns labels, colors and icons for New, Learning, Practicing, Confident and Mastered, using semantic tokens so light and dark stay readable.

**Battery.** One mapping in `language-battery.tsx`; an empty Battery is neutral, not a warning.

**Motion tokens.** JS motion reuses `expo/src/platform/sensory/motion.ts`, which mirrors the CSS `--ease-*` and `--duration-*` tokens. A global `MotionConfig reducedMotion="user"` removes transform and layout animation for learners who ask for reduced motion; repeating loops still branch explicitly and are finite unless they communicate live state.

**Examination time.** The examination clock is time on task: it stops while paused or away and resumes from the saved total. Partial results lead with how many tasks were assessed and show a score only when at least half were.

## Independent examinations

Examination setup opens in a compact dialog over the current surface. Beginning
opens a dedicated, quiet workspace using the app's typography, colors, inputs,
and buttons. Center the task beneath a horizontal section navigation with icons.
Show one question at a time, including within a shared reading or listening
passage, with Previous/Continue navigation and an elapsed clock. Keep one
essential instruction; do not repeat it above the response control. Reading
passages sit beside the question on desktop and above it on mobile; long texts
scroll within a bounded panel. Listening scripts stay hidden.

Writing and recording controls stand alone without a coach composer, Production
Dock, hints, Daily Mood overlay, or companion interruptions. Recording shows a
live microphone waveform. Pause and exit controls are explicit; confirm
submission and leaving an unfinished attempt. Results show a compact skill
summary, level recommendation, and brief L2 feedback. Expandable detail contains
task evidence and further feedback. Missing evidence stays visibly incomplete;
a level recommendation is separate from a skill score and never implies an
official certification.

Examination answers autosave with a quiet status beside the question count. Leaving an active examination confirms that it can be resumed. The setup dialog offers resume and expandable past reports. Results show the saved level, progress change, and next eligible date; moving to a lower level requires confirmation that its progress starts at zero.

## V3 Navigation, Chat Cards & Multi-Channel Roleplay

**Navigation & Library.** Navigation has four spaces (Home, Practice, Library and Plan; see Navigation). Library groups saved material under two segments: **Words & phrases** and **Readings** (imported readings and saved Reading Lab pieces). On the phone, Practice lists unfinished practice first, then ways to practise, then your words (review and Everyday 1000), then Challenges as rows whose mark is their number of days. Opening a challenge shows its days as a path to the final test. The page fades out behind the composer and tab bar, so text never reads through the glass.

**Reloadable inline chat cards (`card_v2`).** Structured coaching actions inside Main Chat—phrase packs, plan proposals, activity launches, Challenge offers, and real-world attempt receipts—render as single-surface inline cards that survive reloads via durable action receipts. Tapping an action shows settled confirmation in place without duplicating cards or losing conversation scroll position; stale proposals explain why they no longer apply.

**Multi-channel Roleplay.** Roleplay supports **Practice Call**, **Practice Text**, and **In Person** channels. Practice Calls open with a concise pre-call brief (up to three concrete goals), play counterpart speech with a collapsed-by-default transcript and an explicit in-character repair button (*Può ripetere?*), keep voice dictation primary with a quiet typing fallback, and end in a turn-annotated review (*Worked* / *Try again* / *Uncertain*) with one-tap linked retries. Practice Texts use a compact messaging thread with inline translation, audio replay, and quick repair without leaving the channel.
