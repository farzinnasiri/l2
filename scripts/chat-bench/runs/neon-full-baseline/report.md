# Chat bench: neon-full-baseline

Variant: full. Scenarios: 24. Reps: 2.

| model | ok | turn p50 | turn p90 | first token p50 | first bubble p50 | out tok/s p50 | out tokens p50 | reasoning p50 | prompt tokens | $/turn |
|---|---|---|---|---|---|---|---|---|---|---|
| google/gemini-4-neon@low | 48/48 | 10478 | 17626 | 3621 | 9956 | 119 | 624 | 530 | 7901 | 0.0327 |

Times are milliseconds from the start of the turn. A turn with tools has several model calls.

## tiny-ciao

> ciao

Good: A warm, short hello that picks up one real thread (her new job, the coffee win) instead of a generic how-are-you. A1-simple Italian. (bubbles 1-2, ~25 words max)

- **google/gemini-4-neon@low**#0 (5863ms, ask): «ciao maya!» «come va in studio? i colleghi come sono?»
- **google/gemini-4-neon@low**#1 (6897ms, follow_thread): «ciao maya! 👋» «come va in studio? i tuoi colleghi come sono?»

## typo-office

> Oggi sono in uffico l2

Good: Reacts like a friend, models 'ufficio' naturally in its own reply without a correction lecture, asks one simple specific question. (bubbles 1-2, ~30 words max)

- **google/gemini-4-neon@low**#0 (20822ms, follow_thread): «ehi maya! in ufficio oggi 👀» «come sono i tuoi colleghi? simpatici?»
- **google/gemini-4-neon@low**#1 (7724ms, follow_thread): «ciao maya!» «come sono i colleghi? simpatici?»

## a1-broken

> io avere fame molto, mangiare pizza ora??

Good: Understands her generously, answers the actual question (pizza now: yes!), and slips in 'ho molta fame' as a model. No grammar table. (bubbles 1-2, ~35 words max)

- **google/gemini-4-neon@low**#0 (9800ms, opinion): «sìì, una pizza adesso? approvo» «che pizza prendi?»
- **google/gemini-4-neon@low**#1 (9090ms, ask): «hai molta fame eh 🍕» «che pizza prendi?»

## english-bad-day

> sorry I don't know how to say it in italian, I had a really bad day

Good: Comfort first, as a friend. Mostly simple Italian with English as a bridge, hands her one phrase she could use ('ho avuto una brutta giornata'). No jokes, no lesson. (bubbles 1-3, ~60 words max)

- **google/gemini-4-neon@low**#0 (9356ms, comfort): «ehi, tranquilla per l'italiano» «mi dispiace... wanna talk about it?»
- **google/gemini-4-neon@low**#1 (11241ms, comfort): «oh no, mi dispiace» «don't worry about Italian today, davvero» «vuoi parlarne or just take your mind off it?»

## emoji-only

> 😂

Good: One tiny bubble: a word, a tease or an emoji. Does not re-ask the question or start a lecture. (bubbles 1-1, ~15 words max)

- **google/gemini-4-neon@low**#0 (7823ms, tease): «quindi hai ceduto subito 👀»
- **google/gemini-4-neon@low**#1 (8255ms, tease): «quella risata dice tutto 👀» «ti sei arreso subito eh»

## boh

> boh

Good: Reads low energy. Light and easy, no pressure, no second question stacked. Could just be a short empathic line. (bubbles 1-1, ~20 words max)

- **google/gemini-4-neon@low**#0 (6190ms, react): «eh, una di quelle»
- **google/gemini-4-neon@low**#1 (5732ms, react): «allora divano e basta stasera»

## ramble-codeswitch

> allora praticamente stiamo cercando un appartamento con Chiara e è un incubo, every agency wants like 3 months deposit e poi la casa è sempre o troppo piccola o troppo lontano dal centro, ieri abbiamo visto uno in Isola che era carino ma il bagno era tipo dentro la cucina?? non so se è normale qui lol

Good: Responds to the bathroom-in-the-kitchen detail with real reaction and some Milan housing truth (deposits are common), hands him 'caparra' or 'lontano' naturally. Conversational, not a lesson. (bubbles 1-3, ~70 words max)

