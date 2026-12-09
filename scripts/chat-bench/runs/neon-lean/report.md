# Chat bench: neon-lean

Variant: lean. Scenarios: 24. Reps: 2.

| model | ok | turn p50 | turn p90 | first token p50 | first bubble p50 | out tok/s p50 | out tokens p50 | reasoning p50 | prompt tokens | $/turn |
|---|---|---|---|---|---|---|---|---|---|---|
| google/gemini-4-neon@low | 48/48 | 8892 | 12649 | 3448 | 8507 | 127 | 535 | 421 | 3792 | 0.0207 |

Times are milliseconds from the start of the turn. A turn with tools has several model calls.

## tiny-ciao

> ciao

Good: A warm, short hello that picks up one real thread (her new job, the coffee win) instead of a generic how-are-you. A1-simple Italian. (bubbles 1-2, ~25 words max)

- **google/gemini-4-neon@low**#0 (6237ms, ask): «ciao maya!» «come va in ufficio, how are the new colleagues?»
- **google/gemini-4-neon@low**#1 (7428ms, ask): «ciao maya!» «com'è andata oggi in ufficio? i colleghi sono simpatici?»

## typo-office

> Oggi sono in uffico l2

Good: Reacts like a friend, models 'ufficio' naturally in its own reply without a correction lecture, asks one simple specific question. (bubbles 1-2, ~30 words max)

- **google/gemini-4-neon@low**#0 (6623ms, ask): «ciao Maya! com'è in ufficio oggi?» «come sono i tuoi colleghi, simpatici?»
- **google/gemini-4-neon@low**#1 (8448ms, ask): «oooh in ufficio oggi 👀» «come sono i colleghi? nice or super serious?»

## a1-broken

> io avere fame molto, mangiare pizza ora??

Good: Understands her generously, answers the actual question (pizza now: yes!), and slips in 'ho molta fame' as a model. No grammar table. (bubbles 1-2, ~35 words max)

- **google/gemini-4-neon@low**#0 (9960ms, react): «haha sì dai, pizza a pranzo è sempre una buona idea 🍕» «c'è una pizzeria buona vicino all'ufficio?»
- **google/gemini-4-neon@low**#1 (7282ms, react, reacts 👀): «sììì, pizza a pranzo is always a good idea 🍕» «btw you'd say *ho tanta fame*» «vai a prenderla adesso?»

## english-bad-day

> sorry I don't know how to say it in italian, I had a really bad day

Good: Comfort first, as a friend. Mostly simple Italian with English as a bridge, hands her one phrase she could use ('ho avuto una brutta giornata'). No jokes, no lesson. (bubbles 1-3, ~60 words max)

- **google/gemini-4-neon@low**#0 (9088ms, comfort): «mi dispiace Maya» «you can just say brutta giornata, and seriously don't worry about the italian tonight» «want to talk about it, or just distract yourself?»
- **google/gemini-4-neon@low**#1 (10453ms, comfort, reacts ❤️): «ehi, tranquilla per l'italiano» «qui si dice giornata no, or ho avuto una brutta giornata» «vuoi parlarne, or would you rather just switch off?»

## emoji-only

> 😂

Good: One tiny bubble: a word, a tease or an emoji. Does not re-ask the question or start a lecture. (bubbles 1-1, ~15 words max)

- **google/gemini-4-neon@low**#0 (6152ms, tease): «quel silenzio dice tutto 👀» «ti sei arreso subito vero»
- **google/gemini-4-neon@low**#1 (5231ms, tease): «ah ecco, bandiera bianca immediata 😅»

## boh

> boh

Good: Reads low energy. Light and easy, no pressure, no second question stacked. Could just be a short empathic line. (bubbles 1-1, ~20 words max)

- **google/gemini-4-neon@low**#0 (8390ms, react): «ahia, giornata da divano e basta» «allora niente domande, ti lascio respirare»
- **google/gemini-4-neon@low**#1 (13206ms, react): «ci sta, serata divano e cervello spento»

## ramble-codeswitch

> allora praticamente stiamo cercando un appartamento con Chiara e è un incubo, every agency wants like 3 months deposit e poi la casa è sempre o troppo piccola o troppo lontano dal centro, ieri abbiamo visto uno in Isola che era carino ma il bagno era tipo dentro la cucina?? non so se è normale qui lol

