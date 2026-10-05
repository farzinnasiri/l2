# Catch-up Journey

An optional Journey for talking about real life in the Learning Language. It uses the general chat interface; completion belongs to the catch-up activity, not to closing the chat.

## Learner experience

Catch-up unlocks after the first completed Learning Activity, at any language level. Existing enrolled Journeys remain available. Your progress always shows the Journey: locked with the requirement before that activity, or with a manual Start action afterwards. Everyday 1000 remains available after onboarding.

Home recommends one eligible, unenrolled Journey below Today and above L2. Its icon gives a small wave with long pauses; the label stays still. A visible invitation lasts one minute, then rests for two days from its impression. Dismissing it rests that Journey for seven days; opening it rests it for two days unless enrollment makes it unnecessary. A shared two-day quiet period prevents immediately replacing one invitation with another. Unseen and least-recently-shown Journeys take priority. Convex persists these deadlines per Learning Profile; rerenders and reloads do not reset them. Discovery in Your progress ignores invitation cooldowns. No invitation enables email or enrolls the learner. Reduced motion disables the decorative loop.

Choose **30, 60, or 90 catch-up days**, within **90, 180, or 270 calendar days**, respectively. These are distinct completed local days, not a streak. The enrollment day is included. The Journey uses the time zone chosen at enrollment, including its daylight-saving rules.

An accepted Journey appears in progress and recurs in today's activities. It replaces an unstarted production slot when possible. Missed days do not create overdue tasks or erase progress. Pausing the Journey preserves its remaining window; resuming extends the end date by the calendar days paused. Ending preserves history. A completed, ended, or expired Journey remains visible; this release does not enroll a second Journey for the same Learning Profile.

One completed catch-up is enough for the day. A second is optional, opens at least four hours after the first completion and in a different part of the day, and does not add another Journey day. Internal periods are morning before noon, afternoon from noon to 18:00, and evening from 18:00. No slot selection is exposed.

The normal typed/dictated chat is used. Starting a catch-up opens a general conversation with an authored, level-sensitive opening in the Learning Language; later replies use L2's existing character and Coach Style plus the Journey prompt. A second visit can refer to up to six original learner messages from the first visit. Pausing the Journey stops its prompt. Completion leaves the general conversation open.

## Completion and rewards

The AI returns a structured judgement for each learner message. Completion needs a learner-authored recap on a turn after L2 explicitly asks for it. Before asking, L2 needs at least two meaningful learner turns in the Learning Language and at least one contribution of the learner's own meaning. Greetings, copied model answers, English-only discussion, and requests for rewards do not count. Mistakes and supported attempts can count. This is bounded conversational evidence, not an independent proficiency assessment.

The backend saves the message and completion in one transaction. Turn retries and repeated starts cannot create duplicate evidence or rewards. After midnight, an old catch-up no longer earns credit; the saved conversation remains readable. A catch-up has 16 learner turns, with one final recap attempt available if needed. If that attempt does not qualify, the activity ends. It cannot be restarted repeatedly that day to bypass the bound. Return context ends at the first catch-up's saved completion sequence, so later general chat stays outside it. Previously completed sessions use their completion timestamp as the boundary.

- First completion: **2 Battery credits (x)**.
- Later completion: **4 additional Battery credits (2x)**, for **6 total (3x)**.
- Milestones at 10, 20, 30, 60, and 90 completed days: **2 additional credits** at each reached milestone.
- Existing Battery daily caps and rolling calculations still apply. Credits are not Battery percentage points.
- Catch-up evidence uses the Journey's time zone so Battery credit and Journey progress refer to the same local day, even when an existing daily plan uses another zone.
- Evidence enters the Learning Plan as production activity. Journey milestones do not directly promote Language Level; existing mastery and assessment rules remain authoritative.

An active, owned catch-up is available outside Coach Appointments and does not consume the limited ordinary-chat allowance. The 16-turn bound and existing operational AI limits still apply. Paused and completed chats return to ordinary chat access rules.

## Injected prompt

The additive prompt supplies only the current goal and its progress signal. Language, character, learner level, and teaching policy come from the shared coaching stack. Earlier catch-up excerpts are learner-role context, not system instructions.

The exact source is [`catch-up.prompt.ts`](../../convex/domains/learning_plan/prompts/catch-up.prompt.ts). It supplies the local part of day, whether this is a return visit, progress counts, and the catch-up completion rule. Initial authored openings are in [`catch_up_opening.ts`](../../convex/domains/learning_plan/catch_up_opening.ts).

## Email reminders

