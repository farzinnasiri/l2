import type { ItalianExamTask } from "../../../../shared/assessment/model";

// Original placement material. These short tasks sample advanced abilities;
// they do not reproduce or replace a certification examination.
export const C1_C2_BANK: ItalianExamTask[] = [
  {
    id: "it.c1.language.01",
    level: 5,
    section: "language",
    kind: "gap",
    title: "A past assumption",
    instruction: "Choose the form that completes the sentence.",
    capability: "Maintain tense relationships in an unreal past condition.",
    estimatedSeconds: 30,
    prompt:
      "Se il comitato ___ i residenti, avrebbe evitato di presentare una proposta già contestata.",
    options: [
      "avesse consultato",
      "consulterebbe",
      "abbia consultato",
      "avrà consultato",
    ],
    answerIndex: 0,
    explanation:
      "The past unreal condition pairs congiuntivo trapassato with condizionale passato.",
  },
  {
    id: "it.c1.language.02",
    level: 5,
    section: "language",
    kind: "gap",
    title: "A concession",
    instruction: "Choose the connector that preserves the intended contrast.",
    capability: "Use concessive cohesion with the subjunctive.",
    estimatedSeconds: 30,
    prompt:
      "___ il progetto presenti costi iniziali elevati, i benefici a lungo termine ne giustificano l'avvio.",
    options: ["Affinché", "Benché", "Dato che", "Purché"],
    answerIndex: 1,
    explanation:
      "Benché concedes the high initial costs before contrasting them with the benefits.",
  },
  {
    id: "it.c1.language.03",
    level: 5,
    section: "language",
    kind: "gap",
    title: "An official notice",
    instruction: "Choose the form appropriate to this formal notice.",
    capability: "Recognize impersonal constructions and agreement.",
    estimatedSeconds: 30,
    prompt:
      "Prima di accedere all'archivio, occorre che ___ le condizioni d'uso.",
    options: ["si accetta", "si accettino", "si accetterebbe", "si accetti"],
    answerIndex: 1,
    explanation:
      "The plural conditions require si accettino after occorre che.",
  },
  {
    id: "it.c1.language.04",
    level: 5,
    section: "language",
    kind: "choice",
    title: "Diplomatic disagreement",
    instruction:
      "Choose a formal reply that asks for more evidence before deciding.",
    capability: "Adapt disagreement to a professional register.",
    estimatedSeconds: 30,
    prompt:
      "La responsabile propone di chiudere subito il servizio. Tu ritieni che manchino dati sufficienti.",
    options: [
      "Comprendo le difficoltà del servizio; chiederei quindi di chiuderlo in attesa di ulteriori dati.",
      "I dati già disponibili mi sembrano sufficienti; proporrei di confermare la chiusura.",
      "Comprendo le ragioni della proposta; valuterei però i dati prima di una decisione definitiva.",
      "Per evitare una decisione affrettata, eviterei di raccogliere altri dati e manterrei tutto com'è.",
    ],
    answerIndex: 2,
    explanation:
      "This reply acknowledges the proposal while postponing a final decision until the evidence has been reviewed.",
  },
  {
    id: "it.c1.language.05",
    level: 5,
    section: "language",
    kind: "gap",
    title: "An unresolved issue",
    instruction: "Choose the expression that fits the meaning.",
    capability: "Use common idiomatic vocabulary in context.",
    estimatedSeconds: 30,
    prompt:
      "Il finanziamento non è affatto definito: siamo ancora ___, anche se i dettagli tecnici sono pronti.",
    options: [
      "a buon punto",
      "in alto mare",
      "in dirittura d'arrivo",
      "a posto",
    ],
    answerIndex: 1,
    explanation:
      "Essere in alto mare means that a matter remains far from resolved.",
  },
  {
    id: "it.c1.language.06",
    level: 5,
    section: "language",
    kind: "gap",
    title: "A previous agreement",
    instruction:
      "Choose the form that makes the agreement earlier than the discovery.",
    capability: "Express anteriority within an embedded clause.",
    estimatedSeconds: 30,
    prompt:
      "Solo durante la riunione ho scoperto che loro ___ già un accordo la settimana prima.",
    options: [
      "raggiungano",
      "raggiungeranno",
      "avevano raggiunto",
      "raggiungerebbero",
    ],
    answerIndex: 2,
    explanation:
      "Trapassato prossimo places the agreement before the past moment of discovery.",
  },
  {
    id: "it.c1.language.07",
    level: 5,
    section: "language",
    kind: "gap",
    title: "A condition for approval",
    instruction: "Choose the connector that states a necessary condition.",
    capability: "Distinguish a condition from a purpose or concession.",
    estimatedSeconds: 30,
    prompt:
      "Autorizzeremo l'iniziativa ___ venga garantito l'accesso anche alle persone con mobilità ridotta.",
    options: ["sebbene", "anziché", "purché", "siccome"],
    answerIndex: 2,
    explanation: "Purché makes accessibility a condition of authorization.",
  },
  {
    id: "it.c1.language.08",
    level: 5,
    section: "language",
    kind: "choice",
    title: "A qualified claim",
    instruction:
      "Choose the paraphrase that preserves the degree of certainty.",
    capability: "Interpret hedging without turning it into certainty.",
    estimatedSeconds: 30,
    prompt:
      "Non è escluso che il calo delle iscrizioni dipenda anche dagli orari poco flessibili.",
    options: [
      "Gli orari sarebbero probabilmente la principale causa del calo.",
      "Gli orari potrebbero contribuire al calo insieme ad altre cause.",
      "Il calo dipenderebbe dagli orari, salvo prova contraria.",
      "Solo un cambiamento degli orari potrebbe chiarire le cause del calo.",
    ],
    answerIndex: 1,
    explanation:
      "Non è escluso signals a possibility, and anche allows other contributing causes.",
  },
  {
    id: "it.c1.language.09",
    level: 5,
    section: "language",
    kind: "gap",
    title: "A completed action",
    instruction:
      "Choose the form that connects the completed action to its consequence.",
    capability: "Interpret an implicit temporal clause with a past gerund.",
    estimatedSeconds: 30,
    prompt:
      "___ tutte le alternative, il gruppo ha scelto la soluzione meno onerosa.",
    options: [
      "Volendo valutare",
      "Avendo valutato",
      "Senza aver valutato",
      "Dovendo valutare",
    ],
    answerIndex: 1,
    explanation:
      "Avendo valutato indicates that reviewing the alternatives preceded the choice.",
  },
  {
    id: "it.c1.language.10",
    level: 5,
    section: "language",
    kind: "choice",
    title: "A precise consequence",
    instruction: "Choose the sentence that makes the causal link explicit.",
    capability: "Use cohesive reference in a formal explanation.",
    estimatedSeconds: 30,
    prompt:
      "Il campione include soltanto clienti abituali. I risultati non rappresentano tutti gli utenti.",
    options: [
      "Il campione include soltanto clienti abituali; pertanto i risultati non rappresentano tutti gli utenti.",
      "Il campione include soltanto clienti abituali; infatti i risultati non rappresentano tutti gli utenti.",
      "Il campione include soltanto clienti abituali; tuttavia i risultati non rappresentano tutti gli utenti.",
      "Il campione include soltanto clienti abituali; inoltre i risultati non rappresentano tutti gli utenti.",
    ],
    answerIndex: 0,
    explanation:
      "Pertanto marks the sampling limitation as the reason for the limited generalizability.",
  },
  {
    id: "it.c1.reading.01",
    level: 5,
    section: "reading",
    kind: "comprehension",
    title: "An extended opening trial",
    instruction: "Read the text.",
    capability: "Infer stance and distinguish evidence from interpretation.",
    estimatedSeconds: 135,
    passage:
      "La biblioteca ha sperimentato l'apertura serale per sei settimane. Il numero complessivo degli accessi è rimasto stabile, mentre sono aumentate le presenze di chi lavora fino al tardo pomeriggio. Definire il progetto un fallimento sulla sola base degli ingressi sarebbe dunque frettoloso. Non sappiamo ancora se i nuovi orari abbiano consentito a persone prima escluse di usare il servizio o abbiano soltanto redistribuito le visite. Prima di estendere la sperimentazione, sarebbe utile chiedere agli utenti quali alternative avrebbero avuto. La biblioteca non vende biglietti: una sala meno affollata può avere comunque un valore pubblico.",
    questions: [
      {
        id: "it.c1.reading.01.q1",
        prompt: "Quale posizione assume l'autore?",
        options: [
          "Considera l'accesso dei lavoratori sufficiente per dichiarare riuscita la prova.",
          "Sospende il giudizio finché non si distingueranno nuove opportunità e visite redistribuite.",
          "Propone di valutare la prova soltanto in base alla stabilità degli ingressi.",
          "Ritiene che una sala meno affollata dimostri già un miglioramento dell'accesso.",
        ],
        answerIndex: 1,
        explanation:
          "The author questions a verdict based only on attendance and asks for evidence about access.",
      },
      {
        id: "it.c1.reading.01.q2",
        prompt: "Quale informazione manca?",
        options: [
          "Se il totale degli accessi sia aumentato durante la prova.",
          "Se siano cresciute le presenze di chi lavora fino al pomeriggio.",
          "Se gli utenti della sera avrebbero potuto visitare la biblioteca in altri orari.",
          "Se la biblioteca abbia sperimentato le nuove aperture per sei settimane.",
        ],
        answerIndex: 2,
        explanation:
          "The unresolved issue is whether evening access includes new users or redistributes existing visits.",
      },
      {
        id: "it.c1.reading.01.q3",
        prompt: "A che cosa serve il riferimento ai biglietti?",
        options: [
          "A proporre un indicatore economico da affiancare agli accessi.",
          "A suggerire che la gratuità spieghi la stabilità degli ingressi.",
          "A giustificare l'estensione senza altre informazioni sugli utenti.",
          "A ricordare che il valore del servizio non coincide con il volume della domanda.",
        ],
        answerIndex: 3,
        explanation:
          "The final contrast explains why attendance alone does not capture the service's public value.",
      },
    ],
  },
  {
    id: "it.c1.reading.02",
    level: 5,
    section: "reading",
    kind: "comprehension",
    title: "Funding conditions",
    instruction: "Read the text.",
    capability: "Interpret formal restrictions and exceptions.",
    estimatedSeconds: 135,
    passage:
      "Il contributo copre le spese sostenute dopo la comunicazione di ammissione, purché coerenti con il progetto approvato. Sono escluse le spese ordinarie dell'associazione, salvo che siano direttamente imputabili alle attività finanziate e documentate separatamente. L'ammissione non comporta l'erogazione automatica dell'intero importo richiesto: il saldo verrà determinato sulla base delle spese riconosciute. Eventuali modifiche sostanziali devono essere autorizzate prima della loro attuazione. La mancata risposta dell'ufficio entro dieci giorni non equivale ad assenso. Per evitare ritardi, si raccomanda di presentare la richiesta di modifica con congruo anticipo rispetto alle attività previste.",
    questions: [
      {
        id: "it.c1.reading.02.q1",
        prompt:
          "Dopo l'ammissione, una spesa ordinaria può essere coperta quando...",
        options: [
          "è direttamente legata alle attività finanziate e documentata separatamente.",
          "è utile all'associazione e registrata nel suo bilancio generale.",
          "è documentata separatamente, anche se estranea al progetto approvato.",
          "è già compresa nell'importo richiesto, anche senza un legame diretto al progetto.",
        ],
        answerIndex: 0,
        explanation:
          "Coverage requires a direct connection to the funded activities and separate documentation, as well as the general timing condition stated in the question.",
      },
      {
        id: "it.c1.reading.02.q2",
        prompt: "Dopo dieci giorni senza risposta, una modifica sostanziale...",
        options: [
          "è autorizzata per effetto del silenzio dell'ufficio.",
          "è autorizzata se non cambia il totale della spesa.",
          "non può essere attuata senza autorizzazione.",
          "si può attuare allegando la richiesta al rendiconto finale.",
        ],
        answerIndex: 2,
        explanation: "The notice explicitly rejects silence as consent.",
      },
      {
        id: "it.c1.reading.02.q3",
        prompt: "L'importo finale dipende...",
        options: [
          "dalla somma inizialmente richiesta e approvata.",
          "dalle spese che saranno riconosciute.",
          "da tutte le spese successive all'ammissione.",
          "dalle spese documentate, anche se estranee al progetto.",
        ],
        answerIndex: 1,
        explanation:
          "Admission does not guarantee the full request; recognized expenses determine the balance.",
      },
    ],
  },
  {
    id: "it.c1.reading.03",
    level: 5,
    section: "reading",
    kind: "comprehension",
    title: "A review of a neighborhood memoir",
    instruction: "Read the text.",
    capability: "Recognize implicit evaluation and literary perspective.",
    estimatedSeconds: 135,
    passage:
      "Nel libro di Elena Moretti il quartiere non è lo sfondo rassicurante che ci si aspetterebbe da un racconto di ricordi. Le botteghe chiuse non diventano automaticamente simboli di un passato migliore, né i nuovi abitanti figurano come intrusi. L'autrice lascia che siano le contraddizioni dei personaggi a incrinare queste comode opposizioni. Qualche dialogo suona troppo costruito, quasi che tutti avessero pronto un pensiero memorabile. Eppure, quando Moretti smette di spiegare e si limita a descrivere una cena interrotta o una porta rimasta aperta, il libro convince. Il lettore è invitato a riconoscere una perdita senza fare della nostalgia un criterio di giudizio.",
    questions: [
      {
        id: "it.c1.reading.03.q1",
        prompt: "Quale semplificazione evita il libro?",
        options: [
          "L'identificazione dei ricordi con fatti storici verificabili.",
          "L'opposizione tra un passato idealizzato e un cambiamento da condannare.",
          "L'opposizione tra botteghe autentiche e personaggi poco realistici.",
          "L'identificazione dei nuovi abitanti con il punto di vista del narratore.",
        ],
        answerIndex: 1,
        explanation:
          "The review praises the book for avoiding a simple opposition between a good past and unwelcome newcomers.",
      },
      {
        id: "it.c1.reading.03.q2",
        prompt: "Che cosa critica il recensore?",
        options: [
          "La frequenza con cui i dialoghi interrompono le scene quotidiane.",
          "La nostalgia implicita nei dialoghi dedicati alle botteghe.",
          "La tendenza dei personaggi a parlare sempre per frasi memorabili.",
          "La difficoltà dei dialoghi a rendere riconoscibili le contraddizioni.",
        ],
        answerIndex: 2,
        explanation:
          "The complaint is that characters always seem ready with a memorable thought.",
      },
      {
        id: "it.c1.reading.03.q3",
        prompt: "Come va intesa la conclusione sul ruolo della nostalgia?",
        options: [
          "La perdita può essere riconosciuta senza idealizzare ciò che è scomparso.",
          "Il lettore dovrebbe prendere la perdita come prova della superiorità del passato.",
          "Il libro convince quando rende la perdita irrilevante per i personaggi.",
          "La nostalgia può sostituire il giudizio quando le scene restano ambigue.",
        ],
        answerIndex: 0,
        explanation:
          "The review distinguishes acknowledging loss from using nostalgia as the standard by which change is judged.",
      },
    ],
  },
  {
    id: "it.c1.listening.01",
    level: 5,
    section: "listening",
    kind: "comprehension",
    title: "A team meeting",
    instruction: "Listen to the recording.",
    capability:
      "Track agreement, qualification and implicit priorities in discussion.",
    estimatedSeconds: 135,
    passage:
      "Marta: Il nuovo sistema ci fa risparmiare tempo, almeno sulla carta. Io però non cancellerei ancora la procedura precedente. Paolo: Dici che non ti fidi del programma? Marta: Dico che abbiamo provato soltanto i casi più semplici. Se lunedì arriva una richiesta incompleta, chi la gestisce? Paolo: Possiamo mantenere una persona di riferimento per le eccezioni. Marta: Ecco, così mi sembra ragionevole. Non vorrei che il tempo risparmiato da noi diventasse tempo perso dagli utenti. Paolo: Allora proponiamo due settimane di prova e raccogliamo anche le richieste che il sistema non riesce a chiudere.",
    questions: [
      {
        id: "it.c1.listening.01.q1",
        prompt: "Perché Marta è prudente?",
        options: [
          "Il risparmio previsto non giustifica alcuna nuova procedura.",
          "L'esperienza del personale dimostra che la nuova procedura è più lenta.",
          "Il sistema è stato provato soltanto su richieste semplici.",
          "Le richieste incomplete sono aumentate dopo l'introduzione del sistema.",
        ],
        answerIndex: 2,
        explanation:
          "Her concern is the untested handling of incomplete or exceptional requests.",
      },
      {
        id: "it.c1.listening.01.q2",
        prompt: "Che cosa la convince ad accettare la prova?",
        options: [
          "Un referente incaricato di gestire i casi eccezionali.",
          "La proroga della precedente procedura per tutte le richieste.",
          "La promessa di automatizzare subito le richieste incomplete.",
          "Un confronto già disponibile sul tempo risparmiato dagli utenti.",
        ],
        answerIndex: 0,
        explanation:
          "Marta approves after Paolo proposes a contact for exceptions.",
      },
      {
        id: "it.c1.listening.01.q3",
        prompt: "Quale rischio indica Marta?",
        options: [
          "Che le eccezioni cancellino qualsiasi risparmio del personale.",
          "Che un vantaggio per il personale comporti un costo di tempo per gli utenti.",
          "Che la procedura precedente resti l'unico canale durante la prova.",
          "Che il tempo della prova venga misurato soltanto sui casi incompleti.",
        ],
        answerIndex: 1,
        explanation:
          "Her comment about lost user time distinguishes staff efficiency from service quality.",
      },
    ],
  },
  {
    id: "it.c1.listening.02",
    level: 5,
    section: "listening",
    kind: "comprehension",
    title: "An interview about a survey",
    instruction: "Listen to the recording.",
    capability: "Follow a qualified explanation of evidence.",
    estimatedSeconds: 135,
    passage:
      "Intervistatore: Dal sondaggio risulta che quasi tutti apprezzano le nuove piste ciclabili. È un risultato definitivo? Ricercatrice: Direi piuttosto un primo segnale. Abbiamo raccolto risposte online e in due mercati del centro. Chi vive in periferia è poco rappresentato, e questo conta. Intervistatore: Quindi i risultati non valgono? Ricercatrice: Non direi. Ci aiutano a capire le ragioni di chi ha risposto, ma non a parlare a nome dell'intera città. Per esempio, molti apprezzano la sicurezza, pur criticando la manutenzione. Nella prossima fase raggiungeremo anche le persone che non usano internet. Meglio una conclusione meno brillante ma più solida.",
    questions: [
      {
        id: "it.c1.listening.02.q1",
        prompt: "Qual è il principale limite del sondaggio?",
        options: [
          "Le critiche alla manutenzione rendono incoerenti tutte le risposte positive.",
          "Il campione raggiunge poco alcuni gruppi di residenti.",
          "I mercati del centro non consentono di raccogliere opinioni sulle piste.",
          "La raccolta online rende inattendibile ogni risposta sul tema.",
        ],
        answerIndex: 1,
        explanation:
          "Peripheral residents and people who do not use the internet are underrepresented.",
      },
      {
        id: "it.c1.listening.02.q2",
        prompt: "Come considera la ricercatrice le risposte raccolte?",
        options: [
          "Utili soltanto se nella fase successiva saranno confermate da tutti i gruppi.",
          "Rappresentative della città, dato il consenso quasi unanime tra i rispondenti.",
          "Informative sulle ragioni dei rispondenti, senza rappresentare l'intera città.",
          "Indicative del consenso generale, a parte le critiche alla manutenzione.",
        ],
        answerIndex: 2,
        explanation:
          "She retains their explanatory value while refusing to generalize to the whole city.",
      },
      {
        id: "it.c1.listening.02.q3",
        prompt: "Quale rapporto emerge tra sicurezza e manutenzione?",
        options: [
          "Si può apprezzare la sicurezza delle piste e criticarne la manutenzione.",
          "Il giudizio sulla manutenzione cancella l'apprezzamento della sicurezza.",
          "La sicurezza è un tema dei mercati, mentre la manutenzione riguarda solo risposte online.",
          "Chi apprezza la sicurezza non è incluso nella nuova fase di ricerca.",
        ],
        answerIndex: 0,
        explanation:
          "The researcher says that many respondents value safety while criticizing maintenance. These evaluations coexist.",
      },
    ],
  },
  {
    id: "it.c1.listening.03",
    level: 5,
    section: "listening",
    kind: "comprehension",
    title: "Organizing a shared dinner",
    instruction: "Listen to the recording.",
    capability: "Interpret tact, colloquial expressions and a negotiated plan.",
    estimatedSeconds: 135,
    passage:
      "Giulia: Per la cena avevo pensato a un ristorante, così nessuno deve cucinare. Enrico: Comodo, sì. Però quaranta euro a testa non sono proprio una sciocchezza per tutti. Giulia: Possiamo chiedere chi viene prima di prenotare. Enrico: Ho paura che qualcuno dica di avere un impegno soltanto per non parlare di soldi. Non vorrei mettere nessuno alle strette. Giulia: Capisco. Allora proponiamo sia il ristorante sia una cena qui, e lasciamo scegliere senza chiedere spiegazioni. Enrico: Mi sembra meglio. E se facciamo qui, dividiamo anche il lavoro: non deve ricadere tutto su di te.",
    questions: [
      {
        id: "it.c1.listening.03.q1",
        prompt: "Quale problema teme Enrico?",
        options: [
          "Che una cena in casa imponga comunque lo stesso costo del ristorante.",
          "Che chiedere subito chi viene renda impossibile prenotare.",
          "Che alcuni nascondano una difficoltà economica dietro un altro impegno.",
          "Che lasciare la scelta libera obblighi Giulia a pagare per tutti.",
        ],
        answerIndex: 2,
        explanation:
          "He suspects some people may hide affordability concerns behind other excuses.",
      },
      {
        id: "it.c1.listening.03.q2",
        prompt: "Che cosa significa mettere qualcuno alle strette?",
        options: [
          "Spingerlo a scegliere o giustificarsi in una situazione scomoda.",
          "Chiedergli di decidere tra due opzioni ugualmente economiche.",
          "Aiutarlo a spiegare apertamente il proprio bilancio.",
          "Invitarlo a confermare presto per agevolare la prenotazione.",
        ],
        answerIndex: 0,
        explanation:
          "The expression describes pressuring someone into an uncomfortable position.",
      },
      {
        id: "it.c1.listening.03.q3",
        prompt: "Quale esigenza aggiunge Enrico alla fine?",
        options: [
          "Scegliere un unico organizzatore anche se la cena è in casa.",
          "Chiedere a Giulia di cucinare e agli altri di dividere soltanto la spesa.",
          "Lasciare che Giulia prepari la cena dopo aver raccolto le adesioni.",
          "Condividere anche il lavoro se si sceglie la cena in casa.",
        ],
        answerIndex: 3,
        explanation: "He wants a home dinner to share both cost and work.",
      },
    ],
  },
  {
    id: "it.c1.writing.01",
    level: 5,
    section: "writing",
    kind: "production",
    title: "A constructive complaint",
    instruction: "Write a formal email in Italian.",
    capability:
      "Make a precise, tactful request with a suitable formal register.",
    estimatedSeconds: 240,
    prompt:
      "Il corso serale che hai pagato è stato spostato al pomeriggio con due giorni di preavviso. Lavori fino alle 18. Scrivi alla segreteria, spiegando perché non puoi partecipare e proponendo una soluzione senza accusare il personale.",
    minWords: 70,
    maxWords: 110,
    criteria: [
      "Explain the schedule change and its concrete impact.",
      "Make a feasible request without inventing a contractual entitlement.",
      "Use a consistent formal register.",
      "Connect the explanation and request with controlled grammar.",
    ],
    sampleResponse:
      "Gentile Segreteria, ho ricevuto con due giorni di preavviso la comunicazione relativa allo spostamento del corso al pomeriggio. Avendo scelto l'orario serale per conciliarlo con il lavoro, che termina alle 18, non potrò frequentare le lezioni anticipate. Comprendo che possano essere intervenute esigenze organizzative; vi chiederei tuttavia di valutare il trasferimento a un altro gruppo serale oppure un rimborso delle lezioni non fruite. Non conosco le alternative disponibili e resto aperta a una vostra proposta. Sarebbe utile ricevere un riscontro prima della prossima lezione. Cordiali saluti.",
  },
  {
    id: "it.c1.writing.02",
    level: 5,
    section: "writing",
    kind: "production",
    title: "A delivery decision note",
    instruction: "Write a recommendation in Italian.",
    capability:
      "Synthesize contrasting information and justify a qualified recommendation.",
    estimatedSeconds: 240,
    prompt:
      "Scrivi al coordinatore delle consegne. Dato A: nelle quattro settimane di prova, raggruppare gli ordini ha ridotto i viaggi del 30%. Dato B: sei clienti hanno segnalato consegne in ritardo. Dato C: non conosciamo i tempi di attesa degli altri clienti. Proponi come continuare, distinguendo risultati e dubbi.",
    minWords: 70,
    maxWords: 110,
    criteria: [
      "Accurately combine the reduced trips, six reported delays and unknown waiting times.",
      "Avoid treating the reported delays as the total number of delays.",
      "Recommend a proportionate next step.",
      "Organize a concise, coherent message for the coordinator.",
    ],
    sampleResponse:
      "Il raggruppamento degli ordini ha ridotto i viaggi del 30% durante le quattro settimane di prova, ma questo risultato non descrive da solo la qualità delle consegne. Sei clienti hanno segnalato ritardi; non sappiamo se altri abbiano aspettato senza reclamare. Proporrei di continuare la prova registrando, per ogni ordine, l'orario promesso e quello effettivo. Potremmo inoltre prevedere consegne separate per le richieste urgenti, verificandone il costo. Prima di rendere stabile il sistema, confronterei quindi il risparmio dei viaggi con i tempi di attesa, senza considerare il silenzio degli altri clienti una conferma di puntualità.",
  },
  {
    id: "it.c1.writing.03",
    level: 5,
    section: "writing",
    kind: "production",
    title: "Resolving a shared-space disagreement",
    instruction: "Write a message in Italian to the neighbors.",
    capability:
      "Mediate disagreement with clear conditions and appropriate tone.",
    estimatedSeconds: 240,
    prompt:
      "Nel gruppo del condominio alcuni vogliono usare il cortile per una cena mensile; altri temono rumore e passaggi bloccati. Proponi una prova limitata con condizioni concrete, senza presentare una delle due parti come irragionevole.",
    minWords: 70,
    maxWords: 110,
    criteria: [
      "Acknowledge the social benefit and the practical concerns.",
      "Propose a limited trial with concrete conditions.",
      "Use a respectful register suited to neighbors.",
      "Keep conditions and reasoning easy to follow.",
    ],
    sampleResponse:
      "La cena potrebbe essere una buona occasione per conoscerci, ma le preoccupazioni sul rumore e sull'accesso al cortile meritano attenzione. Proporrei una sola serata di prova, con conclusione entro le 22 e un passaggio sempre libero. Chi partecipa potrebbe occuparsi anche della pulizia. Queste condizioni riducono il rischio di disagio, senza garantire che la serata vada bene per tutti. Dopo l'incontro raccoglieremmo le osservazioni anche di chi non ha partecipato. Solo allora decideremmo insieme se ripetere l'iniziativa e quali condizioni modificare.",
  },
  {
    id: "it.c1.speaking.01",
    level: 5,
    section: "speaking",
    kind: "production",
    title: "Responding to a meeting objection",
    instruction: "Respond in Italian to the colleague.",
    capability:
      "Develop a qualified argument and respond diplomatically to a counterargument.",
    estimatedSeconds: 135,
    prompt:
      'Proponi di registrare le riunioni per chi non può partecipare. Una collega risponde: "Così nessuno parlerà liberamente". Rispondi riconoscendo il problema, proponendo una misura concreta e spiegandone il limite.',
    minWords: 65,
    maxWords: 110,
    criteria: [
      "Engage with the concern rather than dismissing it.",
      "Explain a workable measure and its limit.",
      "Use coherent, fluent speech with appropriate tact.",
      "Show grammatical control and flexible vocabulary.",
    ],
    sampleResponse:
      "Capisco l'obiezione: sapere di essere registrati può rendere gli interventi meno spontanei, soprattutto quando si affrontano difficoltà del gruppo. Potremmo registrare soltanto la presentazione iniziale e condividere poi un riepilogo delle decisioni, senza attribuire ogni commento a una persona. Chi è assente avrebbe così le informazioni essenziali. Certo, perderebbe parte della discussione e potrebbe non capire come siamo arrivati a una scelta. Mi sembra però un compromesso ragionevole; gli assenti potrebbero chiedere chiarimenti sul riepilogo, prima della riunione successiva.",
  },
  {
    id: "it.c1.speaking.02",
    level: 5,
    section: "speaking",
    kind: "production",
    title: "Explaining a misleading headline",
    instruction: "Explain the headline in Italian.",
    capability:
      "Clarify an inference and distinguish correlation from a supported claim.",
    estimatedSeconds: 135,
    prompt:
      'Titolo: "Chi legge ogni sera guadagna di più". Lo studio ha confrontato reddito e abitudini di lettura di 200 volontari, senza seguirli nel tempo. Spiega che cosa si può affermare e che cosa resta incerto, con un esempio comprensibile.',
    minWords: 65,
    maxWords: 110,
    criteria: [
      "Distinguish an observed association from a causal conclusion.",
      "Explain the sample or time limitation.",
      "Use a concrete example without asserting it as fact.",
      "Speak clearly with coherent links and precise qualification.",
    ],
    sampleResponse:
      "Il titolo suggerisce che leggere faccia aumentare il reddito, ma il confronto tra duecento volontari mostra soltanto un'associazione. Non sappiamo quale caratteristica venga prima, né se entrambe dipendano da altri fattori. Una maggiore disponibilità economica, per esempio, potrebbe lasciare più tempo per leggere. È un'ipotesi, non una spiegazione dimostrata. Inoltre, chi si offre volontariamente non rappresenta necessariamente tutti i lavoratori. Possiamo riferire il risultato del confronto, precisando questi limiti, ma non consiglierei a qualcuno di leggere ogni sera promettendogli per questo uno stipendio più alto.",
  },
  {
    id: "it.c1.speaking.03",
    level: 5,
    section: "speaking",
    kind: "production",
    title: "Tactful social mediation",
    instruction: "Speak in Italian to both friends.",
    capability: "Adapt informal speech to a sensitive disagreement.",
    estimatedSeconds: 135,
    prompt:
      "Due amici discutono. Uno annulla spesso gli incontri all'ultimo momento; l'altro lo accusa di non tenere all'amicizia. Aiutali a distinguere intenzioni e conseguenze e proponi un accordo concreto senza decidere chi abbia ragione.",
    minWords: 65,
    maxWords: 110,
    criteria: [
      "Recognize both people's concerns.",
      "Distinguish caring about someone from the impact of cancellations.",
      "Propose a specific, balanced agreement.",
      "Use natural informal speech with tact and coherence.",
    ],
    sampleResponse:
      "Mi sembra che stiate parlando di due cose diverse. Da una parte ci sono gli imprevisti, dall'altra il dispiacere di organizzarsi e poi restare senza notizie. Capisco che una cancellazione non significhi necessariamente disinteresse, ma il suo effetto sull'altro non scompare per questo. Potreste avvisarvi appena nasce un dubbio e, se salta l'incontro, proporre un'altra data. Quando invece non potete confermare, ditelo prima che l'altro cambi i propri programmi. Proverei questo accordo per qualche settimana, senza pretendere di stabilire adesso chi tenga di più all'amicizia.",
  },
  {
    id: "it.c2.language.01",
    level: 6,
    section: "language",
    kind: "choice",
    title: "Preserving a reservation",
    instruction:
      "Choose the paraphrase that preserves the speaker's precise reservation.",
    capability:
      "Interpret fine distinctions between concession and endorsement.",
    estimatedSeconds: 30,
    prompt:
      "Non contesto che il provvedimento sia legittimo; contesto che basti la sua legittimità a renderlo opportuno.",
    options: [
      "La legittimità del provvedimento resta da dimostrare prima di discuterne l'opportunità.",
      "L'opportunità del provvedimento discende dalla sua legittimità.",
      "La legittimità del provvedimento non basta a dimostrarne l'opportunità.",
      "L'opportunità del provvedimento è esclusa indipendentemente dalla legittimità.",
    ],
    answerIndex: 2,
    explanation:
      "The speaker accepts legitimacy but rejects it as a sufficient argument for appropriateness.",
  },
  {
    id: "it.c2.language.02",
    level: 6,
    section: "language",
    kind: "gap",
    title: "A tightly limited concession",
    instruction:
      "Choose the phrase that concedes a possibility without establishing it as fact.",
    capability: "Express concessive distance and manage argumentative scope.",
    estimatedSeconds: 30,
    prompt:
      "___ i dati siano completi, resterebbe comunque da chiarire come siano stati selezionati i partecipanti.",
    options: [
      "Ammesso e non concesso che",
      "Dal momento che",
      "Per il fatto che",
      "Tanto è vero che",
    ],
    answerIndex: 0,
    explanation:
      "Ammesso e non concesso che provisionally grants the premise while withholding endorsement.",
  },
  {
    id: "it.c2.language.03",
    level: 6,
    section: "language",
    kind: "choice",
    title: "A marked focus",
    instruction:
      "Choose the sentence that retains the original contrast in focus.",
    capability: "Interpret a cleft sentence and contrastive emphasis.",
    estimatedSeconds: 30,
    prompt: "È sul metodo, non sulle intenzioni, che chiediamo un chiarimento.",
    options: [
      "Chiediamo un chiarimento sul metodo prima di discutere le intenzioni.",
      "Chiediamo di chiarire il metodo, escludendo le intenzioni dalla richiesta.",
      "Chiediamo di chiarire il rapporto tra metodo e intenzioni.",
      "Chiediamo di chiarire le intenzioni che hanno portato a scegliere il metodo.",
    ],
    answerIndex: 1,
    explanation:
      "The cleft sentence highlights the method as the target of clarification and explicitly excludes intentions.",
  },
  {
    id: "it.c2.language.04",
    level: 6,
    section: "language",
    kind: "choice",
    title: "Formalizing an idiom",
    instruction:
      "Choose the formal reformulation that preserves the meaning without adding blame.",
    capability: "Move between colloquial and formal registers with precision.",
    estimatedSeconds: 30,
    prompt:
      'Nel messaggio informale: "Sul rinnovo del contratto ci hanno tenuti sulle spine fino all\'ultimo".',
    options: [
      "L'esito del rinnovo è stato comunicato con certezza, ma troppo tardi per accettarlo.",
      "Il rinnovo è rimasto possibile soltanto fino all'ultimo momento.",
      "Il rinnovo è stato confermato e poi rimesso in discussione alla scadenza.",
      "L'incertezza sull'esito del rinnovo si è protratta fino all'ultimo momento.",
    ],
    answerIndex: 3,
    explanation:
      "Tenere sulle spine describes prolonged anxious uncertainty. The reformulation preserves that uncertainty and timing without inventing a refusal, confirmation or deliberate misconduct.",
  },
  {
    id: "it.c2.language.05",
    level: 6,
    section: "language",
    kind: "gap",
    title: "Limiting an exception",
    instruction: "Choose the connector that allows the specified exception.",
    capability: "Handle restrictions and exception scope in formal Italian.",
    estimatedSeconds: 30,
    prompt:
      "Le domande tardive non saranno esaminate, ___ il ritardo sia dovuto a un disservizio documentato della piattaforma.",
    options: ["per quanto", "a meno che", "dal momento che", "a tal punto che"],
    answerIndex: 1,
    explanation:
      "A meno che introduces the exception to the exclusion of late applications.",
  },
  {
    id: "it.c2.language.06",
    level: 6,
    section: "language",
    kind: "choice",
    title: "A restrained criticism",
    instruction: "Choose the interpretation supported by this understatement.",
    capability: "Recognize litotes and pragmatic evaluation.",
    estimatedSeconds: 30,
    prompt:
      'Dopo una riunione piena di interruzioni, la presidente osserva: "Non direi che ci siamo distinti per capacità di ascolto".',
    options: [
      "Loda la capacità di ascolto malgrado le interruzioni.",
      "Sospende ogni giudizio sul comportamento dei partecipanti.",
      "Esprime una critica attenuata alla capacità di ascolto del gruppo.",
      "Attribuisce solo alla presidente la responsabilità delle interruzioni.",
    ],
    answerIndex: 2,
    explanation:
      "The negative, qualified phrasing conveys criticism of poor listening without a direct accusation.",
  },
  {
    id: "it.c2.language.07",
    level: 6,
    section: "language",
    kind: "gap",
    title: "A compact formal cause",
    instruction:
      "Choose the form that expresses a completed circumstance in a formal register.",
    capability: "Control an absolute participial construction.",
    estimatedSeconds: 30,
    prompt:
      "___ meno le condizioni su cui si fondava l'accordo, le parti hanno riaperto il negoziato.",
    options: ["Venute", "Venendo", "Vengono", "Venuta"],
    answerIndex: 0,
    explanation:
      "Venute meno agrees with le condizioni and gives the prior circumstance for reopening negotiations.",
  },
  {
    id: "it.c2.language.08",
    level: 6,
    section: "language",
    kind: "choice",
    title: "Connotation in a report",
    instruction:
      "Choose the formulation that reports the position without implying stubbornness.",
    capability: "Distinguish evaluative connotation from neutral reporting.",
    estimatedSeconds: 30,
    prompt:
      "Devi riferire in un verbale che la delegata non ha cambiato posizione dopo il confronto.",
    options: [
      "La delegata si è ostinata nella propria posizione.",
      "La delegata è rimasta ferma sulla propria posizione.",
      "La delegata ha fatto muro senza ragione.",
      "La delegata ha insistito caparbiamente per avere ragione.",
    ],
    answerIndex: 1,
    explanation:
      "Rimanere ferma reports the unchanged position; the other formulations attach explicit negative judgments.",
  },
  {
    id: "it.c2.language.09",
    level: 6,
    section: "language",
    kind: "choice",
    title: "A restricted inference",
    instruction:
      "Choose the conclusion that does not exceed the original claim.",
    capability: "Preserve quantifier scope and evidential limits.",
    estimatedSeconds: 30,
    prompt:
      "Nessuna delle proposte esaminate garantisce, da sola, una riduzione dei tempi.",
    options: [
      "Le proposte esaminate, prese singolarmente, non possono ridurre i tempi.",
      "Tutte le combinazioni delle proposte esaminate garantiscono una riduzione.",
      "Le proposte non esaminate sono le uniche capaci di ridurre i tempi.",
      "Nessuna proposta esaminata assicura il risultato se applicata da sola.",
    ],
    answerIndex: 3,
    explanation:
      "The claim concerns reviewed proposals acting alone and makes no universal prediction about every possible measure.",
  },
  {
    id: "it.c2.language.10",
    level: 6,
    section: "language",
    kind: "gap",
    title: "Removing an objection",
    instruction:
      "Choose the expression that means resolving the matter decisively.",
    capability: "Use an idiomatic expression with precise pragmatic purpose.",
    estimatedSeconds: 30,
    prompt:
      "Per ___, abbiamo affidato la questione a un arbitro, la cui decisione sarà definitiva.",
    options: [
      "mettere le mani avanti",
      "tagliare la testa al toro",
      "prendere tempo",
      "lasciare la porta aperta",
    ],
    answerIndex: 1,
    explanation:
      "Tagliare la testa al toro means resolving a disputed matter decisively, here through a binding arbitration decision.",
  },
  {
    id: "it.c2.reading.01",
    level: 6,
    section: "reading",
    kind: "comprehension",
    title: "An argument about consultation",
    instruction: "Read the text.",
    capability:
      "Interpret argumentative scope and an implicit standard of legitimacy.",
    estimatedSeconds: 135,
    passage:
      "Il Comune rivendica il numero di cittadini consultati prima di ridisegnare la piazza. Il dato non è irrilevante, ma rischia di rispondere a una domanda diversa da quella che gli oppositori pongono. Costoro non negano che siano stati raccolti molti pareri; chiedono che si possa ricostruire quali pareri abbiano inciso sulle scelte e per quali ragioni. Pubblicare una montagna di osservazioni senza spiegare come siano state trattate rende il processo visibile, non necessariamente comprensibile. Sarebbe tuttavia ingeneroso dedurne che la consultazione sia stata una messinscena. La prova decisiva non è quante voci compaiano nell'archivio, bensì se una voce contraria possa ritrovare, nella motivazione finale, una risposta riconoscibile.",
    questions: [
      {
        id: "it.c2.reading.01.q1",
        prompt: "Quale distinzione sostiene l'argomento?",
        options: [
          "Tra il numero dei partecipanti e la validità giuridica delle loro opinioni.",
          "Tra la pubblicazione dei pareri e la spiegazione del loro ruolo nella decisione.",
          "Tra il consenso della maggioranza e il diritto della minoranza di bloccare il progetto.",
          "Tra l'imparzialità dell'archivio e la selezione di sole opinioni favorevoli.",
        ],
        answerIndex: 1,
        explanation:
          "Visibility of collected comments is distinct from explaining their influence on decisions.",
      },
      {
        id: "it.c2.reading.01.q2",
        prompt: "Quale conclusione l'autore rifiuta esplicitamente?",
        options: [
          "Che il numero dei consultati sia insufficiente a rispondere alle critiche.",
          "Che occorra spiegare il trattamento dei pareri.",
          "Che l'opacità delle motivazioni dimostri una consultazione fittizia.",
          "Che una voce contraria meriti una risposta.",
        ],
        answerIndex: 2,
        explanation:
          "Calling the process a sham would go beyond the stated evidence, and the author labels that inference unfair.",
      },
      {
        id: "it.c2.reading.01.q3",
        prompt: "Il criterio finale richiede che le obiezioni...",
        options: [
          "determinino una modifica riconoscibile del progetto.",
          "siano pubblicate integralmente, lasciando implicita la risposta.",
          "ricevano lo stesso peso dei pareri favorevoli nel conteggio.",
          "trovino una risposta riconoscibile nelle ragioni della decisione.",
        ],
        answerIndex: 3,
        explanation:
          "A recognizable response does not mean the municipality must accept every objection.",
      },
    ],
  },
  {
    id: "it.c2.reading.02",
    level: 6,
    section: "reading",
    kind: "comprehension",
    title: "A portrait of an archive keeper",
    instruction: "Read the text.",
    capability:
      "Interpret figurative language, ironic distance and implicit characterization.",
    estimatedSeconds: 135,
    passage:
      'Il custode chiamava provvisorio il cartello che, da undici anni, annunciava il trasferimento dell\'archivio. Non mentiva: continuava a ricevere lettere in cui il trasferimento era dato per imminente. Ogni primavera cambiava il nastro che fissava il cartello al vetro, con una cura che avrebbe potuto sembrare fede e che invece, diceva, era manutenzione. Quando arrivarono finalmente gli scatoloni, li guardò senza entusiasmo. Aveva difeso per anni l\'idea di spostare tutto; ora chiedeva che si lasciasse almeno un tavolo. "Non per me", precisò troppo in fretta. "Per chi viene ancora a cercare qualcosa". Nessuno gli ricordò che, nel nuovo edificio, erano previsti dodici tavoli.',
    questions: [
      {
        id: "it.c2.reading.02.q1",
        prompt: "Su che cosa si fonda l'ironia iniziale?",
        options: [
          "Sulla durata effettiva di ciò che continua a essere definito temporaneo.",
          "Sull'assenza di manutenzione di un avviso ancora attuale.",
          "Sull'opposizione del custode a comunicazioni ufficiali che nega di ricevere.",
          "Sul contrasto tra il trasferimento già avvenuto e il cartello che lo annuncia.",
        ],
        answerIndex: 0,
        explanation:
          "The temporary sign lasts eleven years while official letters continue to announce an imminent move.",
      },
      {
        id: "it.c2.reading.02.q2",
        prompt: "Che cosa suggerisce la precisazione troppo rapida?",
        options: [
          "Che il custode abbia già scelto il suo tavolo nel nuovo edificio.",
          "Che la richiesta possa esprimere anche un attaccamento personale al vecchio luogo.",
          "Che il custode dubiti dell'esistenza di tavoli nel nuovo archivio.",
          "Che il custode voglia ammettere soltanto gli utenti che già conosce.",
        ],
        answerIndex: 1,
        explanation:
          "His haste distances himself from a personal motive and thereby makes that motive plausible, without proving it.",
      },
      {
        id: "it.c2.reading.02.q3",
        prompt: "Qual è l'effetto dell'ultima frase?",
        options: [
          "Corregge un errore logistico e rende certo il motivo della richiesta.",
          "Conferma che il custode non ha ancora letto il progetto del nuovo edificio.",
          "Indebolisce la ragione pratica dichiarata senza esplicitare quella personale.",
          "Dimostra che gli utenti avranno maggiore familiarità con il nuovo luogo.",
        ],
        answerIndex: 2,
        explanation:
          "The available tables weaken the stated practical explanation. The narration leaves the keeper's attachment implicit rather than proving a single motive.",
      },
    ],
  },
  {
    id: "it.c2.reading.03",
    level: 6,
    section: "reading",
    kind: "comprehension",
    title: "Two accounts of a pilot project",
    instruction: "Read the text.",
    capability:
      "Reconcile apparently conflicting evidence without erasing differences in scope.",
    estimatedSeconds: 135,
    passage:
      "Relazione dell'ufficio: «Nel trimestre di prova le pratiche completate sono aumentate del 18%, a parità di personale. Il risultato sostiene il mantenimento della procedura semplificata. Il conteggio comprende le pratiche aperte nel sistema».\n\nNota dell'associazione utenti: «Le richieste respinte prima dell'apertura di una pratica non compaiono nel conteggio. Nel nostro sportello abbiamo incontrato dodici persone che non sono riuscite a presentare la domanda; non sappiamo quante altre abbiano rinunciato. Chiediamo che se ne tenga conto nella valutazione».",
    questions: [
      {
        id: "it.c2.reading.03.q1",
        prompt: "Quale rapporto tra le fonti è sostenibile?",
        options: [
          "L'aumento delle pratiche concluse può coesistere con ostacoli all'accesso.",
          "Le due fonti misurano gli stessi utenti, ma in periodi diversi.",
          "Le dodici persone annullano l'aumento del 18% registrato dall'ufficio.",
          "Il dato dell'ufficio dimostra che il problema segnalato è già risolto.",
        ],
        answerIndex: 0,
        explanation:
          "The office counts opened cases that were completed, while the association describes barriers before a case is opened. One finding does not disprove the other.",
      },
      {
        id: "it.c2.reading.03.q2",
        prompt: "Quale inferenza sarebbe ingiustificata?",
        options: [
          "L'ufficio sostiene la prosecuzione sulla base delle pratiche concluse.",
          "Lo sportello ha incontrato persone che non riuscivano a presentare la domanda.",
          "Le persone escluse dal servizio sono esattamente dodici in totale.",
          "Le due fonti coprono fasi diverse del processo di domanda.",
        ],
        answerIndex: 2,
        explanation:
          "Twelve is the number encountered at one help desk, not the total number excluded.",
      },
      {
        id: "it.c2.reading.03.q3",
        prompt: "Quale verifica risponderebbe alla questione rimasta aperta?",
        options: [
          "Confrontare soltanto il numero delle pratiche concluse prima e dopo.",
          "Seguire anche tentativi non riusciti e rinunce prima dell'apertura di una pratica.",
          "Usare il numero dei dipendenti come indicatore dell'accessibilità.",
          "Calcolare la percentuale di dodici persone sulle sole pratiche completate.",
        ],
        answerIndex: 1,
        explanation:
          "A broader service evaluation must include whether users can enter the process.",
      },
    ],
  },
  {
    id: "it.c2.listening.01",
    level: 6,
    section: "listening",
    kind: "comprehension",
    title: "An interview with a careful concession",
    instruction: "Listen to the recording.",
    capability:
      "Follow implicit stance, reformulation and fine distinctions in spoken argument.",
    estimatedSeconds: 135,
    passage:
      "Intervistatore: Dunque la sperimentazione dimostra che il lavoro a distanza aumenta la produttività. Ospite: Dimostra è una parola impegnativa. Nei gruppi osservati la produttività non è diminuita, che non è proprio la stessa cosa. Intervistatore: Però siete favorevoli a estendere il modello. Ospite: Sì, con verifiche. Non perché ogni problema sia risolto, ma perché alcuni vantaggi sono concreti e vale la pena capire a quali condizioni si mantengano. Intervistatore: Una promozione con riserva, insomma. Ospite: Se vuole chiamarla così. Purché la riserva non finisca in una nota che nessuno legge: riguarda i carichi trasferiti a chi resta in sede, non un dettaglio burocratico.",
    questions: [
      {
        id: "it.c2.listening.01.q1",
        prompt: "Quale correzione fa l'ospite?",
        options: [
          "Il risultato riguarda tutti i dipendenti, non soltanto quelli osservati.",
          "Un risultato stabile non dimostra un incremento della produttività.",
          "L'aumento riguarda soltanto i gruppi rimasti in sede.",
          "La sperimentazione dimostra un vantaggio solo dopo la sua estensione.",
        ],
        answerIndex: 1,
        explanation:
          "The guest corrects the interviewer's shift from non-decrease to an increase.",
      },
      {
        id: "it.c2.listening.01.q2",
        prompt: 'Come va interpretato "Se vuole chiamarla così"?',
        options: [
          "Consente la formula, a condizione che la riserva resti sostanziale.",
          "Accetta la formula come una descrizione completa e priva di ulteriori condizioni.",
          "Rifiuta la formula perché considera la sperimentazione già fallita.",
          "Accetta la formula solo come giudizio sul numero dei gruppi osservati.",
        ],
        answerIndex: 0,
        explanation:
          "The guest permits the shorthand but immediately insists that the reservation retain its substantive meaning.",
      },
      {
        id: "it.c2.listening.01.q3",
        prompt: "Che cosa non deve essere marginalizzato?",
        options: [
          "L'eventuale aumento delle ore dei lavoratori a distanza.",
          "La possibile riduzione dei controlli sulla produttività.",
          "La necessità di documentare il consenso di tutti i dipendenti.",
          "La distribuzione dei carichi a danno di chi resta in sede.",
        ],
        answerIndex: 3,
        explanation:
          "The concern is a real redistribution of work, not a minor formal qualification.",
      },
    ],
  },
  {
    id: "it.c2.listening.02",
    level: 6,
    section: "listening",
    kind: "comprehension",
    title: "A public meeting compromise",
    instruction: "Listen to the recording.",
    capability:
      "Track multiple positions and conditional agreement in negotiation.",
    estimatedSeconds: 135,
    passage:
      "Moderatrice: Possiamo dire che tutti appoggiate l'isola pedonale? Commerciante: Appoggio una prova, non una chiusura definitiva. Se le consegne diventano impossibili, per noi non regge. Residente: E io non vorrei che prova significasse parcheggiare sui marciapiedi come prima. Tecnica: Possiamo riservare una fascia mattutina alle consegne, mantenendo liberi i percorsi pedonali. Commerciante: A queste condizioni ne discutiamo. Residente: D'accordo, ma misuriamo anche il rumore, non soltanto gli incassi. Moderatrice: Quindi abbiamo un accordo sul modo di verificare la proposta, più che sulla proposta stessa. Tecnica: Esatto. E dovremo stabilire prima quali risultati renderebbero la prova accettabile, altrimenti ognuno vi leggerà la conferma della propria idea.",
    questions: [
      {
        id: "it.c2.listening.02.q1",
        prompt: "Su che cosa c'è accordo?",
        options: [
          "Su una chiusura definitiva subordinata al mantenimento delle consegne.",
          "Su una prova che valuti soltanto incassi e puntualità delle consegne.",
          "Sul modo di verificare la proposta, a condizioni ancora da precisare.",
          "Su una sperimentazione i cui risultati favorevoli siano già garantiti.",
        ],
        answerIndex: 2,
        explanation:
          "Participants agree to discuss a trial with conditions, not to a permanent pedestrian zone.",
      },
      {
        id: "it.c2.listening.02.q2",
        prompt: "Quale esigenza resta distinta da quella commerciale?",
        options: [
          "L'accessibilità dei percorsi e l'impatto del rumore sui residenti.",
          "La rapidità delle consegne e il livello degli incassi dei negozi.",
          "La possibilità per i residenti di parcheggiare sui marciapiedi.",
          "La soppressione delle consegne per tutta la durata della prova.",
        ],
        answerIndex: 0,
        explanation:
          "The resident adds pedestrian access and noise to the business concerns.",
      },
      {
        id: "it.c2.listening.02.q3",
        prompt: "Perché la tecnica vuole criteri stabiliti prima?",
        options: [
          "Per trasformare l'accordo sulla prova in un consenso alla chiusura definitiva.",
          "Per impedire che ciascuno usi i risultati soltanto per confermare la propria opinione.",
          "Per evitare che gli effetti imprevisti siano registrati durante la prova.",
          "Per permettere a ogni gruppo di scegliere a posteriori il criterio più favorevole.",
        ],
        answerIndex: 1,
        explanation:
          "Predefined criteria prevent each side from reading the same evidence as confirmation of its prior view.",
      },
    ],
  },
  {
    id: "it.c2.listening.03",
    level: 6,
    section: "listening",
    kind: "comprehension",
    title: "A museum curator's reflection",
    instruction: "Listen to the recording.",
    capability:
      "Interpret metaphor, stance and implicit contrasts in a sustained spoken explanation.",
    estimatedSeconds: 135,
    passage:
      "Quando diciamo che un oggetto torna a casa, usiamo una formula che commuove e semplifica. La casa, però, non è sempre una sola, e non basta spostare una cassa per sciogliere una storia. Questo non è un argomento per lasciare tutto dov'è. È semmai un invito a spiegare chi decide, quali richieste ascolta e quali legami riconosce. Il museo ha smesso da tempo di poter parlare come se possedesse anche l'ultima parola. Restituire un oggetto può essere necessario; restituire alle persone la possibilità di raccontarlo richiede un lavoro diverso. Se inauguriamo una nuova sala e lasciamo identiche le voci sulle didascalie, rischiamo di cambiare indirizzo senza cambiare conversazione.",
    questions: [
      {
        id: "it.c2.listening.03.q1",
        prompt: 'Che cosa critica la curatrice nella formula "torna a casa"?',
        options: [
          "Riduce a una destinazione unica legami storici che possono essere molteplici.",
          "Confonde il trasferimento dell'oggetto con la costruzione di una nuova sala.",
          "Esclude ogni valore affettivo dal luogo in cui si conserva l'oggetto.",
          "Tratta come superflue le richieste di restituzione già riconosciute.",
        ],
        answerIndex: 0,
        explanation:
          "The formula evokes emotion but can conceal multiple relationships and histories.",
      },
      {
        id: "it.c2.listening.03.q2",
        prompt: "Quale posizione esclude esplicitamente?",
        options: [
          "Che le persone possano raccontare un oggetto.",
          "Che le procedure decisionali vadano spiegate.",
          "Che la complessità giustifichi automaticamente lasciare tutto al museo.",
          "Che alcune restituzioni siano necessarie.",
        ],
        answerIndex: 2,
        explanation:
          "She says her caution is not an argument for maintaining the status quo.",
      },
      {
        id: "it.c2.listening.03.q3",
        prompt:
          'Che cosa significa "cambiare indirizzo senza cambiare conversazione"?',
        options: [
          "Rifare l'allestimento lasciando aperta la decisione sulla proprietà degli oggetti.",
          "Spostare gli oggetti mantenendo invariata l'autorità di interpretarli.",
          "Tradurre le didascalie per conservare integralmente la voce del museo.",
          "Restituire gli oggetti rinunciando a qualsiasi ricostruzione della loro storia.",
        ],
        answerIndex: 1,
        explanation:
          "The metaphor contrasts physical relocation with a change in interpretive authority and voices.",
      },
    ],
  },
  {
    id: "it.c2.writing.01",
    level: 6,
    section: "writing",
    kind: "production",
    title: "A precise public clarification",
    instruction: "Write a clarification in Italian for residents.",
    capability:
      "Reformulate a public claim with exact scope and audience-sensitive tone.",
    estimatedSeconds: 240,
    prompt:
      'Un giornale titola: "Il Comune boccia tutti gli eventi nel parco". La decisione sospende per un mese soltanto gli eventi con amplificazione dopo le 21, in attesa di una verifica sul rumore. Scrivi una precisazione per i residenti, riconoscendo il disagio degli organizzatori ed evitando toni polemici.',
    minWords: 90,
    maxWords: 140,
    criteria: [
      "Preserve the time, amplification and evening restrictions.",
      "Clearly correct the universal claim without accusing the newspaper.",
      "Acknowledge the effect on organizers.",
      "Use precise, cohesive language appropriate for residents.",
    ],
    sampleResponse:
      "La decisione non sospende tutti gli eventi nel parco: riguarda, per un mese, soltanto quelli con amplificazione dopo le 21, in attesa di una verifica sul rumore. Non introduce quindi un divieto generale né stabilisce già una restrizione definitiva. Comprendiamo il disagio degli organizzatori che avevano previsto iniziative interessate dalla sospensione. Potrebbero valutare un orario diverso o una formula senza amplificazione, verificandone prima la compatibilità con le condizioni applicabili. La verifica dovrà chiarire quali misure siano necessarie in seguito; il suo esito non può essere anticipato. Invitiamo pertanto a distinguere questa limitazione temporanea da una decisione su tutte le attività del parco.",
  },
  {
    id: "it.c2.writing.02",
    level: 6,
    section: "writing",
    kind: "production",
    title: "Reconciling festival reports",
    instruction: "Write a synthesis in Italian for the director.",
    capability:
      "Synthesize competing evidence with nuanced attribution and a defensible conclusion.",
    estimatedSeconds: 240,
    prompt:
      "Fonte A, organizzatori: «Il 70% degli spettacoli del festival era gratuito». Fonte B, associazione famiglie: «Due terzi delle attività per bambini erano a pagamento». Fonte C, programma: «Nel conteggio degli spettacoli non rientrano i laboratori, tra cui le attività per bambini». Scrivi alla direttrice: spiega come possano coesistere i dati, che cosa non permettono di concludere sull'accessibilità del festival e quale verifica proporresti.",
    minWords: 90,
    maxWords: 140,
    criteria: [
      "Reconcile the different categories counted by the organizers and families.",
      "Preserve the reported proportions without turning them into a festival-wide cost estimate.",
      "Attribute the evidence and distinguish free admission from overall accessibility.",
      "Recommend a check that includes the activities outside the spectacle count.",
    ],
    sampleResponse:
      "I due resoconti non si contraddicono necessariamente: gli organizzatori contano gli spettacoli, mentre l'associazione considera attività per bambini che il programma classifica come laboratori. Il 70% di spettacoli gratuiti non dice quindi quale quota dell'offerta destinata alle famiglie fosse accessibile senza pagare. Allo stesso modo, il dato dei due terzi non descrive tutti gli eventi del festival. Proporrei di confrontare il programma completo, distinguendo categorie, destinatari e costi. Sarebbe utile conoscere anche i posti disponibili e le eventuali rinunce: la gratuità di molte proposte non assicura che le famiglie trovino attività adatte. Questa verifica permetterebbe di valutare l'accessibilità senza negare il valore dell'offerta gratuita.",
  },
  {
    id: "it.c2.writing.03",
    level: 6,
    section: "writing",
    kind: "production",
    title: "Changing register without changing meaning",
    instruction: "Write a professional message in Italian to the partner.",
    capability:
      "Adapt tone and connotation while preserving a sensitive message's substance.",
    estimatedSeconds: 240,
    prompt:
      'Nota privata: "Ci hanno dato il via libera, ma adesso fanno finta che tutte le responsabilità siano nostre. Non voglio litigare: prima di partire devono dire chi decide le modifiche e chi paga gli imprevisti". Scrivi al partner un messaggio professionale che conservi le richieste concrete senza attribuire intenzioni non verificabili.',
    minWords: 90,
    maxWords: 140,
    criteria: [
      "Retain the need to clarify modification authority and unexpected costs.",
      "Replace accusations with verifiable points.",
      "Make the relationship between clarification and starting work explicit.",
      "Use controlled formal language without vague bureaucracy.",
    ],
    sampleResponse:
      "Vi ringraziamo per l'approvazione del progetto. Prima di avviare le attività, riteniamo necessario definire per iscritto la ripartizione delle responsabilità, che al momento non ci risulta sufficientemente chiara. In particolare, chiediamo di concordare chi autorizzerà eventuali modifiche e come saranno gestiti i costi imprevisti. Non intendiamo attribuire responsabilità in assenza di accordi verificabili: vorremmo evitare che le parti procedano sulla base di aspettative diverse. Proponiamo un breve confronto operativo, seguito da una conferma condivisa di questi punti. Potremo così avviare il lavoro una volta chiarite le condizioni e affrontare tempestivamente le difficoltà, senza trasformare ogni imprevisto in una nuova discussione.",
  },
  {
    id: "it.c2.speaking.01",
    level: 6,
    section: "speaking",
    kind: "production",
    title: "Reconciling conflicting reports",
    instruction: "Summarize the reports in Italian for a public meeting.",
    capability:
      "Reconstruct arguments from different sources with precise evidential limits.",
    estimatedSeconds: 150,
    prompt:
      "Un servizio informa che il 95% degli utenti che hanno compilato il questionario è soddisfatto. Un comitato riferisce molte lamentele tra chi ha smesso di usare il servizio. Spiega a un incontro pubblico come possano coesistere questi dati e quale informazione serva prima di trarre una conclusione.",
    minWords: 80,
    maxWords: 130,
    criteria: [
      "Identify the difference between respondents and former users.",
      "Avoid converting either report into a population-wide estimate.",
      "Explain a useful next source of evidence.",
      "Speak fluently with precise qualification and accessible wording.",
    ],
    sampleResponse:
      "I due resoconti possono coesistere, perché non riguardano necessariamente lo stesso gruppo. Il 95% descrive chi ha risposto al questionario, non tutti coloro che hanno usato il servizio. Le lamentele raccolte dal comitato riguardano invece persone che lo hanno abbandonato e non ne indicano la frequenza complessiva. Non possiamo né estendere la soddisfazione a tutti né considerare le lamentele una smentita automatica del sondaggio. Chiederei quanti abbiano risposto, come siano stati raggiunti e se gli ex utenti fossero inclusi. Raccoglierei poi le ragioni delle rinunce. Senza queste informazioni, il risultato positivo resta valido per i rispondenti, mentre il giudizio sul servizio nel suo insieme rimane aperto.",
  },
  {
    id: "it.c2.speaking.02",
    level: 6,
    section: "speaking",
    kind: "production",
    title: "A diplomatic correction",
    instruction: "Correct the summary in Italian during the meeting.",
    capability:
      "Correct an interlocutor tactfully while maintaining fine distinctions and conditions.",
    estimatedSeconds: 150,
    prompt:
      'In una riunione hai accettato una prova di due settimane, a condizione che resti disponibile il servizio telefonico. Un dirigente conclude: "Bene, siamo tutti d\'accordo a eliminare il telefono". Intervieni per correggere il riepilogo e proporre una formulazione condivisa della decisione.',
    minWords: 80,
    maxWords: 130,
    criteria: [
      "Distinguish conditional trial consent from agreement to eliminate the phone.",
      "Retain the two-week duration and telephone condition.",
      "Offer a clear wording for the decision.",
      "Use fluent, tactful speech with precise reference.",
    ],
    sampleResponse:
      "Mi permetto di precisare un punto, perché forse il mio intervento non è stato abbastanza chiaro. Ho accettato la prova di due settimane a condizione che durante quel periodo resti disponibile il servizio telefonico. Non ho espresso un accordo sulla sua eliminazione. Proporrei dunque di riportare nel verbale che sperimentiamo il nuovo sistema mantenendo il telefono e che, al termine, esaminiamo l'uso di entrambi i canali. Potremo discutere allora eventuali cambiamenti, senza anticiparne oggi l'esito. Questa formulazione mi sembra rispecchiare la proposta che ho sostenuto; chiedo agli altri se corrisponda anche al loro accordo, così da non lasciare equivoci.",
  },
  {
    id: "it.c2.speaking.03",
    level: 6,
    section: "speaking",
    kind: "production",
    title: "Explaining an ironic remark",
    instruction: "Explain and reformulate the remark in Italian.",
    capability:
      "Interpret irony and reformulate evaluative meaning across registers.",
    estimatedSeconds: 150,
    prompt:
      "Dopo l'annuncio dell'ennesimo rinvio, una collega dice: \"Almeno sulla puntualità dei rinvii possiamo contare\". Spiega il significato implicito, distinguilo da un elogio e riformula la critica in modo adatto a un messaggio alla responsabile.",
    minWords: 80,
    maxWords: 130,
    criteria: [
      "Explain the contrast between reliable postponements and unreliable delivery.",
      "Do not invent deliberate deception or other unsupported motives.",
      "Offer a neutral professional reformulation.",
      "Use natural speech with precise vocabulary and controlled tone.",
    ],
    sampleResponse:
      "La collega usa la puntualità in modo ironico: ciò che arriva con regolarità non è il risultato atteso, ma l'ennesimo rinvio. La battuta critica quindi l'affidabilità del calendario, pur assumendo la forma di un elogio. Non dimostra che qualcuno voglia ingannarci o che ogni scadenza sia impossibile da rispettare. Alla responsabile potremmo dire che i rinvii ripetuti rendono difficile organizzare il lavoro e chiedere un aggiornamento sui motivi del ritardo. Proporrei inoltre di concordare una nuova data sulla base delle condizioni effettive, indicando quali dipendenze restino aperte. Così la critica conserverebbe il suo punto concreto senza attribuire intenzioni che non conosciamo.",
  },
];
