import type { ItalianExamTask } from "../../../../shared/assessment/model";

// Original formative tasks. Listening passages are playback scripts, not exam transcripts.
export const B1_B2_BANK: ItalianExamTask[] = [
  {
    id: "it.b1.language.01",
    level: 3,
    section: "language",
    kind: "gap",
    title: "A delivery interruption",
    instruction: "Choose the form that completes the sentence.",
    capability:
      "Distinguish a background activity from a completed past event.",
    estimatedSeconds: 30,
    prompt:
      "Quando il corriere mi ha telefonato, io ___ il modulo da dieci minuti e non l'avevo ancora finito.",
    options: ["compilerò", "compilavo", "ho compilato", "compilerei"],
    answerIndex: 1,
    explanation:
      "Compilavo describes an activity still in progress for ten minutes when the call came. Non l'avevo ancora finito excludes a completed action.",
  },
  {
    id: "it.b1.language.02",
    level: 3,
    section: "language",
    kind: "gap",
    title: "Advice at the repair shop",
    instruction: "Choose the form that completes the sentence.",
    capability: "Give advice using the present conditional.",
    estimatedSeconds: 30,
    prompt:
      "Il tecnico mi ha chiesto un consiglio: «Tu, al mio posto, ___ il pezzo o compreresti una macchina nuova?»",
    options: ["sostituivi", "sostituirai", "sostituiresti", "sostituendo"],
    answerIndex: 2,
    explanation:
      "The hypothetical advice tu, al mio posto calls for the conditional sostituiresti.",
  },
  {
    id: "it.b1.language.03",
    level: 3,
    section: "language",
    kind: "gap",
    title: "A training contact",
    instruction: "Choose the expression that completes the sentence.",
    capability: "Use a relative pronoun after a preposition.",
    estimatedSeconds: 30,
    prompt:
      "La responsabile ___ ho discusso del programma ieri organizza il corso di sicurezza.",
    options: ["con cui", "a cui", "da cui", "di cui"],
    answerIndex: 0,
    explanation:
      "Discutere con someone about a topic requires con cui to refer to that person. Del programma names the topic.",
  },
  {
    id: "it.b1.language.04",
    level: 3,
    section: "language",
    kind: "gap",
    title: "Tickets for a workshop",
    instruction: "Choose the pronoun that completes the reply.",
    capability: "Refer to a quantity using ne.",
    estimatedSeconds: 30,
    prompt:
      "«Quanti biglietti servono per il laboratorio?» «___ servono quattro, uno per ogni partecipante.»",
    options: ["Li", "Ci", "Gli", "Ne"],
    answerIndex: 3,
    explanation:
      "Ne refers back to a quantity of tickets. The reply specifies four of them.",
  },
  {
    id: "it.b1.language.05",
    level: 3,
    section: "language",
    kind: "gap",
    title: "A borrowed tool",
    instruction: "Choose the form that completes the sentence.",
    capability: "Express the purpose of an action with per and an infinitive.",
    estimatedSeconds: 30,
    prompt: "Ho preso in prestito un trapano ___ montare lo scaffale.",
    options: ["tra", "per", "a", "di"],
    answerIndex: 1,
    explanation: "Per montare explains the purpose of borrowing the drill.",
  },
  {
    id: "it.b1.language.06",
    level: 3,
    section: "language",
    kind: "gap",
    title: "Two routes to work",
    instruction: "Choose the expression that completes the comparison.",
    capability: "Compare two adjectives describing the same option.",
    estimatedSeconds: 30,
    prompt: "Questo percorso è più breve ___ comodo: ci sono molte scale.",
    options: ["di", "come", "che", "quanto"],
    answerIndex: 2,
    explanation:
      "Use che when comparing two qualities of the same thing: più breve che comodo.",
  },
  {
    id: "it.b1.language.07",
    level: 3,
    section: "language",
    kind: "choice",
    title: "Finding the right form",
    instruction: "What does compilare il modulo mean here?",
    capability: "Understand a common administrative expression.",
    estimatedSeconds: 30,
    prompt:
      "L'impiegata dice: «Per ottenere il rimborso, deve compilare questo modulo». Che cosa deve fare la persona?",
    options: [
      "Inserire nel documento i dati richiesti.",
      "Firmare il documento già compilato.",
      "Allegare al documento la ricevuta.",
      "Consegnare il documento all'impiegata.",
    ],
    answerIndex: 0,
    explanation:
      "Compilare un modulo means entering the requested information into a form.",
  },
  {
    id: "it.b1.language.08",
    level: 3,
    section: "language",
    kind: "gap",
    title: "A useful receipt",
    instruction: "Choose the connector that introduces the consequence.",
    capability: "Connect a problem with its consequence.",
    estimatedSeconds: 30,
    prompt:
      "Il pagamento non risulta nel sistema, ___ devo mostrare la ricevuta.",
    options: ["anche se", "mentre", "perché", "quindi"],
    answerIndex: 3,
    explanation:
      "Quindi introduces the consequence of the payment not appearing in the system.",
  },
  {
    id: "it.b1.language.09",
    level: 3,
    section: "language",
    kind: "gap",
    title: "A clear instruction",
    instruction: "Choose the form that completes the instruction.",
    capability: "Use the negative informal imperative.",
    estimatedSeconds: 30,
    prompt: "Luca, non ___ il pacco davanti alla porta: portalo al vicino.",
    options: ["lasci", "lasciare", "lascia", "lasciate"],
    answerIndex: 1,
    explanation:
      "A negative imperative addressed to tu uses non plus the infinitive: non lasciare.",
  },
  {
    id: "it.b1.language.10",
    level: 3,
    section: "language",
    kind: "choice",
    title: "Explaining a delay politely",
    instruction:
      "Choose the reply that gives an arrival estimate and asks the office to confirm a solution.",
    capability: "Use an appropriate service interaction register.",
    estimatedSeconds: 30,
    prompt:
      "Hai un appuntamento alle dieci. Il treno arriverà in ritardo e sarai allo sportello verso le dieci e venti. Telefoni all'ufficio. Che cosa dici?",
    options: [
      "Mi dispiace, il treno è in ritardo. Potete spostare l'appuntamento a domani? Oggi non verrò.",
      "Mi dispiace per il ritardo. Arriverò dopo le dieci e darò per confermato l'appuntamento.",
      "Mi dispiace, arriverò circa venti minuti dopo. È possibile mantenere l'appuntamento o fissarne un altro?",
      "Vorrei spostare l'appuntamento alle dieci. Il mio treno dovrebbe arrivare per quell'ora.",
    ],
    answerIndex: 2,
    explanation:
      "The reply states the delay, gives an estimated arrival and asks for a realistic solution politely.",
  },
  {
    id: "it.b1.reading.01",
    level: 3,
    section: "reading",
    kind: "comprehension",
    title: "Borrowing equipment",
    instruction: "Read the text.",
    capability:
      "Extract conditions and required actions from a public service notice.",
    estimatedSeconds: 135,
    passage:
      "La biblioteca degli oggetti presta attrezzi ai residenti del quartiere. Per la prima iscrizione bisogna presentare un documento e una bolletta con il proprio indirizzo. Il prestito dura sette giorni. Se nessuno ha prenotato l'attrezzo, è possibile prolungarlo una sola volta, telefonando prima della scadenza. Gli oggetti devono essere restituiti puliti. La biblioteca è aperta il martedì e il venerdì pomeriggio; una scatola esterna permette di riportare gli oggetti piccoli anche quando il banco è chiuso. Per gli attrezzi grandi, invece, occorre prendere un appuntamento. Il servizio è gratuito, ma chi restituisce un oggetto rotto deve segnalare il problema al personale.",
    questions: [
      {
        id: "it.b1.reading.01.q1",
        prompt: "Che cosa serve per iscriversi la prima volta?",
        options: [
          "Un documento e una prova del proprio indirizzo.",
          "Un documento e una prova della prenotazione.",
          "Una bolletta e la ricevuta di un pagamento.",
          "Una tessera e il numero dell'attrezzo.",
        ],
        answerIndex: 0,
        explanation:
          "The notice requires a document and a bill showing the address.",
      },
      {
        id: "it.b1.reading.01.q2",
        prompt: "Quando si può prolungare un prestito?",
        options: [
          "Ogni settimana senza limiti.",
          "Solo dopo aver restituito l'oggetto.",
          "Se l'oggetto non è prenotato e si chiama prima della scadenza.",
          "Soltanto quando il banco è chiuso.",
        ],
        answerIndex: 2,
        explanation:
          "Both conditions are explicit: nobody has reserved the tool and the learner calls before the deadline.",
      },
      {
        id: "it.b1.reading.01.q3",
        prompt: "Come si restituisce un attrezzo grande?",
        options: [
          "Usando la scatola esterna anche quando il banco è chiuso.",
          "Concordando un appuntamento con il personale.",
          "Presentandosi senza appuntamento durante l'apertura.",
          "Telefonando soltanto se l'attrezzo è danneggiato.",
        ],
        answerIndex: 1,
        explanation:
          "Large tools require an appointment; the outside box is only for small objects.",
      },
    ],
  },
  {
    id: "it.b1.reading.02",
    level: 3,
    section: "reading",
    kind: "comprehension",
    title: "A change at the volunteer kitchen",
    instruction: "Read the text.",
    capability: "Follow a change of plan and identify responsibilities.",
    estimatedSeconds: 135,
    passage:
      "Ciao a tutti, sabato la cucina del centro sociale non sarà disponibile perché devono riparare il frigorifero. Prepareremo i pasti nella sala della scuola, che ha una cucina più piccola. Per questo faremo due turni: il primo dalle nove alle undici e il secondo dalle undici alle tredici. Chi viene per la prima volta deve scegliere il primo turno, così Marta potrà spiegare come lavoriamo. I volontari del secondo turno distribuiranno anche i pasti. Non portate pentole: la scuola ci presta tutto il materiale. Serve però una borsa per trasportare i contenitori. Confermate il vostro turno entro giovedì sera, rispondendo a questo messaggio. Se avete già dato la disponibilità, dovete confermarla di nuovo.",
    questions: [
      {
        id: "it.b1.reading.02.q1",
        prompt: "Perché sabato si lavora nella scuola?",
        options: [
          "Il centro sociale ha troppo pochi volontari.",
          "La cucina del centro è chiusa per una riparazione.",
          "La scuola organizza una festa per gli studenti.",
          "Marta non può raggiungere il centro.",
        ],
        answerIndex: 1,
        explanation:
          "A refrigerator repair makes the regular kitchen unavailable.",
      },
      {
        id: "it.b1.reading.02.q2",
        prompt: "Quale turno deve scegliere una nuova volontaria?",
        options: [
          "Il secondo, per ricevere le spiegazioni durante la distribuzione.",
          "Uno qualsiasi, avvisando Marta entro giovedì.",
          "Entrambi, per osservare prima di iniziare.",
          "Il primo, per ricevere le spiegazioni di Marta.",
        ],
        answerIndex: 3,
        explanation:
          "First-time volunteers must attend the first shift for orientation.",
      },
      {
        id: "it.b1.reading.02.q3",
        prompt: "Che cosa deve fare chi aveva già confermato la presenza?",
        options: [
          "Confermare nuovamente entro giovedì sera.",
          "Presentarsi al turno già scelto, senza rispondere.",
          "Confermare solo se desidera cambiare turno.",
          "Aspettare una telefonata prima di scegliere il turno.",
        ],
        answerIndex: 0,
        explanation:
          "The final sentence explicitly requires an updated confirmation.",
      },
    ],
  },
  {
    id: "it.b1.reading.03",
    level: 3,
    section: "reading",
    kind: "comprehension",
    title: "Learning a different job",
    instruction: "Read the text.",
    capability:
      "Understand a straightforward account of experiences and motivations.",
    estimatedSeconds: 135,
    passage:
      "Per sei anni Nadia ha lavorato in un negozio di vestiti. Le piaceva parlare con i clienti, ma desiderava imparare un mestiere diverso. Quando un laboratorio di biciclette ha offerto un corso serale, si è iscritta. All'inizio conosceva i nomi dei pezzi, ma faceva fatica a capire quali strumenti usare. L'insegnante le ha consigliato di osservare un collega e prendere appunti dopo ogni riparazione. Dopo tre mesi Nadia ha iniziato a lavorare in laboratorio due mattine alla settimana, continuando anche il lavoro in negozio. Non ha ancora deciso se cambiare completamente attività. Dice che vuole prima capire come gestire i clienti nei periodi più impegnativi. Il prossimo mese seguirà un breve corso sulla preparazione dei preventivi, perché riparare bene non basta per organizzare un'attività.",
    questions: [
      {
        id: "it.b1.reading.03.q1",
        prompt: "Perché Nadia si è iscritta al corso?",
        options: [
          "Il negozio di vestiti aveva chiuso.",
          "Doveva insegnare a un nuovo collega.",
          "Voleva imparare un altro mestiere.",
          "Non voleva più parlare con i clienti.",
        ],
        answerIndex: 2,
        explanation:
          "She liked client contact but wanted to learn a different trade.",
      },
      {
        id: "it.b1.reading.03.q2",
        prompt: "Che cosa trovava difficile all'inizio?",
        options: [
          "Ricordare tutti i nomi dei pezzi.",
          "Scegliere gli strumenti adatti.",
          "Raggiungere il corso serale.",
          "Lavorare due mattine in negozio.",
        ],
        answerIndex: 1,
        explanation:
          "She knew the component names but struggled to choose the tools.",
      },
      {
        id: "it.b1.reading.03.q3",
        prompt: "Qual è la situazione attuale di Nadia?",
        options: [
          "Ha abbandonato il corso e il laboratorio.",
          "Gestisce da sola il laboratorio.",
          "Lavora soltanto nel negozio.",
          "Fa esperienza in laboratorio e mantiene il lavoro in negozio.",
        ],
        answerIndex: 3,
        explanation:
          "She currently combines two mornings at the workshop with her shop job.",
      },
    ],
  },
  {
    id: "it.b1.listening.01",
    level: 3,
    section: "listening",
    kind: "comprehension",
    title: "A changed collection point",
    instruction: "Listen to the recording.",
    capability:
      "Understand the main message and practical details of a clear announcement.",
    estimatedSeconds: 135,
    passage:
      "Buongiorno, questo è un messaggio per chi ha ordinato le cassette di verdura del gruppo di acquisto. Domani il ritiro non sarà nel cortile del municipio, perché lì si terrà il mercato. Ci troverete nel parcheggio dietro la palestra, dalle diciassette alle diciannove. Le cassette sono già pagate, quindi non serve portare denaro. Ricordate invece una borsa resistente: la frutta arriverà senza scatola. Se non potete venire, potete mandare un'altra persona. Basta che dica il vostro nome. Le cassette non ritirate entro le diciannove saranno donate alla cucina del quartiere; non possiamo conservarle fino al giorno successivo. Per problemi con l'ordine, chiamateci entro mezzogiorno.",
    questions: [
      {
        id: "it.b1.listening.01.q1",
        prompt: "Dove si ritirano le cassette domani?",
        options: [
          "Nel cortile del municipio.",
          "Dentro la cucina del quartiere.",
          "Nel parcheggio dietro la palestra.",
          "Al banco del mercato.",
        ],
        answerIndex: 2,
        explanation: "The new pickup point is the car park behind the gym.",
      },
      {
        id: "it.b1.listening.01.q2",
        prompt: "Che cosa deve dire una persona mandata a ritirare l'ordine?",
        options: [
          "Il nome di chi ha fatto l'ordine.",
          "Il nome e l'indirizzo di chi ritira.",
          "Il numero della conferma dell'ordine.",
          "Il nome dell'associazione a cui è iscritto.",
        ],
        answerIndex: 0,
        explanation:
          "A substitute can collect the order by giving the purchaser's name.",
      },
      {
        id: "it.b1.listening.01.q3",
        prompt: "Che cosa succede alle cassette non ritirate?",
        options: [
          "Si conservano fino a mezzogiorno del giorno seguente.",
          "Si lasciano a disposizione al mercato del municipio.",
          "Si tengono da parte se sono già state pagate.",
          "Si donano alla cucina del quartiere dopo le diciannove.",
        ],
        answerIndex: 3,
        explanation:
          "Uncollected boxes are donated to the neighborhood kitchen after the deadline.",
      },
    ],
  },
  {
    id: "it.b1.listening.02",
    level: 3,
    section: "listening",
    kind: "comprehension",
    title: "Joining a walking group",
    instruction: "Listen to the recording.",
    capability:
      "Follow a practical conversation about requirements and alternatives.",
    estimatedSeconds: 135,
    passage:
      "Buongiorno, vorrei partecipare alla passeggiata di domenica, ma non sono molto allenato. Il percorso è difficile? Buongiorno! La prima parte è quasi tutta in piano e dura circa un'ora. Poi il gruppo sale verso il rifugio. Se preferisce, può fermarsi al paese e tornare con il bus delle dodici. Quindi non devo necessariamente fare tutto il percorso? Esatto. Ci dica però alla partenza quale opzione sceglie, così sapremo chi aspettare. Devo prenotare il bus? No, il biglietto si compra a bordo. Per la passeggiata invece serve iscriversi entro venerdì. Porti acqua e scarpe adatte; il pranzo è necessario solo per chi prosegue fino al rifugio. In caso di pioggia forte annulleremo l'uscita e avviseremo gli iscritti sabato sera.",
    questions: [
      {
        id: "it.b1.listening.02.q1",
        prompt: "Quale possibilità ha chi vuole camminare meno?",
        options: [
          "Partire direttamente dal rifugio.",
          "Fermarsi al paese e tornare in bus.",
          "Prenotare un taxi con il gruppo.",
          "Fare soltanto la salita finale.",
        ],
        answerIndex: 1,
        explanation:
          "The shorter option ends in the village with a noon bus back.",
      },
      {
        id: "it.b1.listening.02.q2",
        prompt: "Che cosa bisogna prenotare entro venerdì?",
        options: [
          "Il posto sul bus del ritorno.",
          "Il pranzo per chi prosegue al rifugio.",
          "La partecipazione alla passeggiata.",
          "Il percorso breve con ritorno al paese.",
        ],
        answerIndex: 2,
        explanation:
          "Registration for the walk is due Friday; bus tickets are bought aboard.",
      },
      {
        id: "it.b1.listening.02.q3",
        prompt: "Quando vengono avvisati gli iscritti se l'uscita è annullata?",
        options: [
          "Sabato sera.",
          "Domenica alle dodici.",
          "Venerdì alla partenza.",
          "Dopo il pranzo al rifugio.",
        ],
        answerIndex: 0,
        explanation:
          "The organizer promises a Saturday evening notice in case of heavy rain.",
      },
    ],
  },
  {
    id: "it.b1.listening.03",
    level: 3,
    section: "listening",
    kind: "comprehension",
    title: "A first shift at the museum",
    instruction: "Listen to the recording.",
    capability: "Understand instructions and reasons in a workplace message.",
    estimatedSeconds: 135,
    passage:
      "Ciao Samir, sono Elena del museo. Ti lascio le indicazioni per il tuo primo turno. Arriva alle otto e mezza e usa l'ingresso laterale: quello principale apre ai visitatori alle nove. Alla reception chiedi di Paolo, che ti darà il badge e ti mostrerà gli armadietti. Per la prima ora starai all'ingresso con me, così potrai vedere come controlliamo i biglietti. Dopo ti sposterai nella sala delle fotografie. Non devi spiegare le opere, perché ci sono le guide. Il tuo compito è ricordare ai visitatori che in quella sala non si può usare il flash. La pausa è alle undici, ma se arriva una scolaresca potrebbe iniziare quindici minuti più tardi. Puoi portare qualcosa da mangiare: abbiamo un piccolo frigorifero per il personale.",
    questions: [
      {
        id: "it.b1.listening.03.q1",
        prompt: "Quale ingresso deve usare Samir alle otto e mezza?",
        options: [
          "L'ingresso principale, riservato al personale prima delle nove.",
          "L'ingresso sul retro, vicino agli armadietti.",
          "L'ingresso della sala delle fotografie.",
          "L'ingresso laterale.",
        ],
        answerIndex: 3,
        explanation:
          "The main entrance opens at nine, so staff should use the side entrance earlier.",
      },
      {
        id: "it.b1.listening.03.q2",
        prompt: "Quale sarà il suo compito nella sala delle fotografie?",
        options: [
          "Spiegare tutte le opere ai gruppi.",
          "Ricordare il divieto di usare il flash.",
          "Distribuire i badge alle guide.",
          "Vendere i biglietti ai visitatori.",
        ],
        answerIndex: 1,
        explanation:
          "He reminds visitors about the no-flash rule; guides explain the artworks.",
      },
      {
        id: "it.b1.listening.03.q3",
        prompt: "Che cosa potrebbe far ritardare la pausa?",
        options: [
          "La mancanza di un frigorifero.",
          "Il ritardo di Paolo.",
          "L'arrivo di una scolaresca.",
          "L'apertura dell'ingresso principale.",
        ],
        answerIndex: 2,
        explanation:
          "A visiting school group could delay the break by fifteen minutes.",
      },
    ],
  },
  {
    id: "it.b1.writing.01",
    level: 3,
    section: "writing",
    kind: "production",
    title: "Rescheduling a practical course",
    instruction:
      "Write a brief email in Italian. Include every requested point.",
    capability:
      "Explain a problem and make a practical request in a connected message.",
    estimatedSeconds: 240,
    prompt:
      "Ti sei iscritto a un corso di riparazione di biciclette il sabato mattina. Il tuo orario di lavoro è cambiato. Scrivi alla responsabile: spiega il problema, chiedi se puoi frequentare un altro gruppo e indica quando sei disponibile.",
    minWords: 60,
    maxWords: 100,
    criteria: [
      "Explain the schedule change.",
      "Ask to join another group and give availability.",
      "Use a polite greeting and closing.",
      "Connect the information clearly; minor errors may remain if the meaning is clear.",
    ],
    sampleResponse:
      "Buongiorno, sono iscritto al corso di riparazione di biciclette del sabato mattina. Purtroppo il mio responsabile ha cambiato i turni e dal prossimo mese lavorerò anche il sabato. Mi piace molto il corso e vorrei continuare. Sarebbe possibile passare a un altro gruppo? Sono libero il martedì e il giovedì dopo le diciotto. Se non ci sono posti, potrei recuperare alcune lezioni in un altro periodo? Grazie per l'aiuto. Cordiali saluti, Marco.",
  },
  {
    id: "it.b1.writing.02",
    level: 3,
    section: "writing",
    kind: "production",
    title: "A shared building problem",
    instruction:
      "Write a brief message in Italian. Include every requested point.",
    capability: "Describe a recent problem and propose a shared solution.",
    estimatedSeconds: 240,
    prompt:
      "Nel cortile del tuo palazzo alcune biciclette bloccano il passaggio. Scrivi nel gruppo dei vicini: descrivi che cosa è successo ieri, spiega perché il passaggio deve restare libero e proponi dove spostare le biciclette.",
    minWords: 60,
    maxWords: 100,
    criteria: [
      "Describe yesterday's incident in the past.",
      "Explain a concrete reason to keep the passage clear.",
      "Suggest an achievable place for the bicycles.",
      "Use a cooperative tone and connected sentences.",
    ],
    sampleResponse:
      "Ciao a tutti, ieri sera sono rientrata con la spesa e non sono riuscita a passare nel cortile perché c'erano quattro biciclette davanti alla porta. Questo spazio deve rimanere libero, soprattutto per chi ha un passeggino o usa una sedia a rotelle. Potremmo mettere le biciclette vicino al muro a sinistra, dove non disturbano nessuno. Se siete d'accordo, sabato possiamo spostarle insieme e segnare lo spazio con un cartello. Grazie per la collaborazione!",
  },
  {
    id: "it.b1.writing.03",
    level: 3,
    section: "writing",
    kind: "production",
    title: "Recommending a useful experience",
    instruction:
      "Write a brief personal message in Italian. Include every requested point.",
    capability:
      "Describe an experience and support a recommendation with reasons.",
    estimatedSeconds: 240,
    prompt:
      "Un amico vorrebbe conoscere persone nel suo nuovo quartiere. Hai partecipato a un'attività locale. Scrivigli: racconta che cosa hai fatto, spiega che cosa ti è piaciuto e proponi di andarci insieme la prossima volta.",
    minWords: 60,
    maxWords: 100,
    criteria: [
      "Give a concrete account of a local activity.",
      "Explain why it was enjoyable or useful.",
      "Make an invitation with a practical next step.",
      "Use an informal register and a clear sequence.",
    ],
    sampleResponse:
      "Ciao Luca, domenica ho partecipato al laboratorio di cucina del centro di quartiere. Abbiamo preparato una zuppa e poi abbiamo mangiato tutti insieme. All'inizio non conoscevo nessuno, ma lavorare in piccoli gruppi mi ha aiutato a parlare con gli altri. Mi è piaciuto perché le persone erano gentili e non serviva essere bravi in cucina. Il prossimo incontro sarà sabato pomeriggio. Ti va di venire con me? Possiamo iscriverci sul sito e incontrarci davanti al centro.",
  },
  {
    id: "it.b1.speaking.01",
    level: 3,
    section: "speaking",
    kind: "production",
    title: "Explaining a booking mistake",
    instruction:
      "Answer aloud in Italian as if speaking to the receptionist. Speak for about one minute.",
    capability: "Explain a service problem and ask for a workable alternative.",
    estimatedSeconds: 135,
    prompt:
      "Hai prenotato una sala per un incontro di cinque persone, ma nella conferma compare una sala per due. Spiega alla reception la differenza, chiarisci che cosa ti serve e proponi un'alternativa se la sala giusta non è disponibile.",
    minWords: 55,
    maxWords: 100,
    criteria: [
      "State the mismatch and the number of participants.",
      "Make the room requirements clear.",
      "Offer an alternative time or solution.",
      "Keep the message intelligible and connected; pauses and minor errors are acceptable.",
    ],
    sampleResponse:
      "Buongiorno, vorrei controllare la mia prenotazione. Ho chiesto una sala per cinque persone, ma nella conferma che ho ricevuto c'è scritto che la sala ha soltanto due posti. L'incontro è domani alle quindici e abbiamo bisogno di un tavolo abbastanza grande. Potete cambiare la prenotazione? Se non c'è una sala libera a quell'ora, possiamo iniziare un'ora più tardi. Vorrei però sapere il nuovo prezzo prima di confermare.",
  },
  {
    id: "it.b1.speaking.02",
    level: 3,
    section: "speaking",
    kind: "production",
    title: "Helping a new volunteer",
    instruction:
      "Answer aloud in Italian as if explaining the routine to a new volunteer. Speak for about one minute.",
    capability: "Give a sequence of practical instructions with reasons.",
    estimatedSeconds: 135,
    prompt:
      "Un nuovo volontario ti chiede come preparare una distribuzione di libri usati. Spiega come controllare i libri, dividerli per argomento e sistemarli sui tavoli. Di' che cosa fare con un libro danneggiato e spiega il motivo di almeno un passaggio.",
    minWords: 55,
    maxWords: 100,
    criteria: [
      "Explain all three preparation steps in order.",
      "Give an explicit action for damaged books.",
      "Include a reason for at least one step.",
      "Use understandable connected speech and suitable instructions.",
    ],
    sampleResponse:
      "Prima controlliamo i libri uno alla volta, perché non vogliamo distribuire copie con pagine mancanti. Se trovi un libro danneggiato, mettilo nella scatola vicino alla porta e avvisa la responsabile. Poi dividiamo i libri per argomento, per esempio romanzi, cucina e libri per bambini. Così le persone possono trovare quello che cercano. Alla fine sistemiamo i gruppi sui tavoli e mettiamo un cartello per ogni argomento. Non riempire troppo i tavoli: deve esserci spazio per guardare i libri.",
  },
  {
    id: "it.b1.speaking.03",
    level: 3,
    section: "speaking",
    kind: "production",
    title: "Choosing a group activity",
    instruction:
      "Answer aloud in Italian as if speaking to your group. Speak for about one minute.",
    capability: "Compare familiar options and justify a proposal.",
    estimatedSeconds: 135,
    prompt:
      "Il tuo gruppo vuole fare un'attività sabato. Le opzioni sono una passeggiata gratuita all'aperto o un laboratorio di cucina al coperto che costa venti euro. Scegli, spiega due motivi e proponi che cosa fare se qualcuno non è d'accordo.",
    minWords: 55,
    maxWords: 100,
    criteria: [
      "Choose one option clearly.",
      "Give two relevant reasons, using the information provided.",
      "Respond cooperatively to a possible disagreement.",
      "Connect the comparison and proposal in intelligible speech.",
    ],
    sampleResponse:
      "Io sceglierei la passeggiata, perché è gratuita e possiamo parlare mentre camminiamo. Inoltre questa settimana siamo stati molto tempo in ufficio e stare all'aperto ci farebbe bene. Il laboratorio di cucina sembra interessante, ma venti euro possono essere troppi per qualcuno. Se alcuni preferiscono cucinare, potremmo organizzare il laboratorio il mese prossimo e mettere da parte i soldi. Per sabato controllerei prima il tempo: se piove, possiamo incontrarci a casa mia e preparare qualcosa insieme.",
  },
  {
    id: "it.b2.language.01",
    level: 4,
    section: "language",
    kind: "gap",
    title: "A scheduling concern",
    instruction: "Choose the form that completes the sentence.",
    capability: "Use the present subjunctive after an expression of doubt.",
    estimatedSeconds: 30,
    prompt:
      "Dubito che la sala ___ abbastanza grande per tutti i partecipanti.",
    options: ["è", "sia", "essere", "sarebbe"],
    answerIndex: 1,
    explanation:
      "Dubito che introduces doubt and requires the subjunctive sia here.",
  },
  {
    id: "it.b2.language.02",
    level: 4,
    section: "language",
    kind: "gap",
    title: "A hypothetical improvement",
    instruction: "Choose the form that completes the sentence.",
    capability: "Express a hypothetical present condition.",
    estimatedSeconds: 30,
    prompt:
      "Se il laboratorio ___ anche la sera, potrei frequentarlo dopo il lavoro.",
    options: ["aprirà", "aprirebbe", "fosse aperto", "è aperto"],
    answerIndex: 2,
    explanation:
      "The hypothetical condition paired with potrei uses the imperfect subjunctive fosse aperto.",
  },
  {
    id: "it.b2.language.03",
    level: 4,
    section: "language",
    kind: "gap",
    title: "A missed notification",
    instruction: "Choose the form that presents an unrealized wish.",
    capability: "Express an unfulfilled intention using the past conditional.",
    estimatedSeconds: 30,
    prompt: "___ voluto avvisarti prima, ma non avevo il tuo numero.",
    options: ["Avrei", "Avevo", "Avrò", "Abbia"],
    answerIndex: 0,
    explanation:
      "Avrei voluto expresses something the speaker wanted to do but could not do.",
  },
  {
    id: "it.b2.language.04",
    level: 4,
    section: "language",
    kind: "gap",
    title: "Two connected pronouns",
    instruction: "Choose the pronoun combination that completes the reply.",
    capability: "Combine indirect and direct object pronouns.",
    estimatedSeconds: 30,
    prompt:
      "«Hai mandato il preventivo a Giulia?» «Sì, ___ mandato stamattina.»",
    options: ["gliel'hai", "me l'ha", "gliela ha", "gliel'ho"],
    answerIndex: 3,
    explanation:
      "Gliel'ho combines le, to Giulia, and lo, the quotation, before ho.",
  },
  {
    id: "it.b2.language.05",
    level: 4,
    section: "language",
    kind: "gap",
    title: "A deadline despite a problem",
    instruction: "Choose the form that completes the sentence.",
    capability: "Use a concessive clause with the subjunctive.",
    estimatedSeconds: 30,
    prompt:
      "Benché il sistema ___ lento, siamo riusciti a inviare la domanda entro la scadenza.",
    options: ["era", "fosse", "sarebbe", "essendo"],
    answerIndex: 1,
    explanation:
      "Benché introduces a concessive clause; in this past context fosse is the appropriate subjunctive.",
  },
  {
    id: "it.b2.language.06",
    level: 4,
    section: "language",
    kind: "gap",
    title: "An earlier agreement",
    instruction:
      "Choose the form that marks the decision as an earlier past event.",
    capability: "Express an event completed before another past event.",
    estimatedSeconds: 30,
    prompt: "Quando è arrivata la conferma, noi ___ già scelto un'altra sede.",
    options: ["abbiamo", "avremmo", "avevamo", "avremo"],
    answerIndex: 2,
    explanation:
      "Avevamo scelto places the venue decision before the later confirmation.",
  },
  {
    id: "it.b2.language.07",
    level: 4,
    section: "language",
    kind: "choice",
    title: "Understanding a decision notice",
    instruction: "Choose the sentence with the same meaning.",
    capability: "Recognize a consequence expressed through the passive voice.",
    estimatedSeconds: 30,
    prompt:
      "«Le richieste prive di firma verranno respinte». Quale frase esprime lo stesso significato?",
    options: [
      "L'ufficio rifiuterà le richieste non firmate.",
      "L'ufficio restituirà le richieste da firmare prima di valutarle.",
      "L'ufficio rinvierà l'esame delle richieste non firmate.",
      "L'ufficio rifiuterà soltanto le richieste firmate in modo illeggibile.",
    ],
    answerIndex: 0,
    explanation:
      "Verranno respinte means will be rejected; prive di firma means without a signature.",
  },
  {
    id: "it.b2.language.08",
    level: 4,
    section: "language",
    kind: "gap",
    title: "A different solution",
    instruction: "Choose the expression that completes the contrast.",
    capability: "Use a connector that explicitly contrasts two alternatives.",
    estimatedSeconds: 30,
    prompt:
      "Non proponiamo di eliminare il servizio, ___ di ridurne gli orari nei mesi meno affollati.",
    options: ["siccome", "purché", "nonostante", "bensì"],
    answerIndex: 3,
    explanation:
      "Non ... bensì corrects one interpretation by contrasting it with the proposed alternative.",
  },
  {
    id: "it.b2.language.09",
    level: 4,
    section: "language",
    kind: "choice",
    title: "A conditional reimbursement",
    instruction: "Choose the interpretation supported by the sentence.",
    capability: "Understand a condition in formal service language.",
    estimatedSeconds: 30,
    prompt:
      "«Il rimborso sarà effettuato a condizione che venga presentata la ricevuta». Che cosa significa?",
    options: [
      "La ricevuta può essere consegnata dopo aver ricevuto il rimborso.",
      "Occorre consegnare la ricevuta per ottenere il rimborso.",
      "Occorre richiedere il rimborso prima di ottenere la ricevuta.",
      "La ricevuta è necessaria solo se si richiede un rimborso in contanti.",
    ],
    answerIndex: 1,
    explanation:
      "A condizione che makes submission of the receipt a necessary condition for reimbursement.",
  },
  {
    id: "it.b2.language.10",
    level: 4,
    section: "language",
    kind: "choice",
    title: "Clarifying a disagreement",
    instruction:
      "Choose a proposal that keeps both channels and avoids conflicting bookings.",
    capability: "Express qualified disagreement in a collaborative register.",
    estimatedSeconds: 30,
    prompt:
      "Una collega dice: «Con le prenotazioni online escludiamo chi non usa internet». Vuoi mantenere anche il telefono, ma evitare che la stessa sala venga prenotata due volte. Che cosa rispondi?",
    options: [
      "Capisco il rischio. Terrei solo le prenotazioni telefoniche e userei il sito per pubblicare gli orari.",
      "Capisco il rischio. Proverei prima il solo sito e aggiungerei il telefono se arrivassero segnalazioni.",
      "Capisco il rischio. Affiancherei al sito il telefono, inserendo tutte le prenotazioni nello stesso calendario.",
      "Capisco il rischio. Lascerei i soci liberi di prenotare sul sito o al telefono, senza un calendario comune.",
    ],
    answerIndex: 2,
    explanation:
      "The reply preserves phone and online access while keeping all bookings in one calendar. Separate calendars can produce conflicting bookings.",
  },
  {
    id: "it.b2.reading.01",
    level: 4,
    section: "reading",
    kind: "comprehension",
    title: "A repair service worth measuring",
    instruction: "Read the text.",
    capability:
      "Identify an argument, interpret limitations and distinguish evidence from a conclusion.",
    estimatedSeconds: 150,
    passage:
      "Il comune ha sperimentato per sei mesi uno sportello gratuito per la riparazione di piccoli elettrodomestici. Il progetto mirava a ridurre i rifiuti, ma i risultati non si possono valutare contando soltanto gli oggetti consegnati. Su cento apparecchi ricevuti, sessanta sono tornati a funzionare; venti richiedevano pezzi che i proprietari hanno preferito non acquistare, mentre gli altri erano troppo danneggiati. Inoltre, alcune persone avrebbero comunque fatto riparare il proprio apparecchio a pagamento. Il numero delle riparazioni, quindi, non coincide necessariamente con quello degli acquisti evitati. Nonostante questi limiti, lo sportello ha avuto un effetto utile: molti partecipanti hanno imparato a riconoscere guasti semplici e a descriverli a un tecnico. Il gruppo di valutazione propone di proseguire il servizio, raccogliendo però informazioni sull'uso degli oggetti tre mesi dopo la riparazione. Suggerisce anche di pubblicare il costo medio di ogni intervento, affinché i cittadini possano confrontare il progetto con altre iniziative ambientali. Aumentare subito i giorni di apertura, senza questi dati, renderebbe più difficile capire se il servizio merita maggiori risorse.",
    questions: [
      {
        id: "it.b2.reading.01.q1",
        prompt:
          "Perché il numero delle riparazioni non basta a valutare il progetto?",
        options: [
          "Indica gli oggetti ricevuti, ma non quanti siano tornati a funzionare.",
          "Include soltanto gli interventi per cui i pezzi erano gratuiti.",
          "Permette di valutare gli acquisti evitati, ma non il costo dei pezzi.",
          "Include riparazioni che gli utenti avrebbero comunque fatto a pagamento.",
        ],
        answerIndex: 3,
        explanation:
          "Some participants would have paid for repairs anyway, so repaired objects do not equal prevented purchases.",
      },
      {
        id: "it.b2.reading.01.q2",
        prompt:
          "Quale beneficio viene riconosciuto anche in presenza di dati incompleti?",
        options: [
          "I partecipanti hanno imparato a riconoscere e descrivere alcuni guasti.",
          "Gli utenti hanno imparato a riparare da soli ogni apparecchio.",
          "Gli utenti hanno comprato meno apparecchi nei tre mesi successivi.",
          "I tecnici hanno ridotto il costo medio degli interventi.",
        ],
        answerIndex: 0,
        explanation:
          "The report explicitly identifies learning to recognize and describe faults as a useful effect.",
      },
      {
        id: "it.b2.reading.01.q3",
        prompt: "Quale posizione assume il gruppo di valutazione?",
        options: [
          "Sospendere il servizio finché non si conoscerà il costo medio.",
          "Ampliare gli orari e valutare in seguito gli acquisti evitati.",
          "Proseguire e raccogliere dati prima di decidere un ampliamento.",
          "Proseguire soltanto con gli interventi che non richiedono pezzi.",
        ],
        answerIndex: 2,
        explanation:
          "The recommendation is to continue with follow-up and cost data before expanding opening days.",
      },
    ],
  },
  {
    id: "it.b2.reading.02",
    level: 4,
    section: "reading",
    kind: "comprehension",
    title: "A course with limited places",
    instruction: "Read the text.",
    capability:
      "Apply multiple conditions and distinguish an exception from the general rule.",
    estimatedSeconds: 150,
    passage:
      "Il centro di formazione offre un corso gratuito per persone che desiderano aprire una piccola attività. I posti sono ventiquattro. La data d'invio della domanda non dà priorità: tutte le richieste ricevute entro il 12 settembre saranno valutate insieme. Avranno precedenza le persone che non hanno già frequentato un corso finanziato dal centro negli ultimi dodici mesi. Se le domande con la stessa priorità supereranno i posti disponibili, si procederà a un sorteggio. L'ammissione resta provvisoria fino alla conferma via e-mail, che deve arrivare entro cinque giorni dalla comunicazione del risultato. Chi non conferma lascia il posto a una persona in lista d'attesa. Per ricevere l'attestato occorre frequentare almeno l'ottanta per cento delle ore. Le assenze per malattia, anche se documentate, non abbassano questa soglia; permettono però di recuperare le lezioni nel gruppo successivo, se ci sono posti. L'attestato certifica la partecipazione, non autorizza ad aprire un'attività: eventuali permessi devono essere richiesti agli uffici competenti.",
    questions: [
      {
        id: "it.b2.reading.02.q1",
        prompt:
          "Anna invia la domanda prima di tutti, ma ha seguito un corso finanziato due mesi fa. Quale affermazione è corretta?",
        options: [
          "La sua domanda viene valutata prima perché inviata per prima.",
          "Chi non ha seguito corsi finanziati negli ultimi dodici mesi ha precedenza su di lei.",
          "Il corso già seguito esclude la sua domanda dal sorteggio in ogni caso.",
          "La sua domanda ha la stessa priorità di chi non ha seguito corsi.",
        ],
        answerIndex: 1,
        explanation:
          "Priority depends on previous funded attendance, not on submitting first. Previous attendance does not itself prohibit applying.",
      },
      {
        id: "it.b2.reading.02.q2",
        prompt:
          "Che cosa accade se una persona ammessa non conferma entro cinque giorni?",
        options: [
          "Mantiene il posto finché non comincia il corso.",
          "Può mantenere il posto dando conferma telefonica.",
          "Passa automaticamente in fondo alla lista d'attesa.",
          "Il suo posto viene offerto a una persona in lista d'attesa.",
        ],
        answerIndex: 3,
        explanation:
          "Admission remains provisional until timely confirmation; otherwise the place is offered to the waiting list.",
      },
      {
        id: "it.b2.reading.02.q3",
        prompt: "Quale possibilità offre un certificato medico per le assenze?",
        options: [
          "Recuperare nel gruppo successivo se c'è posto, senza ridurre la frequenza richiesta.",
          "Ridurre la soglia di frequenza in proporzione ai giorni di malattia.",
          "Recuperare nel gruppo successivo, dove un posto è garantito.",
          "Ricevere l'attestato senza recupero, se le assenze sono tutte documentate.",
        ],
        answerIndex: 0,
        explanation:
          "Illness documentation permits conditional recovery, but does not lower the eighty-percent attendance requirement.",
      },
    ],
  },
  {
    id: "it.b2.reading.03",
    level: 4,
    section: "reading",
    kind: "comprehension",
    title: "Who benefits from a quiet street?",
    instruction: "Read the text.",
    capability:
      "Recognize stance, a concession and a proposed compromise in a practical argument.",
    estimatedSeconds: 150,
    passage:
      "Da quando via dei Tigli è chiusa alle auto il sabato, il quartiere sembra più tranquillo. I bambini possono attraversare senza correre e i tavolini hanno reso la strada un luogo di incontro. Sarebbe però troppo semplice concludere che la misura favorisca tutti allo stesso modo. Il panettiere dice di aver perso alcuni clienti anziani che arrivavano in macchina; la libreria, al contrario, registra più visitatori, ma non necessariamente più acquisti. Questi racconti sono utili, anche se non sostituiscono un confronto dei dati prima e dopo la chiusura. Ritengo giusto mantenere la zona pedonale, purché si affrontino le difficoltà di accesso. Un piccolo servizio di trasporto dalla fermata del bus potrebbe aiutare chi cammina con fatica. Le consegne ai negozi potrebbero svolgersi in una fascia mattutina dedicata, prima dell'arrivo dei pedoni. La scelta non deve ridursi a decidere se le automobili siano buone o cattive. Dovremmo chiederci chi riesce a usare lo spazio pubblico e chi, pur beneficiando di una strada più sicura, rischia di restarne escluso. Dopo tre mesi si potrebbero verificare gli effetti delle nuove soluzioni con commercianti e residenti.",
    questions: [
      {
        id: "it.b2.reading.03.q1",
        prompt: "Qual è la posizione dell'autore?",
        options: [
          "Sospendere la zona pedonale fino a un confronto completo dei dati.",
          "Mantenere la zona pedonale affrontando le difficoltà di accesso.",
          "Mantenere gli orari attuali e misurare prima di introdurre altre soluzioni.",
          "Riaprire alle auto la mattina e riservare il pomeriggio ai pedoni.",
        ],
        answerIndex: 1,
        explanation:
          "The author supports pedestrianization subject to addressing access difficulties.",
      },
      {
        id: "it.b2.reading.03.q2",
        prompt: "Come vengono considerati i racconti dei commercianti?",
        options: [
          "Bastano a dimostrare un effetto negativo sulle vendite complessive.",
          "Contano soltanto quando segnalano aumenti dei visitatori.",
          "Sono indicazioni utili da confrontare con i dati prima e dopo.",
          "Rappresentano gli effetti della misura su tutti i commercianti.",
        ],
        answerIndex: 2,
        explanation:
          "The piece acknowledges anecdotes but says they cannot replace comparative data.",
      },
      {
        id: "it.b2.reading.03.q3",
        prompt: "Quale distinzione emerge dal caso della libreria?",
        options: [
          "Il numero dei clienti e quello dei residenti.",
          "Il sabato e gli altri giorni di apertura.",
          "Gli acquisti prima e dopo l'introduzione del bus.",
          "L'aumento dei visitatori e l'aumento delle vendite.",
        ],
        answerIndex: 3,
        explanation:
          "The bookshop sees more visitors but not necessarily more purchases. The text distinguishes attendance from sales.",
      },
    ],
  },
  {
    id: "it.b2.listening.01",
    level: 4,
    section: "listening",
    kind: "comprehension",
    title: "Trying an evening opening",
    instruction: "Listen to the recording.",
    capability:
      "Follow a proposal, reservations and conditions in workplace discussion.",
    estimatedSeconds: 135,
    passage:
      "Vorrei chiarire la mia proposta sull'apertura serale della biblioteca. Non sto suggerendo di aggiungere ore al turno di tutti. Propongo di spostare una delle mattine meno frequentate al giovedì sera, per un periodo di prova di due mesi. Capisco la preoccupazione di chi teme che gli studenti occupino tutti i posti, ma potremmo riservarne una parte a chi viene per consultare documenti o usare i computer. Naturalmente questo richiede un sistema di prenotazione semplice e anche la possibilità di prenotare al banco. Il numero delle persone che entrano non dovrebbe essere l'unico criterio di successo: dovremmo vedere se riusciamo a raggiungere chi oggi non può venire perché lavora. Se alla fine della prova avremo soltanto spostato gli utenti abituali dalla mattina alla sera, non sarà un motivo sufficiente per rendere definitivo il nuovo orario. Prima di decidere, chiederei al personale quali costi e difficoltà prevede, in particolare per la chiusura dell'edificio. Possiamo provare, ma con obiettivi chiari e una verifica alla fine.",
    questions: [
      {
        id: "it.b2.listening.01.q1",
        prompt: "Quale cambiamento propone la persona che parla?",
        options: [
          "Spostare una mattina poco frequentata al giovedì sera per due mesi.",
          "Aggiungere un giovedì sera ogni settimana per due mesi.",
          "Alternare ogni settimana una mattina e una serata per due mesi.",
          "Trasferire stabilmente l'apertura del giovedì mattina alla sera.",
        ],
        answerIndex: 0,
        explanation:
          "The proposal shifts an underused morning to Thursday evening for a two-month trial.",
      },
      {
        id: "it.b2.listening.01.q2",
        prompt: "Quale risultato renderebbe la prova utile secondo chi parla?",
        options: [
          "Spostare alla sera gli utenti abituali senza perdere presenze.",
          "Riempire i posti anche rinunciando alla consultazione di documenti.",
          "Permettere l'accesso a chi ora non può venire per motivi di lavoro.",
          "Ridurre il costo per visita senza cambiare il pubblico raggiunto.",
        ],
        answerIndex: 2,
        explanation:
          "Success should include access for working people currently unable to attend, rather than a shift of existing visitors.",
      },
      {
        id: "it.b2.listening.01.q3",
        prompt: "Perché la persona propone anche la prenotazione al banco?",
        options: [
          "Per assegnare tutti i posti a chi consulta documenti.",
          "Per non rendere il nuovo sistema accessibile soltanto online.",
          "Per verificare quante ore di lavoro siano state risparmiate.",
          "Per spostare le prenotazioni degli studenti al mattino.",
        ],
        answerIndex: 1,
        explanation:
          "The speaker asks for a simple booking system with a desk option. This gives access beyond online reservations.",
      },
    ],
  },
  {
    id: "it.b2.listening.02",
    level: 4,
    section: "listening",
    kind: "comprehension",
    title: "What an online service actually changed",
    instruction: "Listen to the recording.",
    capability:
      "Distinguish a reported improvement from an unsupported causal claim.",
    estimatedSeconds: 135,
    passage:
      "Il nuovo sistema di prenotazione ha ridotto le code allo sportello. Possiamo dire che ha risolto il problema? In parte. Le attese sono diminuite, ma durante lo stesso periodo abbiamo anche assunto due impiegati, quindi non possiamo attribuire tutto il risultato al sito. E chi non usa internet? All'inizio avevamo sottovalutato questa difficoltà. Ora si può prenotare per telefono o chiedere aiuto in biblioteca. Non è una soluzione perfetta: alcune persone continuano ad arrivare senza appuntamento perché non conoscono queste possibilità. Quindi tornerete al vecchio sistema? No, sarebbe un passo indietro per chi adesso riesce a organizzarsi meglio. Preferiamo correggere il servizio. Il prossimo mese invieremo una spiegazione stampata insieme alle comunicazioni dell'ufficio. Misureremo anche quante persone rinunciano dopo aver provato a prenotare. Un sito può sembrare efficiente se contiamo soltanto le pratiche completate, mentre gli utenti che non riescono a iniziare restano invisibili. La mia soddisfazione è quindi prudente: abbiamo migliorato una parte dell'esperienza, ma dobbiamo capire meglio chi è rimasto fuori.",
    questions: [
      {
        id: "it.b2.listening.02.q1",
        prompt:
          "Perché non si può attribuire tutta la riduzione delle attese al sito?",
        options: [
          "Il sito è stato introdotto dopo che le code erano diminuite.",
          "Il sito registra soltanto le persone che prenotano al telefono.",
          "Nello stesso periodo sono diminuite le pratiche da completare.",
          "Nello stesso periodo sono stati assunti due impiegati.",
        ],
        answerIndex: 3,
        explanation:
          "Two additional employees are a concurrent change that could also explain shorter waits.",
      },
      {
        id: "it.b2.listening.02.q2",
        prompt:
          "Quale informazione vogliono raccogliere oltre alle pratiche completate?",
        options: [
          "Quanti utenti passano dalla prenotazione telefonica al sito.",
          "Quanti utenti rinunciano dopo aver tentato di prenotare.",
          "Quante comunicazioni stampate vengono inviate dall'ufficio.",
          "Quanto tempo impiegano i due nuovi impiegati per ogni pratica.",
        ],
        answerIndex: 1,
        explanation:
          "The interviewee wants to measure abandonment so unsuccessful users are counted.",
      },
      {
        id: "it.b2.listening.02.q3",
        prompt:
          "Quale difficoltà permane dopo l'introduzione del telefono e dell'aiuto in biblioteca?",
        options: [
          "Alcuni utenti non conoscono le nuove possibilità di prenotazione.",
          "Gli utenti devono ancora prenotare esclusivamente online.",
          "Il servizio telefonico accetta solo utenti già registrati sul sito.",
          "La biblioteca aiuta soltanto chi ha già completato la domanda.",
        ],
        answerIndex: 0,
        explanation:
          "Some people still arrive without an appointment because they do not know the alternatives exist.",
      },
    ],
  },
  {
    id: "it.b2.listening.03",
    level: 4,
    section: "listening",
    kind: "comprehension",
    title: "Agreeing how to choose a supplier",
    instruction: "Listen to the recording.",
    capability:
      "Follow competing priorities and identify the agreed next step.",
    estimatedSeconds: 135,
    passage:
      "Per il materiale del laboratorio, io sceglierei il fornitore con il prezzo più basso. Con il risparmio potremmo comprare altre due sedie. Capisco, ma quel preventivo non comprende la consegna e promette solo una data indicativa. Se il materiale arriva dopo l'inizio del corso, le sedie non ci aiuteranno. Hai ragione sulla consegna, però l'altro fornitore costa quasi il venti per cento in più. Non possiamo spendere senza controllare. Certo. Chiederei al primo un preventivo completo e una data garantita. Se la differenza resta grande e può consegnare in tempo, lo scegliamo. Altrimenti, il prezzo maggiore del secondo potrebbe essere giustificato. Potremmo anche ordinare meno materiale per la prima settimana e comprare il resto dopo aver visto quanti partecipanti si presentano. Questa soluzione riduce il rischio, ma il corso è già quasi pieno e fare due ordini potrebbe aumentare i costi di trasporto. Allora chiediamo a entrambi il costo totale per un ordine unico, con la stessa data di consegna, e decidiamo domani sui dati confrontabili. D'accordo, scrivo io le richieste oggi.",
    questions: [
      {
        id: "it.b2.listening.03.q1",
        prompt: "Qual è la principale riserva sul preventivo più economico?",
        options: [
          "Comprende troppe sedie rispetto ai partecipanti.",
          "Non include la consegna e non garantisce quando arriverà il materiale.",
          "Richiede due ordini obbligatori.",
          "Costa già il venti per cento in più.",
        ],
        answerIndex: 1,
        explanation:
          "The cheap quotation excludes delivery and gives only an approximate date.",
      },
      {
        id: "it.b2.listening.03.q2",
        prompt: "Perché l'idea di due ordini viene messa in dubbio?",
        options: [
          "Il corso potrebbe avere troppo pochi iscritti per giustificare un ordine.",
          "La consegna del secondo ordine non può essere garantita in tempo.",
          "Gli iscritti sono già quasi al completo e due trasporti possono costare di più.",
          "Il costo delle sedie potrebbe annullare il risparmio sul materiale.",
        ],
        answerIndex: 2,
        explanation:
          "Expected participation is already high, while two shipments may add transport costs.",
      },
      {
        id: "it.b2.listening.03.q3",
        prompt: "Quale passo viene concordato?",
        options: [
          "Chiedere soltanto al primo fornitore di garantire la data di consegna.",
          "Dividere l'ordine e confrontare i costi dopo la prima settimana.",
          "Scegliere il secondo fornitore per evitare ritardi nell'avvio del corso.",
          "Chiedere a entrambi il costo totale di un ordine con la stessa data di consegna.",
        ],
        answerIndex: 3,
        explanation:
          "They agree to obtain comparable full quotations and decide the following day.",
      },
    ],
  },
  {
    id: "it.b2.writing.01",
    level: 4,
    section: "writing",
    kind: "production",
    title: "Requesting a proportionate remedy",
    instruction:
      "Write a brief formal email in Italian. Include every requested point.",
    capability:
      "Present a documented complaint and justify a proportionate request.",
    estimatedSeconds: 240,
    prompt:
      "Hai pagato un corso di fotografia di quattro incontri. Due incontri sono stati annullati e sostituiti con video registrati, ma la pubblicità prometteva lezioni pratiche in presenza. Scrivi alla scuola: descrivi la differenza, spiega perché i video non soddisfano la tua esigenza e chiedi una soluzione ragionevole.",
    minWords: 90,
    maxWords: 140,
    criteria: [
      "Distinguish what was advertised from what was delivered.",
      "Explain the practical effect on your learning needs.",
      "Request and justify a proportionate remedy.",
      "Use formal register, logical organization and vocabulary with enough precision for the situation.",
    ],
    sampleResponse:
      "Gentile responsabile, vi scrivo in merito al corso di fotografia acquistato il mese scorso. Il programma prevedeva quattro incontri pratici in presenza, mentre due lezioni sono state annullate e sostituite con video. Comprendo che possano verificarsi imprevisti, ma ho scelto il corso proprio per ricevere indicazioni mentre uso la macchina fotografica. I video offrono informazioni utili, però non permettono di fare domande sui miei errori. Vi chiedo quindi di organizzare due incontri di recupero oppure di rimborsare la parte del costo relativa alle lezioni annullate. Preferirei il recupero, purché si svolga entro il prossimo mese. Allego la conferma di iscrizione e attendo una vostra proposta. Cordiali saluti, Sara Conti.",
  },
  {
    id: "it.b2.writing.02",
    level: 4,
    section: "writing",
    kind: "production",
    title: "A fair equipment loan policy",
    instruction: "Write a proposal in Italian for the association committee.",
    capability:
      "Compare policies and recommend a compromise that balances access and continuity.",
    estimatedSeconds: 240,
    prompt:
      "La tua associazione presta attrezzi ai soci. Con prestiti di tre giorni tutti avrebbero più occasioni di usarli, ma alcuni lavori richiedono una settimana. Con rinnovi illimitati i lavori possono continuare, ma altri soci rischiano di aspettare a lungo. Proponi una regola, confrontala con queste alternative e indica come valutarla.",
    minWords: 90,
    maxWords: 140,
    criteria: [
      "Compare short loans and unlimited renewals.",
      "Recommend a rule that considers both waiting members and unfinished work.",
      "Acknowledge a concrete drawback or exception.",
      "Propose a check of the results and organize the argument clearly.",
    ],
    sampleResponse:
      "Propongo prestiti di una settimana, con un solo rinnovo quando nessun altro socio ha prenotato l'attrezzo. Il limite di tre giorni favorirebbe una rapida circolazione, ma potrebbe interrompere lavori già iniziati; i rinnovi senza limite, invece, renderebbero imprevedibile l'attesa. La regola proposta permetterebbe di organizzarsi senza trattenere gli attrezzi troppo a lungo. Il principale limite è che un lavoro complesso potrebbe comunque restare incompleto. In questi casi il socio dovrebbe concordare una soluzione prima del prestito, senza scavalcare chi è in attesa. Dopo sei settimane confronterei i tempi di attesa, i rinnovi concessi e le segnalazioni sui lavori interrotti, per capire se modificare la durata.",
  },
  {
    id: "it.b2.writing.03",
    level: 4,
    section: "writing",
    kind: "production",
    title: "Explaining a decision to a team",
    instruction:
      "Write a brief team message in Italian using the facts provided.",
    capability:
      "Synthesize constraints and explain a justified decision with a contingency.",
    estimatedSeconds: 240,
    prompt:
      "Devi scegliere il luogo di un incontro: la sala A costa 80 euro, ha 12 posti ed è vicino alla stazione; la sala B costa 50 euro, ha 20 posti, ma richiede 25 minuti di bus. Sono previste 16 persone, quattro arrivano in treno. Comunica al gruppo la tua scelta, spiega i compromessi e proponi un aiuto per gli arrivi.",
    minWords: 90,
    maxWords: 140,
    criteria: [
      "Use the stated capacity, price and travel facts accurately.",
      "Make a feasible choice for sixteen attendees.",
      "Acknowledge the travel disadvantage and propose useful help.",
      "Present the decision and reasons clearly, without inventing a capacity change.",
    ],
    sampleResponse:
      "Ciao a tutti, propongo di prenotare la sala B per il nostro incontro. La sala A sarebbe più comoda per chi arriva in treno, ma i suoi dodici posti non bastano per le sedici persone previste. La sala B può accoglierci tutti e costa trenta euro in meno. Il principale svantaggio è il tragitto in bus, che richiede venticinque minuti. Per aiutare i quattro partecipanti che arrivano alla stazione, invierò gli orari e le indicazioni della fermata. Potremmo anche organizzare un punto di incontro e fare il percorso insieme. Prima di confermare la prenotazione controllerò che il bus permetta di arrivare in tempo; in caso contrario cercheremo un'altra sala abbastanza grande.",
  },
  {
    id: "it.b2.speaking.01",
    level: 4,
    section: "speaking",
    kind: "production",
    title: "Responding to a budget objection",
    instruction:
      "Answer aloud in Italian as if speaking at a committee meeting. Speak for about ninety seconds.",
    capability:
      "Defend a proposal while acknowledging and addressing a practical objection.",
    estimatedSeconds: 135,
    prompt:
      "Proponi di prolungare l'orario di un centro di quartiere una sera alla settimana. Un membro del comitato obietta che il personale costa troppo. Rispondi: riconosci il problema, spiega il beneficio per chi lavora e proponi una prova con un criterio per decidere se continuare.",
    minWords: 80,
    maxWords: 140,
    criteria: [
      "Acknowledge the staffing cost objection.",
      "Explain the benefit for people who work during the day.",
      "Propose a bounded trial and an explicit continuation criterion.",
      "Develop connected, intelligible speech with relevant support; do not grade pronunciation from a transcript alone.",
    ],
    sampleResponse:
      "Capisco la preoccupazione per il costo del personale e non propongo di aumentare l'orario senza una verifica. Il centro però chiude quando molte persone stanno ancora lavorando, quindi una parte del quartiere non riesce a usarlo. Potremmo provare un'apertura serale per sei settimane, spostando alcune ore da una mattina poco frequentata. In questo modo limiteremmo la spesa aggiuntiva. Durante la prova registreremmo quante persone vengono e chiederemmo se prima potevano frequentare il centro. Continuerei soltanto se raggiungessimo nuovi partecipanti e il costo restasse entro il limite concordato. Se venissero solo gli utenti abituali in un altro orario, dovremmo rivedere la proposta.",
  },
  {
    id: "it.b2.speaking.02",
    level: 4,
    section: "speaking",
    kind: "production",
    title: "Making a supplier recommendation",
    instruction:
      "Answer aloud in Italian as if advising a colleague. Speak for about ninety seconds.",
    capability:
      "Compare conditions and make a recommendation that follows from the evidence.",
    estimatedSeconds: 135,
    prompt:
      "Un laboratorio deve comprare materiale entro venerdì. Il fornitore A chiede 180 euro con consegna garantita giovedì; B chiede 150 euro, più 20 euro di trasporto, e indica una consegna tra giovedì e lunedì. Consiglia un'opzione, spiega il costo reale e considera quando sceglieresti diversamente.",
    minWords: 80,
    maxWords: 140,
    criteria: [
      "Calculate B's delivered cost correctly as 170 euros.",
      "Recommend an option consistent with the Friday deadline.",
      "Weigh the ten-euro difference against delivery risk.",
      "Explain a condition under which the recommendation would change, using organized speech.",
    ],
    sampleResponse:
      "Consiglierei il fornitore A. Il suo prezzo è di centottanta euro, mentre B non costa realmente centocinquanta: con il trasporto arriviamo a centosettanta. Risparmieremmo quindi solo dieci euro, ma il materiale potrebbe arrivare lunedì, dopo la scadenza. Se il laboratorio deve iniziare venerdì, quel rischio mi sembra maggiore del piccolo risparmio. A garantisce invece la consegna giovedì e ci lascia anche il tempo di controllare l'ordine. Prima di confermare chiederei che la data sia scritta nel preventivo. Sceglierei B se potessimo rinviare l'attività senza problemi oppure se offrisse la stessa garanzia di consegna senza aumentare il costo.",
  },
  {
    id: "it.b2.speaking.03",
    level: 4,
    section: "speaking",
    kind: "production",
    title: "Explaining a result without overstating it",
    instruction:
      "Answer aloud in Italian as if reporting to the volunteer group. Speak for about ninety seconds.",
    capability:
      "Summarize evidence, qualify a conclusion and identify useful follow-up information.",
    estimatedSeconds: 135,
    prompt:
      "Un servizio di aiuto con i moduli online ha ricevuto 40 persone; 30 hanno completato la domanda, 6 devono tornare con documenti mancanti e 4 hanno rinunciato. Il responsabile dice: «Il servizio funziona per tutti». Rispondi in modo costruttivo: presenta i risultati, chiarisci il limite della conclusione e proponi un miglioramento.",
    minWords: 80,
    maxWords: 140,
    criteria: [
      "Report the three outcome groups accurately.",
      "Explain why thirty successes do not support success for everyone.",
      "Suggest help relevant to missing documents or abandonment.",
      "Use a constructive register and qualify the claim with clear reasoning.",
    ],
    sampleResponse:
      "I risultati sono incoraggianti: trenta persone su quaranta hanno completato la domanda. Non direi però che il servizio funziona già per tutti, perché sei persone devono tornare con altri documenti e quattro hanno rinunciato. Non sappiamo ancora perché abbiano deciso di fermarsi. Potremmo contattarle, se sono d'accordo, per capire quali difficoltà hanno incontrato. Per chi non aveva i documenti necessari, preparerei una lista semplice da inviare prima dell'appuntamento. Nel prossimo mese controllerei quanti riescono a completare la domanda al primo incontro e quanti tornano dopo. Questo ci permetterebbe di migliorare il servizio senza ignorare il lavoro utile che i volontari hanno già fatto.",
  },
];
