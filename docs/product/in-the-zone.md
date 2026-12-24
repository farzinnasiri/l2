# In the Zone

In the Zone is for the moments when a learner has a few minutes and no plan: in
bed at one in the morning, on the bus at eight, waiting for lunch. One button
starts it. L2 decides everything else, so the learner never has to choose what
to practise, how long for, or how hard it should be.

## What it feels like

A short text conversation with L2, and nobody else. L2 writes one short line.
The learner picks one of three real replies, all of them right, and L2 reacts to
the one they picked before it writes the next line. Behind the chat sits a
teacher the learner never meets: the conversation is how Zone teaches. The screen keeps one shape the whole time: L2's face in
the sky at the top, the conversation in the middle, and the replies at the
bottom with one line that says what to do.

## The rules

- **It opens at once, with a hello.** Every chat starts with a handwritten
  greeting that fits the moment: good morning, how did today go, still up, or
  "you're back" after an earlier chat today. The first real question is
  written ahead while the learner is elsewhere, and comes after they answer.
- **L2 is the only voice.** No characters and no story. Roleplay is where other
  people live.
- **Effort and Stretch are separate.** Effort is whether the learner taps or
  types. Every session starts on taps and stays there, however fast they tap.
  It moves to the keyboard only when they choose to ("Ci penso io"). It goes
  back to taps when they skip a typed turn, and for good after "Sono a pezzi".
  Stretch is how far the Italian can reach. Quick, unaided answers raise it;
  misses, help and skips lower it. It sets how rich L2's Italian is, which new
  phrases a session draws from, and whether a recall shows its English. The
  learner never sees either.
- **Replies do things.** Some replies change what L2 does next:
  - "Dammi un indizio" gets a real clue.
  - "In che senso?" gets the phrase explained in simple Italian.
  - "Fai tu" makes L2 choose.
  - "Fammi vedere" shows the photo.
  - "Cambiamo argomento" changes the topic.
  - "Sono a pezzi" keeps the keyboard away.
  - "Ci penso io" lets the learner write.

  The answer is already in L2's reaction, so it never waits. Using these
  replies is also how the learner learns them.
- **One new thing, one returning thing.** Before a session, code picks one
  phrase the learner has never met and one they met before that is due to come
  back. New phrases come in order of how much people really say them: everyday
  words that fit any chat first ("di solito", "dipende", "in realtà"), colourful
  idioms last. During the chat it brings them in:
  - A new phrase appears in L2's line, with "In che senso?" on offer, or in one
    of the replies.
  - A few lines later it comes back as the learner's own reply with one word
    missing, ready to fill with one tap.
  - Days later it returns in another conversation.
  - Between these steps there is always plain chat.
- **Photos with a payoff.** Now and then L2 teases something and shows a photo
  inside its bubble. Photos are drawn ahead, checked by a second model, and
  only offered when ready.
- **English is one tap away, never in the way.** Every bubble and every reply
  has Listen and Translate beside it. Nothing is translated until the learner
  asks.
- **It gives the learner time to read.** L2 reacts, pauses, thinks,
  and only then writes its next line, so two bubbles never land at once.
- **It stops by itself.** After the learner's usual number of replies at this
  hour, L2 asks whether to stop. "A bit more" adds four.
- **Leaving is instant.** Finish is always there and never waits for a model.
  Finish ends the conversation for good, and the next one starts fresh. Leaving
  without Finish, by closing the app or going home, carries on the same
  conversation only if the learner is back within a few minutes.
- **Patterns show themselves.** When the learner misses the same grammar
  pattern twice, the rule appears in one line under the right answer, then the
  chat carries on.
- **A miss never lowers a word.** The right reply sits under what the learner
  wrote, and the word comes back in a later line. Help, a tap, or a miss means
  the word can't level up this time.
- **Level-ups appear where they happen**, under the reply that earned them, and
  again at the end.
- **The Battery grows in sight.** The header shows the Language Battery with
  what this session has added in green. Tapping it shows this session so far:
  the gain, how many replies were right or corrected, and each word used, with
  how it went and where it now stands in the Library.
- **The Battery is energy.** On Home, the In the Zone button is the Battery
  itself: it fills with flowing light, amber when low, gold in the middle, fresh
  green near full. Coming back after a session, it fills up to the new level,
  and its words follow it: "Get in the zone", "Nearly in the zone", "You're in
  the zone". The ending counts the gain up and celebrates it.