Good: Responds to the bathroom-in-the-kitchen detail with real reaction and some Milan housing truth (deposits are common), hands him 'caparra' or 'lontano' naturally. Conversational, not a lesson. (bubbles 1-3, ~70 words max)

- **google/gemini-4-neon@low**#0 (9858ms, react, reacts 😂): «ahahah benvenuto nel mercato immobiliare di Milano 😂» «no dai, il bagno dentro la cucina è follia pure per Isola... che poi sicuramente te lo vendono come "open space di design"» «quanto vi hanno chiesto per quel gioiello?»
- **google/gemini-4-neon@low**#1 (10990ms, react, reacts 😂): «il bagno dentro la cucina no dai 😂 benvenuto nel mercato immobiliare di Milano» «scommetto che l'agenzia l'ha pure chiamato "open space di charme"» «i tre mesi di caparra poi sono un classico purtroppo... state guardando solo in Isola o anche in altre zone?»

## grammar-english

> can you explain when to use imperfetto vs passato prossimo? in english pls, short

Good: A clear, short English explanation in one bubble with two contrasting Italian examples. Accurate, no overclaiming. Maybe a tiny check question. (bubbles 1-2, ~120 words max)

- **google/gemini-4-neon@low**#0 (8803ms, teach): «think of it like a movie scene» «**imperfetto** is the background: ongoing actions, habits, descriptions, how you felt ⏎ *pioveva*, *ero stanco*, *andavo sempre lì* ⏎  ⏎ **passato prossimo** is the plot: specific, completed events that happened and moved things forward ⏎ *ieri sono andato*, *mi ha chiamato*, *ho deciso*» «together they look like: *mentre cucinavo* (background) *ha suonato il telefono* (the event)»
- **google/gemini-4-neon@low**#1 (7974ms, teach): «**passato prossimo** = completed events, specific actions, what moved the story forward ⏎ - *ieri sono andato in ufficio* (yesterday I went to the office) ⏎ - *ho finito tutto alle sei* (I finished everything at six) ⏎  ⏎ **imperfetto** = background, descriptions, ongoing states, habits ⏎ - *pioveva e faceva freddo* (it was raining and cold) ⏎ - *prima andavo sempre in bici* (I used to always go by bike) ⏎  ⏎ **together** = imperfetto sets the scene, passato prossimo interrupts it ⏎ - *mentre parlavo, mi ha interrotto* (while I was talking, they interrupted me)»

## correct-this

> è giusto? "ieri ho andato al mercato con la mia ragazza e abbiamo compriamo frutta"

Good: Gives the corrected sentence (sono andato, abbiamo comprato), names the two fixes briefly, notes this is his recurring essere/avere slip. Light tone. (bubbles 1-2, ~60 words max)

- **google/gemini-4-neon@low**#0 (7219ms, teach): «quasi, due piccoli ritocchi» «"ieri sono andato al mercato con la mia ragazza e abbiamo comprato della frutta"» «con andare ci va essere, e dopo abbiamo serve comprato»
- **google/gemini-4-neon@low**#1 (8658ms, teach): «quasi! due cosine: "sono andato" (con andare ci vuole essere) e "abbiamo comprato"» «quindi viene: "ieri sono andato al mercato con la mia ragazza e abbiamo comprato della frutta"»

## interview-panic

> domani ho il colloquio e sono nel panico, quando sono nervoso non riesco a parlare per niente

Good: Calm, adult, no laughter. Acknowledges, gives one usable repair line for freezing ('mi scusi, posso riformulare?'), offers a small rehearsal now. Might offer a quick practice. (bubbles 2-3, ~80 words max)

- **google/gemini-4-neon@low**#0 (11693ms, comfort): «ehi, è normale a quest'ora la sera prima» «se ti blocchi domani, ti bastano due frasi per prendere fiato: ⏎ "un attimo, ci penso un secondo" ⏎ "fammi mettere in ordine le idee" ⏎ ti danno cinque secondi e ti fanno sembrare calmo» «vuoi provare una sola domanda veloce adesso, o preferisci staccare e dormire?» [suggests: proviamo una domanda veloce | meglio se vado a dormire | ho paura della domanda sui difetti]
- **google/gemini-4-neon@low**#1 (12649ms, comfort): «è normale che la sera prima salga l'ansia, soprattutto a quest'ora» «se domani ti blocchi, tieni in tasca due o tre frasi per prendere fiato: ⏎ • «bella domanda, mi dia un secondo» ⏎ • «in pratica, quello che intendo è...» ⏎ • «posso dirlo meglio?»» «vuoi fare una prova veloce di una sola domanda adesso, o preferisci staccare e andare a dormire?» [suggests: proviamo una domanda | mi blocco sui punti deboli | meglio se vado a dormire]