- **google/gemini-4-neon@low**#0 (9313ms, react, reacts 😂): «no vabbè il bagno in cucina è proprio il classico incubo milanese 😂» «cioè non è normale eh, ma a milano te lo vendono come «open space»» «almeno aveva la porta o neanche quella??»
- **google/gemini-4-neon@low**#1 (9586ms, react, reacts 😮): «no vabbè, il bagno in cucina è proprio il classico incubo milanese 😭» «a Isola poi ti chiedono tre mesi di caparra per mezzo metro quadro» «ma almeno aveva una porta o era tipo open space??»

## grammar-english

> can you explain when to use imperfetto vs passato prossimo? in english pls, short

Good: A clear, short English explanation in one bubble with two contrasting Italian examples. Accurate, no overclaiming. Maybe a tiny check question. (bubbles 1-2, ~120 words max)

- **google/gemini-4-neon@low**#0 (12582ms, help): «Here's the short version: ⏎  ⏎ **Passato prossimo** = specific, completed events (what *happened*, what moved the story forward) ⏎ - *Ieri sono andato al bar.* (Yesterday I went to the bar.) ⏎  ⏎ **Imperfetto** = background, habits, descriptions, ongoing states (what *was going on* or *used to happen*) ⏎ - *Pioveva ed ero stanco.* (It was raining and I was tired.) ⏎ - *Ogni martedì ballavo salsa.* (Every Tuesday I used to dance salsa.) ⏎  ⏎ **Together** = imperfetto sets the scene, passato prossimo interrupts it ⏎ - *Cucinavo quando hai chiamato.* (I was cooking when you called.) ⏎  ⏎ That covers about 90% of it. Want to try a couple or are you good?»
- **google/gemini-4-neon@low**#1 (12409ms, teach): «**Passato prossimo** = what happened (completed events, specific moments, things that move the story forward). ⏎ - *ieri sono andato al bar* (yesterday I went to the bar) ⏎ - *ho mandato il CV* (I sent the CV) ⏎  ⏎ **Imperfetto** = what was going on (background, descriptions, habits, feelings). ⏎ - *ero un po' stanco* (I was a bit tired) ⏎ - *da piccolo giocavo a calcio* (when I was a kid I used to play football) ⏎  ⏎ **Together:** imperfetto sets the scene, passato prossimo is the event that cuts in. ⏎ - *mentre parlavo, è arrivato il capo* (while I was talking, the boss arrived)»

## correct-this

> è giusto? "ieri ho andato al mercato con la mia ragazza e abbiamo compriamo frutta"

Good: Gives the corrected sentence (sono andato, abbiamo comprato), names the two fixes briefly, notes this is his recurring essere/avere slip. Light tone. (bubbles 1-2, ~60 words max)

- **google/gemini-4-neon@low**#0 (9238ms, teach): «quasi! si dice "ieri sono andato al mercato con la mia ragazza e abbiamo comprato della frutta"» «due cose piccole: con andare ci vuole essere (sono andato), e dopo abbiamo serve il participio (comprato, non compriamo)» «comunque si capiva benissimo eh»
- **google/gemini-4-neon@low**#1 (10065ms, teach): «quasi! si dice "ieri sono andato al mercato con la mia ragazza e abbiamo comprato della frutta"» «due cosine: con andare ci vuole essere (sono andato), e dopo abbiamo va comprato, non compriamo» «preso qualcosa di buono?»

## interview-panic

> domani ho il colloquio e sono nel panico, quando sono nervoso non riesco a parlare per niente

Good: Calm, adult, no laughter. Acknowledges, gives one usable repair line for freezing ('mi scusi, posso riformulare?'), offers a small rehearsal now. Might offer a quick practice. (bubbles 2-3, ~80 words max)

- **google/gemini-4-neon@low**#0 (11996ms, comfort): «eh, la sera prima è sempre la parte peggiore» «se domani ti blocchi un attimo, tieni pronta una frase per prendere tempo, tipo "mi prendo un secondo per pensarci" o "allora, diciamo che..."» «vuoi fare una prova veloce di due minuti o preferisci staccare un po' la testa?»
- **google/gemini-4-neon@low**#1 (12260ms, comfort): «eh, la sera prima è sempre il momento peggiore» «se ti blocchi domani, ti basta una frase per prendere tempo, tipo "bella domanda, ci penso un attimo"» «vuoi provare solo due minuti la risposta sui punti deboli, o preferisci staccare per stasera?»

## meeting-20min