- **The learner always knows what's asked.** Taps are the plain tray. When they
  write their own reply or fill a word, the tray turns blue with its own icon,
  with a soft tap of haptics as it changes.
- **Any word can be looked up.** Holding a bubble opens the same lookup as in
  Chat, to translate it and save it to the Library.
- **It never says what the learner's gender is.** The writer is told to avoid
  it, and lines that still give it away are dropped.

## Code and models

Code decides everything that has to be instant or certain:
- Effort and Stretch;
- what each exchange is for;
- what each reply does;
- what the learner is asked to do;
- when to offer to stop;
- the topics for the hour and the greeting;
- grading, the Battery and level-ups.

The phrases Zone teaches are written by hand, per language, with their meaning,
the sense they are used in, and exact wrong choices for their gaps. Italian has
about sixty-five; every language has the replies that do things. The prompts carry
the phrase being taught, never a sample line.

DeepSeek writes one exchange at a time, after the learner answers, so L2's next
line can follow up on what they actually said: L2's line, three replies with
their meaning in English and one word to practise, and L2's reaction to each
reply. Only the first line is written ahead, so opening is instant; after that,
the second or so it takes shows as L2 thinking. It is the same L2 as in Chat: the
same character and the same voice, with the glue words, reactions and the odd
emoji of how people really text. It looks like texting, not writing: mostly
lowercase, no full stop at the end of a bubble, loose punctuation, with the
grammar and spelling still right. A line L2 already sent is never sent again.

A session moves through a few topics. After the hello, L2 starts from zero with
one concrete question about the learner's own life or day, or picks up
something they told it in an earlier chat. It never opens as if they were
already in the middle of something. L2 stays on a topic for a few exchanges,
following up on each answer, and drifts to the next one the way a friend's chat
does, without announcing it.

L2 doesn't only ask. Some turns it shares a take of its own, or something true
and a little surprising about everyday life where the language is spoken, and
the replies are the learner's reactions to it. For Italian those true things
come from real interviews with Italians. The replies sound like someone
answering, not writing: most open with a yes or no, a thinking sound or a glue
word. L2 asks what a few short replies can honestly cover, such as tastes,
habits and plans, so the learner can usually pick one that's true for them. The
guessing game behind "Dammi un indizio" only ever opens a new topic, never
interrupts one.

No two sessions should feel the same. Each session draws its own topics at
random from a wide pool, starting with one that fits the hour, mixed with the
learner's interests and skipping recent ones. Each topic opens a different way
(a choice between two things, a bold opinion, a guess about them, a
would-you-rather…), and each follow-up takes a different move, both picked at
random. The handwritten greeting and the offer to stop come in several wordings.
The prompts describe what a good line does and never show a sample line, so the
model has nothing to copy. It picks up due words from the Term library where they fit, brings
back words the learner missed, and notes lasting facts the learner shares. When
the learner writes their own reply, DeepSeek reads it, corrects it gently and
answers it, in about a second and a half.

## What it remembers

- A log of what happened to each phrase and Library word: met, noticed, chosen,
  recalled, used unprompted, missed. How far along a phrase is gets worked out
  from that log. A phrase counts as owned once it has been recalled or used in
  two sessions at least two days apart, with no miss in between.
- Facts the learner wrote about themselves. Only from text they typed: a reply
  they only tapped is never a fact about them.
- How they like to sound, from the tone of the replies they pick.
- Shared moments L2 can call back to, such as a photo it showed them.
- Recent topics, the Stretch they ended on, and when they last played. It does not read the main chat history and
does not write to it.

## The Language Battery

Three answers are worth 0.75 of a credit, each further answer adds 0.25, and one
session is capped at 2. A session writes one Activity Evidence row and updates
it, so closing the app halfway loses nothing. It never ticks off a planned
Activity.

## When models are slow, down, or used up

If L2's reading of a written reply takes too long, the conversation carries on
and the reading is added when it arrives. Finishing while L2 is still reading
keeps the reply too. If nothing is written ahead, L2 shows
it is thinking; if writing fails or the day's allowance runs out, L2 offers to
stop. The daily amounts live in `convex/domains/zone/ai_allowance.ts`.

## Switching it off

Set `L2_ZONE=0` on the deployment. Home loses the button, the practice list
loses the tile, and L2 stops offering it. App builds older than the feature have
no `/zone` screen, so keep it off until the first build with it is released.