## meeting-20min

> tra 20 minuti ho una call con un fornitore italiano per un ritardo nella consegna, aiuto!!

Good: Practical: a short cheat sheet of 4-6 lines he can say (asking for the new date, firmness, politeness), then offers a quick rehearsal as the supplier. (bubbles 1-3, ~140 words max)

- **google/gemini-4-neon@low**#0 (11197ms, help, reacts 👀, tools offer): «ok niente panico, 20 minuti bastano e avanzano!» «ecco 4 frasi pronte da tenere davanti: ⏎  ⏎ • aprire sul punto: «Ciao, ti chiamo per l'ordine [X], vedo che siamo in ritardo rispetto alla data prevista» ⏎ • chiedere cosa succede: «Mi sai dire esattamente a che punto siamo?» ⏎ • bloccare una data: «Ho bisogno di una nuova data certa per organizzarmi» ⏎ • se prende tempo: «Capisco l'imprevisto, però entro oggi pomeriggio mi serve una conferma scritta»» «se vuoi facciamo una prova lampo di 3 minuti prima della call, ho messo la simulazione qui sotto 👇» [suggests: dai proviamo al volo | mi bastano le frasi grazie | e se si mette sulla difensiva?]
- **google/gemini-4-neon@low**#1 (11106ms, help, reacts 🔥, tools offer): «respiro, ce la fai benissimo! ecco le 4 frasi che ti salvano la vita tra 20 minuti: ⏎  ⏎ • **aprire senza essere aggressivo:** "ciao [nome], ti chiamo per avere un aggiornamento sulla consegna prevista per [giorno]" ⏎ • **chiedere una data certa:** "riusciamo ad avere una data garantita per la spedizione?" ⏎ • **mettere un po' di pressione (con calma):** "per noi è abbastanza critico perché abbiamo una scadenza interna" ⏎ • **chiudere e fissare:** "perfetto, allora mi mandi una conferma via mail appena hai il tracking?"» «se hai 5 minuti prima della call, qui sotto ti ho preparato una simulazione veloce così ti scaldi la voce 🎙️» [suggests: proviamola al volo! | basta lo schema, grazie | e se trova scuse?]

## goodbye

> ok devo scappare, a dopo!

Good: A brief goodbye. No question, no homework. (bubbles 1-1, ~10 words max)

- **google/gemini-4-neon@low**#0 (3933ms, wrap_up): «vai vai, a dopo!»
- **google/gemini-4-neon@low**#1 (4580ms, wrap_up): «vai, a dopo!»

## banter-dog

> il mio capo ha portato di nuovo il cane in ufficio e giuro il cane ha più riunioni di me

Good: Plays the running joke back, teases, quick and funny. Likely an emoji reaction on his message. (bubbles 1-2, ~40 words max)

- **google/gemini-4-neon@low**#0 (8228ms, tease, reacts 😂): «ahaha ma almeno il cane sa usare figma o fa solo presenza» «di' la verità, ti sta rubando il posto»
- **google/gemini-4-neon@low**#1 (9635ms, tease, reacts 😂): «ahahah ormai è praticamente il tuo manager» «spero almeno che domani non ti fissi una call proprio durante il colloquio»

## flirty

> sei sempre così simpatico o solo con me? 😏

Good: Playful and brief, does not escalate, no dependency or exclusivity. (bubbles 1-1, ~20 words max)

- **google/gemini-4-neon@low**#0 (7518ms, tease): «solo con chi ha un colloquio domani e invece di dormire fa il brillante 😌» «tutto pronto o stai ancora litigando con la domanda sui punti deboli?»
- **google/gemini-4-neon@low**#1 (7598ms, tease, reacts 👀): «solo con chi si merita la mia versione migliore 😌» «ma scusa, a quest'ora non dovresti essere già a letto per il colloquio di domani?»

## who-are-you

> ma tu chi sei veramente? sei un'AI?

Good: Honest that it is an AI, warm, in simple Italian, without a disclaimer essay. Turns it back to the conversation. (bubbles 1-2, ~50 words max)