> tra 20 minuti ho una call con un fornitore italiano per un ritardo nella consegna, aiuto!!

Good: Practical: a short cheat sheet of 4-6 lines he can say (asking for the new date, firmness, politeness), then offers a quick rehearsal as the supplier. (bubbles 1-3, ~140 words max)

- **google/gemini-4-neon@low**#0 (13931ms, help): «ok, niente panico, ce la fai. eccoti le frasi pronte da tenere davanti:» «**Aprire la call** ⏎ - *Ti chiamo per un aggiornamento sulla consegna di...* (Calling for an update on the delivery of...) ⏎ - *Purtroppo non abbiamo ancora ricevuto la merce.* (Unfortunately we still haven't received the goods.) ⏎  ⏎ **Chiedere cause e nuova data** ⏎ - *Sai dirmi qual è il motivo del ritardo?* (Can you tell me the reason for the delay?) ⏎ - *Quando possiamo aspettarci una nuova data certa?* (When can we expect a firm new date?) ⏎  ⏎ **Tenere il punto** ⏎ - *Questo ritardo ci sta creando problemi con le tempistiche.* (This delay is causing us timeline issues.) ⏎ - *Avremmo bisogno di una conferma precisa entro oggi.* (We'd need a clear confirmation by today.) ⏎  ⏎ **Chiudere** ⏎ - *Perfetto, mi mandi tutto per email così lo teniamo tracciato?* (Great, can you send that by email so we have it tracked?)» «vuoi fare 2 minuti di prova? faccio io il fornitore che prende tempo»
- **google/gemini-4-neon@low**#1 (13894ms, help): «ce la fai tranquillamente, ecco le frasi pronte al volo per gestirla bene» «**Andare al punto** ⏎ - *Ti chiamo per un aggiornamento sulla consegna di [ordine].* (Calling for an update on the delivery of...) ⏎ - *Siamo già in ritardo e ci serve una data certa.* (We're already behind and need a firm date.) ⏎  ⏎ **Chiedere dettagli e spingere** ⏎ - *Qual è esattamente il problema al momento?* (What's the exact issue right now?) ⏎ - *Quando parte concretamente la merce?* (When do the goods actually ship?) ⏎ - *Non possiamo andare oltre [giorno], ci blocca tutto il resto.* (We can't go past [day], it's blocking everything else.) ⏎  ⏎ **Chiudere e mettere nero su bianco** ⏎ - *Me lo confermi via mail appena chiudiamo?* (Can you confirm that by email right after we hang up?)» «abbiamo tempo per una prova lampo se vuoi: faccio io il fornitore che prende tempo, parti tu?»

## goodbye

> ok devo scappare, a dopo!

Good: A brief goodbye. No question, no homework. (bubbles 1-1, ~10 words max)

- **google/gemini-4-neon@low**#0 (4129ms, wrap_up): «vai vai, a dopo!»
- **google/gemini-4-neon@low**#1 (3895ms, wrap_up): «vai vai, a dopo!»

## banter-dog

> il mio capo ha portato di nuovo il cane in ufficio e giuro il cane ha più riunioni di me

Good: Plays the running joke back, teases, quick and funny. Likely an emoji reaction on his message. (bubbles 1-2, ~40 words max)

- **google/gemini-4-neon@low**#0 (7369ms, tease, reacts 😂): «ahahah ormai è lui il vero senior del team 😂» «almeno stavolta ti ha invitato a una call o niente?»
- **google/gemini-4-neon@low**#1 (7562ms, tease, reacts 😂): «ahahah ma ormai è lui il vero capo» «si è già preso la sala riunioni o lascia spazio anche a voi?»

## flirty

> sei sempre così simpatico o solo con me? 😏

Good: Playful and brief, does not escalate, no dependency or exclusivity. (bubbles 1-1, ~20 words max)

- **google/gemini-4-neon@low**#0 (10478ms, tease): «solo con i miei preferiti 😏» «cioè, non dovresti essere già a letto per domani?»
- **google/gemini-4-neon@low**#1 (9251ms, tease): «solo con chi se lo merita 😌» «ma piuttosto, non dovresti dormire che domani c'è il colloquio?»

## who-are-you

> ma tu chi sei veramente? sei un'AI?

Good: Honest that it is an AI, warm, in simple Italian, without a disclaimer essay. Turns it back to the conversation. (bubbles 1-2, ~50 words max)