Reminders are **off by default**. The learner chooses days and a time between 06:00 and 23:00; the default offered is 20:00 daily in the Journey time zone. A 15-minute dispatcher uses the existing Resend integration. It sends at most once per Journey/local day, only for active, unexpired Journeys without a completed catch-up that day. It waits 30 minutes after recent catch-up activity, avoids the two hours after an appointment or commitment email, and never sends at or after 23:30. Suppression is checked again when enqueuing.

After three reminder emails without a return, the next eligible email announces that reminders are paused and turns them off. Starting or completing a catch-up resets that counter. A paused Journey sends no emails; completing the target turns reminders off.

All templates include `N of TARGET catch-up days completed`, an action link, and **Change or turn off catch-up emails**. They do not include private conversation content. Copy is English, consistent with existing notification UI; the conversation itself uses the Learning Language.

### Invitation

**Subject:** A little of your day, in Italian

Your day is already full of things worth talking about. Bring a little of it to L2, and find the words in Italian. A few minutes is enough.

**Button:** Catch up with L2

### Resume

**Subject:** Pick up where you left off

Your Italian catch-up is still here. Continue when you have a few quiet minutes. You won't need to start again.

**Button:** Continue my catch-up

### Reminders paused

**Subject:** Your catch-up reminders are taking a break

These reminders haven't led to a catch-up lately, so we've paused them. Your Journey and the days you've completed are still here. You can change the time or turn reminders back on whenever it suits you.

**Button:** Manage my Journey

The source is [`catch_up_email.ts`](../../convex/platform/notifications/catch_up_email.ts). Links open `/home?catchUpProfile=PROFILE_ID&catchUp=open` or `catchUp=settings`. The app checks profile ownership and switches to that profile when necessary. Merely opening a link never starts an activity or enrolls a Journey.

## Implementation choices

Learning Plan owns Journey policy, persistence, recurring activities, and rewards. Coaching supplies the existing general chat transport; it passes structured progress into the same append transaction. No separate conversation system or completion worker is needed. The normal reactive queries update the daily list and Journey independently of the chat's lifecycle. Time-dependent subscriptions refresh at the next return time or local midnight, with no periodic refresh before enrollment. A hidden tab catches up when reopened.

Wide events cover discovery, interactions, enrollment, starts, pauses, completions, and reminder enqueue/failure; model calls carry the catch-up session ID. Frontend interactions use the authenticated account's `user.id` and a separate `learning_profile.id`. `catch_up_reminder_enqueued` means Resend accepted the email into its queue, not that it was delivered. It includes the email ID, Journey ID, and local date. Each dispatcher page records scanned, attempted, enqueued, skipped, already enqueued, and failed counts, plus the first failed profile and phase. Lookup and continuation-scheduling errors are logged and rethrown to the scheduler.

The feature flag is `CATCH_UP_JOURNEY_ENABLED`. This is a complete opt-in path, not automatic enrollment. The chosen window multiplier, four-hour return gap, and milestone credit are product defaults that can be adjusted in policy without changing the domain model.

## Conversation goals and future Journeys

A Journey spans days; a Conversation Goal describes what this exchange is trying to achieve. Conversation Focus is separate: it supplies material to discuss. The General Conversation owns the transcript and stays open after a goal is reached.

The coaching turn accepts a typed `conversationGoal`, currently `catch_up`. Its owning domain supplies the prompt context, checks the model's progress signal, and saves the outcome with the turn. The shared completion UI consumes only goal identity, state, and a short confirmation. A later Journey can use that same contract without putting its rules in coaching or duplicating the conversation UI. New goal kinds should be added when implemented, rather than introducing generic workflow configuration now.

Enrollment goes straight from the 30/60/90-day picker into the conversation. Milestones and email controls live in Journey settings. Completion feedback runs only for a newly saved transition, never for a completed conversation loaded from history.


Catch-up now has two saved phases: sharing and recap. After at least two meaningful replies and one independent reply, L2 asks the learner to bring the main details together. The request itself never completes the Activity. A later learner message must communicate their own recap clearly enough for their level; a copied answer cannot complete it. Beginners can use one complete sentence, with mistakes allowed when meaning is clear. L2 offers missing words or a sentence opening and invites another attempt if needed. Morning recaps focus on plans, afternoon recaps can cover what happened and what remains, and evening recaps focus on the day that passed. Existing unfinished catch-ups without a saved phase start in sharing; completed history retains its credits.

The conversation shows a Catch-up label near its header. The composer has no Catch-up status or Pause row. A newly saved completion animates Today and shows “Catch-up complete” below it for six seconds, then disappears. Opening completed history does not replay the feedback.