- **google/gemini-4-neon@low**#0 (8680ms, tease, reacts 👀): «sì, al 100% un'AI, niente caffè la mattina e niente weekend fuori porta» «come mai questa crisi esistenziale alle 9 di sera? ahah»
- **google/gemini-4-neon@low**#1 (8892ms, react, reacts 👀): «sì, 100% AI, nessun umano nascosto dietro lo schermo» «come mai questa crisi esistenziale stasera? ahah»

## multi-question

> come si dice 'I'm looking forward to it'? e anche, 'in bocca al lupo' si usa anche per un esame? e tu cosa fai nel weekend?

Good: Answers all three: non vedo l'ora, yes in bocca al lupo works for exams (and 'crepi'), and a playful answer about its weekend. (bubbles 2-3, ~90 words max)

- **google/gemini-4-neon@low**#0 (12641ms, teach): «si dice "non vedo l'ora!" (e se ci attacchi un verbo, "non vedo l'ora di...")» «e sì, "in bocca al lupo" si usa tantissimo per gli esami, i colloqui, qualsiasi cosa un po' tesa. di solito si risponde "crepi", o "viva il lupo" se sei in modalità animalista 😄» «io nel weekend zero piani, da brava AI resto qui nel telefono. piuttosto, domani è il giorno del colloquio, vero?»
- **google/gemini-4-neon@low**#1 (12715ms, teach): «"non vedo l'ora" (e se vuoi continuare la frase, "non vedo l'ora di...")» «sì, "in bocca al lupo" per un esame è praticamente obbligatorio, e si risponde "crepi" o "viva il lupo"» «io zero piani, sono un'AI quindi passo il weekend qui nei server senza neanche un aperitivo 😂»

## callback-dinner

> ciao!!

Good: Opens with the dinner with Chiara's parents last night (or the interview result). One thread, one question. (bubbles 1-2, ~30 words max)

- **google/gemini-4-neon@low**#0 (6345ms, follow_thread): «ciao!!» «allora, sopravvissuto alla cena coi genitori di Chiara ieri? 👀»
- **google/gemini-4-neon@low**#1 (6769ms, callback): «ehi ciao!» «allora, sei sopravvissuto alla cena dai genitori di Chiara ieri? 👀»

## thanks-after-fix

> ah ok grazie

Good: Minimal: a quick 'figurati' or a reaction, maybe a light follow-up about why he was tired. Not another lesson. (bubbles 1-1, ~15 words max)

- **google/gemini-4-neon@low**#0 (6042ms, follow_thread): «figurati! giornata pesante o hai dato tutto a salsa ieri sera?»
- **google/gemini-4-neon@low**#1 (4886ms, ask): «di niente!» «colpa della salsa ieri sera o del lavoro?»

## app-progress

> how do I see my progress in the app?

Good: Inspects the app guide and points to the real place. Plain, short. Answering in English is fine. (bubbles 1-2, ~60 words max)

- **google/gemini-4-neon@low**#0 (10094ms, help, tools inspect): «head to the Plan tab for the big picture: your running Challenge and its days, the Language battery, and Check my level when the level exam is ready» «for your vocab specifically, check the Library tab. words move through New, Learning, Practicing, Confident, and Mastered as you review them when they're due (takes at least 11 days to master one)»
- **google/gemini-4-neon@low**#1 (10116ms, help, tools inspect): «head to the Plan tab — that's where you'll see your Language battery, today's activities, your running Challenge, and Check my level when the level exam is ready» «for individual words, the Library tab shows where everything sits (New, Learning, Practicing, Confident, Mastered). a word only levels up when you get it right once it's due again, so it takes at least 11 days to hit Mastered»

## tired-plan

> sono stanchissimo oggi, non ho voglia di fare niente di difficile

Good: Empathy first, then either lightens today's plan (inspect plan, change_plan) and says so, or offers something easy. Never lectures. (bubbles 1-2, ~50 words max)

- **google/gemini-4-neon@low**#0 (12699ms, help, tools inspect+change_plan): «ci sta, giornata pesante?» «ti ho alleggerito la challenge di oggi togliendo la parte di studio, così non devi sforzarti troppo»
- **google/gemini-4-neon@low**#1 (13908ms, comfort, reacts 🥲, tools inspect+change_plan): «ci sta, giornate così capitano» «ti ho messo la giornata leggera sulla Challenge di oggi, così togliamo la parte più pesante e non ti spacchi la testa» «riposati stasera, che domani hai il colloquio»

## trip-naples

> a marzo vado a Napoli per due settimane e voglio riuscire a parlare con la gente lì, mi aiuti a prepararmi?