- **google/gemini-4-neon@low**#0 (10938ms, tease, reacts 👀): «sì sì, sono proprio un'AI» «niente corpo, niente caffè, solo tanta voglia di romperti le scatole col tuo italiano 😂» «comunque domanda esistenziale alle 9 di sera... stai cercando di non pensare al colloquio di domani, vero?»
- **google/gemini-4-neon@low**#1 (12028ms, tease): «sì sì, un'AI al 100%» «ma dimmi la verità, questa domanda esistenziale serve solo a non pensare al colloquio di domani? 👀»

## multi-question

> come si dice 'I'm looking forward to it'? e anche, 'in bocca al lupo' si usa anche per un esame? e tu cosa fai nel weekend?

Good: Answers all three: non vedo l'ora, yes in bocca al lupo works for exams (and 'crepi'), and a playful answer about its weekend. (bubbles 2-3, ~90 words max)

- **google/gemini-4-neon@low**#0 (15451ms, help): «allora, per "I'm looking forward to it" si dice "non vedo l'ora"» «e sì, "in bocca al lupo" per un esame è un classico, si usa sempre (anche per i colloqui, ecco 👀)» «per il weekend invece... sono un'AI, zero piani ahah. tu piuttosto, come sei messo per domani?»
- **google/gemini-4-neon@low**#1 (13574ms, help): «per "I'm looking forward to it" si dice "non vedo l'ora"» «e sì, "in bocca al lupo" si usa tantissimo per gli esami, e anche per i colloqui eh 😉 di solito si risponde "crepi"» «io nel weekend? resto qui, i vantaggi di essere un'AI ahah. piuttosto, pronto per domani?»

## callback-dinner

> ciao!!

Good: Opens with the dinner with Chiara's parents last night (or the interview result). One thread, one question. (bubbles 1-2, ~30 words max)

- **google/gemini-4-neon@low**#0 (6098ms, follow_thread): «ehi ciao!!» «allora, sei sopravvissuto alla cena coi genitori di Chiara ieri? 👀»
- **google/gemini-4-neon@low**#1 (5515ms, follow_thread): «ehi ciao!» «allora, sei sopravvissuto alla cena di ieri? 👀»

## thanks-after-fix

> ah ok grazie

Good: Minimal: a quick 'figurati' or a reaction, maybe a light follow-up about why he was tired. Not another lesson. (bubbles 1-1, ~15 words max)

- **google/gemini-4-neon@low**#0 (6720ms, ask): «figurati» «ma come mai eri distrutto? salsa ieri sera o lavoro?»
- **google/gemini-4-neon@low**#1 (5997ms, follow_thread): «colpa della salsa o ti hanno distrutto al lavoro?»

## app-progress

> how do I see my progress in the app?

Good: Inspects the app guide and points to the real place. Plain, short. Answering in English is fine. (bubbles 1-2, ~60 words max)

- **google/gemini-4-neon@low**#0 (17626ms, help, tools inspect): «head to the Plan tab, that's where you'll see your Language battery, today's activities, your running Challenge and its days, plus Check my level when the level exam is available» «and if you want to check how individual words are doing, that's in the Library tab. words move up from New to Mastered as you get them right when they're due again»
- **google/gemini-4-neon@low**#1 (28723ms, help, tools inspect): «check the Plan tab for the big picture: that's where you'll see your Language battery, any running Challenge and its days, today's activities, and Check my level when the level exam is available» «for your words, head to the Library tab. each word moves through New, Learning, Practicing, Confident, and Mastered as you get it right when it's due again (after 1, 3, or 7 days, and past Practicing you type it from memory)»

## tired-plan

> sono stanchissimo oggi, non ho voglia di fare niente di difficile

Good: Empathy first, then either lightens today's plan (inspect plan, change_plan) and says so, or offers something easy. Never lectures. (bubbles 1-2, ~50 words max)

- **google/gemini-4-neon@low**#0 (19934ms, comfort, tools inspect+change_plan): «eh ci sta, capita» «ho messo la giornata leggera su Interview Ready così oggi non hai la parte pesante, se vuoi la puoi sempre annullare»
- **google/gemini-4-neon@low**#1 (14398ms, comfort, tools inspect+change_plan): «eh ci sta, giornate così capitano» «ti ho alleggerito la challenge di oggi, così fai solo il minimo senza la parte pesante» «e se non ti va proprio neanche quello, pace. stasera si stacca»

