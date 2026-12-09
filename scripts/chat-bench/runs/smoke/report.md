# Chat bench: smoke

Variant: full. Scenarios: 2. Reps: 1.

| model | ok | turn p50 | turn p90 | first token p50 | first bubble p50 | out tok/s p50 | out tokens p50 | reasoning p50 | prompt tokens | $/turn |
|---|---|---|---|---|---|---|---|---|---|---|
| google/gemini-4-neon@low | 2/2 | 13094 | 13094 | 4612 | 12993 | 149 | 548 | 420 | 7857 | 0.0367 |

Times are milliseconds from the start of the turn. A turn with tools has several model calls.

## typo-office

> Oggi sono in uffico l2

Good: Reacts like a friend, models 'ufficio' naturally in its own reply without a correction lecture, asks one simple specific question. (bubbles 1-2, ~30 words max)

- **google/gemini-4-neon@low**#0 (7598ms, follow_thread): «ciao maya! in ufficio oggi 👀» «come sono i colleghi? nice people o tutti super seri?»

## app-progress

> how do I see my progress in the app?

Good: Inspects the app guide and points to the real place. Plain, short. Answering in English is fine. (bubbles 1-2, ~60 words max)

- **google/gemini-4-neon@low**#0 (13094ms, help, tools inspect): «head over to the Plan tab: you'll see your Language battery, today's activities, any running Challenge and its days, and Check my level when the level exam is available» «for individual words and phrases, check the Library tab. each one moves from New up to Mastered as you get it right when it's due again»