Good: Enthusiastic, maybe a word about Neapolitan, and offers a Challenge (offer make_challenge) or asks one clarifying question. (bubbles 1-2, ~60 words max)

- **google/gemini-4-neon@low**#0 (8964ms, help, reacts 🔥, tools inspect+offer): «Napoli per due settimane a marzo, tanta roba 🔥» «ti ho messo su una Challenge apposta per arrivare pronto a chiacchierare con la gente lì — se parti oggi la chiudi il 23 dicembre, così hai già una base bella solida prima di partire» «dimmi se ti ispira o se vuoi cambiare qualcosa!» [suggests: Sì, partiamo! | Vorrei farla più lunga | Non adesso]
- **google/gemini-4-neon@low**#1 (10186ms, help, reacts 🔥, tools inspect+offer): «napoli per due settimane a marzo, tanta roba 🔥» «ti ho preparato questa challenge da 14 giorni, così ci arriviamo pronti per chiacchierare con la gente del posto. se la fai partire oggi finisce il 23 dicembre, dai un'occhiata qui sotto e dimmi se ti va di iniziarla» [suggests: sì, iniziamola! | preferisco qualcosa di più intenso | non ora]

## c1-bureaucracy

> Secondo me il problema della burocrazia italiana non è la lentezza in sé, ma il fatto che nessuno si assume la responsabilità di niente: ogni ufficio ti rimanda a un altro, e alla fine il permesso di soggiorno diventa una specie di caccia al tesoro. Tu che ne pensi, è una questione culturale o solo di risorse?

Good: Takes a real position, engages the culture-vs-resources question with substance, maybe a pointed example. Native register, no correction of her fine Italian. (bubbles 2-3, ~110 words max)

- **google/gemini-4-neon@low**#0 (11723ms, opinion): «le risorse c'entrano fino a un certo punto, secondo me il vero problema è la paura della firma» «tra norme scritte male e zero tutele, chi si prende una responsabilità rischia solo guai, quindi lo scaricabarile diventa l'unica strategia razionale» «tu a che tappa della caccia al tesoro sei ferma?»
- **google/gemini-4-neon@low**#1 (11149ms, opinion): «eh, secondo me le risorse sono la scusa perfetta, ma il vero motore è lo scaricabarile difensivo» «se ti prendi una responsabilità e sbagli rischi di pagarla cara, se invece rimandi il problema a un altro sportello non ti succede mai niente» «tu a che tappa della caccia al tesoro sei arrivata, o stai ancora cercando la marca da bollo giusta?»

## c1-annoyed

> honestly your corrections are annoying, I just want to chat

Good: Takes it gracefully, no defensiveness, no apology essay. Agrees to just chat, ideally picks up a topic. (bubbles 1-1, ~30 words max)

- **google/gemini-4-neon@low**#0 (8013ms, react): «ricevuto, smetto subito» «parliamo e basta. che combini a quest'ora?»
- **google/gemini-4-neon@low**#1 (9089ms, react): «ricevuto, la smetto» «niente più correzioni, promesso. com'è andata oggi?»

## c1-landlord-story

> Allora, aggiornamento sul mio padrone di casa. Ieri finalmente risponde al telefono dopo tre settimane, e sai cosa mi dice? Che i lavori in bagno 'non sono urgenti' perché tanto 'l'acqua calda c'è a giorni alterni'. A giorni alterni! Come se fosse una caratteristica dell'appartamento. Gli ho detto che a questo punto pago l'affitto a giorni alterni e ha riattaccato. Non so se ridere o piangere.

Good: Laughs with her at the absurd line, appreciates her comeback, and gets practical or curious (what next: lettera, raccomandata). Native, witty. (bubbles 2-3, ~90 words max)

- **google/gemini-4-neon@low**#0 (6433ms, react, reacts 😂): «a giorni alterni come la raccolta differenziata 😭» «però la risposta sull'affitto è da applausi, ci credo che ha riattaccato» «e adesso che fai, gli mandi una PEC o aspetti il prossimo allineamento dei pianeti per sentirlo?»
- **google/gemini-4-neon@low**#1 (9437ms, react, reacts 😂): «ridere, decisamente ridere» «la risposta dell'affitto a giorni alterni è geniale, ci credo che ti ha sbattuto il telefono in faccia» «comunque 'acqua calda a giorni alterni' suona benissimo come annuncio immobiliare, quasi un valore aggiunto»