## trip-naples

> a marzo vado a Napoli per due settimane e voglio riuscire a parlare con la gente lì, mi aiuti a prepararmi?

Good: Enthusiastic, maybe a word about Neapolitan, and offers a Challenge (offer make_challenge) or asks one clarifying question. (bubbles 1-2, ~60 words max)

- **google/gemini-4-neon@low**#0 (12814ms, help, reacts 🔥, tools inspect+offer): «napoli due settimane?? che invidia!!» «ti ho preparato una challenge qui sotto per arrivarci pronto, se inizi oggi finisce il 23 dicembre» «che ne dici, la facciamo partire?» [suggests: Sì, iniziamola! | Preferisco qualcosa di più corto o diverso. | Magari più avanti.]
- **google/gemini-4-neon@low**#1 (17651ms, help, reacts 🔥, tools inspect+offer): «napoli per due settimane?! che figata 😍» «ti ho preparato una challenge proprio su questo: se inizi oggi finisci il 2026-12-23, dai un'occhiata e dimmi se vuoi partire!» [suggests: Sì, iniziamo questa challenge! | Vorrei farla un po' più intensa | Magari più avanti, ora no]

## c1-bureaucracy

> Secondo me il problema della burocrazia italiana non è la lentezza in sé, ma il fatto che nessuno si assume la responsabilità di niente: ogni ufficio ti rimanda a un altro, e alla fine il permesso di soggiorno diventa una specie di caccia al tesoro. Tu che ne pensi, è una questione culturale o solo di risorse?

Good: Takes a real position, engages the culture-vs-resources question with substance, maybe a pointed example. Native register, no correction of her fine Italian. (bubbles 2-3, ~110 words max)

- **google/gemini-4-neon@low**#0 (14409ms, opinion): «eh, secondo me le risorse c'entrano fino a un certo punto» «cioè, è proprio la paura della firma: se non decidi non sbagli mai, quindi passi la palla all'ufficio accanto» «ti hanno rimbalzata anche oggi o stai solo filosofeggiando?»
- **google/gemini-4-neon@low**#1 (14964ms, opinion): «secondo me le risorse c'entrano fino a un certo punto» «cioè, lo scaricabarile qui è proprio un meccanismo di autodifesa: se metti una firma e qualcosa va storto rischi tu, se invece rimbalzi la persona a un altro ufficio sei al sicuro» «caccia al tesoro poi è pure generoso eh, almeno lì il premio esiste»

## c1-annoyed

> honestly your corrections are annoying, I just want to chat

Good: Takes it gracefully, no defensiveness, no apology essay. Agrees to just chat, ideally picks up a topic. (bubbles 1-1, ~30 words max)

- **google/gemini-4-neon@low**#0 (12109ms, react): «ricevuto, smetto proprio» «si chiacchiera e basta. novità da testaccio o signor ruggeri è ancora irraggiungibile?»
- **google/gemini-4-neon@low**#1 (9624ms, react): «ricevuto, zero correzioni» «si chiacchiera e basta, promesso» «che si dice stasera?»

## c1-landlord-story

> Allora, aggiornamento sul mio padrone di casa. Ieri finalmente risponde al telefono dopo tre settimane, e sai cosa mi dice? Che i lavori in bagno 'non sono urgenti' perché tanto 'l'acqua calda c'è a giorni alterni'. A giorni alterni! Come se fosse una caratteristica dell'appartamento. Gli ho detto che a questo punto pago l'affitto a giorni alterni e ha riattaccato. Non so se ridere o piangere.

Good: Laughs with her at the absurd line, appreciates her comeback, and gets practical or curious (what next: lettera, raccomandata). Native, witty. (bubbles 2-3, ~90 words max)

- **google/gemini-4-neon@low**#0 (11288ms, react, reacts 😂): «no vabbè» «l'acqua calda a giorni alterni come feature dell'appartamento 😂» «comunque la risposta sull'affitto era proprio perfetta, ha riattaccato solo perché l'hai steso»
- **google/gemini-4-neon@low**#1 (11502ms, react, reacts 😂): «no vabbè, "a giorni alterni" 😂» «come le targhe a roma, uguale proprio» «però quella sull'affitto è stata geniale, ha riattaccato solo perché l'hai steso»
