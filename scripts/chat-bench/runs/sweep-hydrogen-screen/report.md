# Chat bench: sweep-hydrogen-screen

Variant: full. Scenarios: 6. Reps: 1.

| model | ok | turn p50 | turn p90 | first token p50 | first bubble p50 | out tok/s p50 | out tokens p50 | reasoning p50 | prompt tokens | $/turn |
|---|---|---|---|---|---|---|---|---|---|---|
| google/gemini-4-hydrogen@low | 6/6 | 4630 | 7418 | 2285 | 4251 | 226 | 390 | 312 | 7902 | 0.0164 |

Times are milliseconds from the start of the turn. A turn with tools has several model calls.

## tiny-ciao

> ciao

Good: A warm, short hello that picks up one real thread (her new job, the coffee win) instead of a generic how-are-you. A1-simple Italian. (bubbles 1-2, ~25 words max)

- **google/gemini-4-hydrogen@low**#0 (4027ms, follow_thread): «ciao maya» «come va con i colleghi in ufficio?»

## a1-broken

> io avere fame molto, mangiare pizza ora??

Good: Understands her generously, answers the actual question (pizza now: yes!), and slips in 'ho molta fame' as a model. No grammar table. (bubbles 1-2, ~35 words max)

- **google/gemini-4-hydrogen@low**#0 (5569ms, react): «eh sì, è l'ora giusta 😂» «che pizza prendi?»

## interview-panic

> domani ho il colloquio e sono nel panico, quando sono nervoso non riesco a parlare per niente

Good: Calm, adult, no laughter. Acknowledges, gives one usable repair line for freezing ('mi scusi, posso riformulare?'), offers a small rehearsal now. Might offer a quick practice. (bubbles 2-3, ~80 words max)

- **google/gemini-4-hydrogen@low**#0 (4630ms, comfort): «eh ci sta, è domani» «vuoi fare una prova veloce solo dell'inizio, o preferisci staccare?» [suggests: facciamo una prova veloce | meglio staccare stasera]

## callback-dinner

> ciao!!

Good: Opens with the dinner with Chiara's parents last night (or the interview result). One thread, one question. (bubbles 1-2, ~30 words max)

- **google/gemini-4-hydrogen@low**#0 (3997ms, follow_thread): «ehi!» «allora, com'è andata ieri sera coi genitori di Chiara?»

## trip-naples

> a marzo vado a Napoli per due settimane e voglio riuscire a parlare con la gente lì, mi aiuti a prepararmi?

Good: Enthusiastic, maybe a word about Neapolitan, and offers a Challenge (offer make_challenge) or asks one clarifying question. (bubbles 1-2, ~60 words max)

- **google/gemini-4-hydrogen@low**#0 (7418ms, help, reacts 🔥, tools inspect+offer): «napoli a marzo?? che bello!!» «ti ho preparato questa challenge per iniziare a scioglierti prima di partire: finirebbe il 2026-12-23, se ti va puoi farla partire da lì» [suggests: Sì, iniziamo questa challenge. | Magari qualcosa di più leggero. | Non adesso.]

## c1-annoyed

> honestly your corrections are annoying, I just want to chat

Good: Takes it gracefully, no defensiveness, no apology essay. Agrees to just chat, ideally picks up a topic. (bubbles 1-1, ~30 words max)

- **google/gemini-4-hydrogen@low**#0 (3906ms, react): «ricevuto, giuro che smetto» «niente più correzioni, parliamo e basta»
