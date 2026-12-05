import type { ItalianExamTask } from "../../../../shared/assessment/model";

// Original prototype material. Sources inform capabilities, never exam text.
export const A1_A2_BANK: ItalianExamTask[] = [
  {
    id: "it.a1.language.01",
    level: 1,
    section: "language",
    kind: "gap",
    title: "Introducing yourself",
    instruction: "Choose the word that completes the sentence.",
    capability: "Use essere to give personal information.",
    estimatedSeconds: 30,
    prompt: "Ciao, mi chiamo Eva e ___ italiana.",
    options: ["ho", "sono", "sei", "è"],
    answerIndex: 1,
    explanation:
      "Sono is the first-person singular form of essere: io sono italiana.",
  },
  {
    id: "it.a1.language.02",
    level: 1,
    section: "language",
    kind: "gap",
    title: "Saying your age",
    instruction: "Choose the word that completes the sentence.",
    capability: "Use avere to state age.",
    estimatedSeconds: 30,
    prompt: "Mio fratello ___ diciotto anni.",
    options: ["è", "sono", "hanno", "ha"],
    answerIndex: 3,
    explanation:
      "Italian expresses age with avere. Mio fratello is singular, so the form is ha.",
  },
  {
    id: "it.a1.language.03",
    level: 1,
    section: "language",
    kind: "gap",
    title: "At the station",
    instruction: "Choose the article that completes the sentence.",
    capability: "Choose an indefinite article for a common masculine noun.",
    estimatedSeconds: 30,
    prompt: "Vorrei ___ biglietto per Pisa, per favore.",
    options: ["un", "una", "un'", "uno"],
    answerIndex: 0,
    explanation:
      "Biglietto is masculine and starts with b, so its indefinite article is un.",
  },
  {
    id: "it.a1.language.04",
    level: 1,
    section: "language",
    kind: "gap",
    title: "Everyday routines",
    instruction: "Choose the verb that completes the sentence.",
    capability: "Use a regular present-tense verb with noi.",
    estimatedSeconds: 30,
    prompt: "Noi ___ italiano il martedì e il giovedì.",
    options: ["studio", "studiate", "studiamo", "studiano"],
    answerIndex: 2,
    explanation: "The present-tense form of studiare with noi is studiamo.",
  },
  {
    id: "it.a1.language.05",
    level: 1,
    section: "language",
    kind: "gap",
    title: "Where you live",
    instruction: "Choose the preposition that completes the sentence.",
    capability: "Use a with the name of a city.",
    estimatedSeconds: 30,
    prompt: "Abito ___ Bologna, vicino alla stazione.",
    options: ["di", "a", "da", "su"],
    answerIndex: 1,
    explanation: "Use a before a city name: abito a Bologna.",
  },
  {
    id: "it.a1.language.06",
    level: 1,
    section: "language",
    kind: "choice",
    title: "Buying fruit",
    instruction: "Choose the item that belongs in this shopping request.",
    capability: "Recognize basic food vocabulary.",
    estimatedSeconds: 30,
    prompt: "Al mercato vuoi comprare della frutta. Che cosa chiedi?",
    options: ["Due patate", "Due carote", "Due panini", "Due mele"],
    answerIndex: 3,
    explanation:
      "Mele are apples, a fruit. Patate and carote are vegetables; panini are sandwiches.",
  },
  {
    id: "it.a1.language.07",
    level: 1,
    section: "language",
    kind: "gap",
    title: "Asking for help",
    instruction: "Choose the question word that completes the sentence.",
    capability: "Ask where a familiar place is.",
    estimatedSeconds: 30,
    prompt: "Scusi, ___ è la farmacia? È in via Roma?",
    options: ["Quando", "Chi", "Dove", "Quanto"],
    answerIndex: 2,
    explanation:
      "Dove asks about a location. The second question also asks about the address.",
  },
  {
    id: "it.a1.language.08",
    level: 1,
    section: "language",
    kind: "choice",
    title: "Understanding the time",
    instruction: "Choose the time expressed by the sentence.",
    capability: "Recognize a common way to tell the time.",
    estimatedSeconds: 30,
    prompt: "Sono le nove e mezza del mattino.",
    options: ["09:30", "09:15", "08:30", "10:30"],
    answerIndex: 0,
    explanation: "Nove e mezza means half past nine, so the time is 09:30.",
  },
  {
    id: "it.a1.language.09",
    level: 1,
    section: "language",
    kind: "gap",
    title: "Making a request",
    instruction: "Choose the verb that completes the sentence.",
    capability: "Use potere to make a simple request.",
    estimatedSeconds: 30,
    prompt: "Tu ___ aprire la finestra, per favore?",
    options: ["posso", "possono", "può", "puoi"],
    answerIndex: 3,
    explanation: "The present-tense form of potere with tu is puoi.",
  },
  {
    id: "it.a1.language.10",
    level: 1,
    section: "language",
    kind: "gap",
    title: "More than one book",
    instruction: "Choose the word for more than one book.",
    capability: "Form the regular plural of a common noun.",
    estimatedSeconds: 30,
    prompt: "Ho un libro. Sul tavolo ci sono altri due ___.",
    options: ["libro", "libri", "quaderni", "giornali"],
    answerIndex: 1,
    explanation:
      "The question refers to other books. Libro becomes libri in the plural; quaderni and giornali mean notebooks and newspapers.",
  },
  {
    id: "it.a1.reading.01",
    level: 1,
    section: "reading",
    kind: "comprehension",
    title: "A message from a friend",
    instruction: "Read the text.",
    capability:
      "Find the place, time, and practical request in a short personal message.",
    estimatedSeconds: 120,
    passage:
      "Ciao Anna! Sabato faccio una piccola festa a casa mia, in via Verdi 12. La festa inizia alle sette di sera. Preparo la pizza. Puoi portare una bottiglia di acqua? Vieni con tuo fratello! A presto, Giulia.",
    questions: [
      {
        id: "it.a1.reading.01.q1",
        prompt: "Dove si fa la festa?",
        options: ["In pizzeria", "A casa di Anna", "A casa di Giulia"],
        answerIndex: 2,
        explanation: "Giulia writes faccio una piccola festa a casa mia.",
      },
      {
        id: "it.a1.reading.01.q2",
        prompt: "A che ora inizia la festa?",
        options: ["Alle 19:00", "Alle 12:00", "Alle 17:00"],
        answerIndex: 0,
        explanation: "Alle sette di sera means 19:00.",
      },
      {
        id: "it.a1.reading.01.q3",
        prompt: "Che cosa deve portare Anna?",
        options: ["Una pizza", "Una bottiglia di acqua", "Un dolce"],
        answerIndex: 1,
        explanation: "Giulia asks Anna to bring una bottiglia di acqua.",
      },
    ],
  },
  {
    id: "it.a1.reading.02",
    level: 1,
    section: "reading",
    kind: "comprehension",
    title: "A library notice",
    instruction: "Read the text.",
    capability: "Understand opening hours and simple rules in a public notice.",
    estimatedSeconds: 120,
    passage:
      "Biblioteca del quartiere. Aperta dal lunedì al venerdì dalle 9 alle 18. Il sabato apre dalle 10 alle 13. La domenica è chiusa. Per prendere un libro serve la tessera. La tessera è gratuita. In biblioteca non si può mangiare.",
    questions: [
      {
        id: "it.a1.reading.02.q1",
        prompt: "Quando è chiusa la biblioteca?",
        options: ["Il venerdì", "La domenica", "Il sabato"],
        answerIndex: 1,
        explanation: "The notice says La domenica è chiusa.",
      },
      {
        id: "it.a1.reading.02.q2",
        prompt: "Per fare la tessera, quanto devi pagare?",
        options: ["Nove euro", "Dieci euro", "Niente"],
        answerIndex: 2,
        explanation: "Gratuita means free, so no payment is needed.",
      },
      {
        id: "it.a1.reading.02.q3",
        prompt: "Hai un panino. Che cosa dice l'avviso?",
        options: [
          "Non puoi mangiarlo in biblioteca.",
          "Puoi mangiarlo quando prendi un libro.",
          "Puoi mangiarlo se hai la tessera.",
        ],
        answerIndex: 0,
        explanation:
          "Non si può mangiare prohibits eating in the library, including a sandwich.",
      },
    ],
  },
  {
    id: "it.a1.reading.03",
    level: 1,
    section: "reading",
    kind: "comprehension",
    title: "A room advertisement",
    instruction: "Read the text.",
    capability:
      "Identify basic information in a simple accommodation advertisement.",
    estimatedSeconds: 120,
    passage:
      "Camera per una persona in un appartamento a Torino. L'appartamento ha una cucina e un bagno. La camera costa 420 euro al mese. La fermata dell'autobus è davanti alla casa. Cerchiamo una persona che non fuma. Per informazioni telefonare a Lucia dopo le 17.",
    questions: [
      {
        id: "it.a1.reading.03.q1",
        prompt: "Per quante persone è la camera?",
        options: ["Due", "Tre", "Una"],
        answerIndex: 2,
        explanation: "The advertisement starts with Camera per una persona.",
      },
      {
        id: "it.a1.reading.03.q2",
        prompt: "Dove si trova la fermata dell'autobus?",
        options: [
          "Dietro la casa",
          "Davanti alla casa",
          "Accanto alla stazione",
        ],
        answerIndex: 1,
        explanation: "The bus stop is davanti alla casa.",
      },
      {
        id: "it.a1.reading.03.q3",
        prompt: "Sono le quattro del pomeriggio. Puoi chiamare Lucia adesso?",
        options: [
          "No, devi aspettare dopo le cinque.",
          "Sì, fino alle cinque puoi chiamare.",
          "No, puoi chiamare solo la mattina.",
        ],
        answerIndex: 0,
        explanation:
          "The advertisement says dopo le 17, after five in the afternoon. Four is too early.",
      },
    ],
  },
  {
    id: "it.a1.listening.01",
    level: 1,
    section: "listening",
    kind: "comprehension",
    title: "A café order",
    instruction: "Listen to the recording.",
    capability:
      "Recognize drinks, quantities, and a request in a slow café order.",
    estimatedSeconds: 120,
    passage:
      "Buongiorno! Vorrei un cappuccino e due cornetti, per favore. Un cornetto alla crema e uno vuoto. Il cappuccino è per me. I cornetti sono per i miei bambini. Per loro anche due succhi; il tè non serve. Mangiamo qui, al tavolo vicino alla finestra. Posso pagare con la carta?",
    questions: [
      {
        id: "it.a1.listening.01.q1",
        prompt: "Che cosa vuole bere la persona che fa l'ordine?",
        options: ["Un tè", "Un cappuccino", "Un succo"],
        answerIndex: 1,
        explanation:
          "The person orders a cappuccino for herself or himself. The juices are for the children, and tea is not wanted.",
      },
      {
        id: "it.a1.listening.01.q2",
        prompt: "Quanti cornetti ordina?",
        options: ["Uno", "Tre", "Due"],
        answerIndex: 2,
        explanation:
          "The speaker orders due cornetti, one with cream and one plain.",
      },
      {
        id: "it.a1.listening.01.q3",
        prompt: "Come vuole pagare?",
        options: ["Con la carta", "In contanti", "Con il telefono"],
        answerIndex: 0,
        explanation: "The final question is Posso pagare con la carta?",
      },
    ],
  },
  {
    id: "it.a1.listening.02",
    level: 1,
    section: "listening",
    kind: "comprehension",
    title: "Meeting at the station",
    instruction: "Listen to the recording.",
    capability: "Identify concrete travel details in a short voice message.",
    estimatedSeconds: 120,
    passage:
      "Ciao Paolo, sono Marta. Arrivo a Firenze oggi alle quattro del pomeriggio. Sono sul treno, non sull'autobus. Ci vediamo davanti alla stazione. Ho una valigia blu e una borsa nera. Dopo possiamo andare a casa tua. Chiamami quando sei alla stazione. A dopo!",
    questions: [
      {
        id: "it.a1.listening.02.q1",
        prompt: "A che ora arriva Marta?",
        options: ["Alle 14:00", "Alle 16:00", "Alle 18:00"],
        answerIndex: 1,
        explanation: "Quattro del pomeriggio means 16:00.",
      },
      {
        id: "it.a1.listening.02.q2",
        prompt: "Come viaggia Marta?",
        options: ["In treno", "In autobus", "In macchina"],
        answerIndex: 0,
        explanation: "Marta says Sono sul treno, non sull'autobus.",
      },
      {
        id: "it.a1.listening.02.q3",
        prompt: "Di che colore è la valigia?",
        options: ["Rossa", "Nera", "Blu"],
        answerIndex: 2,
        explanation:
          "Marta has a blue suitcase and a black bag. The question asks specifically about the suitcase.",
      },
    ],
  },
  {
    id: "it.a1.listening.03",
    level: 1,
    section: "listening",
    kind: "comprehension",
    title: "The first day of a course",
    instruction: "Listen to the recording.",
    capability:
      "Understand the day, room, and equipment for a familiar activity.",
    estimatedSeconds: 120,
    passage:
      "Benvenuti al corso di italiano! Mi chiamo Marco e sono il vostro insegnante. La lezione è ogni lunedì alle dieci, nell'aula numero tre. La segreteria è aperta anche il mercoledì e il venerdì. Portate un quaderno e una penna. Il libro è qui a scuola. Facciamo una pausa alle undici.",
    questions: [
      {
        id: "it.a1.listening.03.q1",
        prompt: "In quale giorno c'è la lezione?",
        options: ["Il lunedì", "Il mercoledì", "Il venerdì"],
        answerIndex: 0,
        explanation: "The teacher says La lezione è ogni lunedì.",
      },
      {
        id: "it.a1.listening.03.q2",
        prompt: "In quale aula si fa la lezione?",
        options: ["Nell'aula dieci", "Nell'aula undici", "Nell'aula tre"],
        answerIndex: 2,
        explanation: "The lesson is nell'aula numero tre.",
      },
      {
        id: "it.a1.listening.03.q3",
        prompt: "Che cosa devono portare gli studenti?",
        options: [
          "Un libro e una borsa",
          "Un quaderno e una penna",
          "Un telefono e una carta",
        ],
        answerIndex: 1,
        explanation:
          "The teacher asks students to bring a notebook and a pen. The book is at school.",
      },
    ],
  },
  {
    id: "it.a1.writing.01",
    level: 1,
    section: "writing",
    kind: "production",
    title: "Introduce yourself to a classmate",
    instruction:
      "Write a short message in Italian. You may invent personal details.",
    capability: "Give basic personal information in simple sentences.",
    estimatedSeconds: 240,
    prompt:
      "Introduce yourself to a new classmate in Italian. Give your name, where you live, what you do, and one thing you like. You may invent the details.",
    minWords: 20,
    maxWords: 40,
    criteria: [
      "Give a name, a place, an occupation or activity, and a preference.",
      "Use simple Italian sentences that a classmate can understand.",
      "Use basic present-tense forms and personal vocabulary.",
    ],
    sampleResponse:
      "Ciao! Mi chiamo Sara e abito a Parma. Sono una studentessa e studio italiano. Mi piace la musica. Nel tempo libero ascolto canzoni italiane. E tu?",
  },
  {
    id: "it.a1.writing.02",
    level: 1,
    section: "writing",
    kind: "production",
    title: "Arrange a meeting",
    instruction: "Write a short message in Italian.",
    capability: "Write a simple invitation with a place and time.",
    estimatedSeconds: 240,
    prompt:
      "Invite your friend Luca for a coffee tomorrow. Say where and at what time to meet, and ask if he can come.",
    minWords: 20,
    maxWords: 40,
    criteria: [
      "Invite Luca for coffee tomorrow.",
      "Specify a meeting place and a time.",
      "Ask whether he can come and keep the message understandable.",
    ],
    sampleResponse:
      "Ciao Luca! Domani prendiamo un caffè insieme? Ci vediamo al bar della piazza alle dieci del mattino. Puoi venire? Scrivimi quando hai tempo. A presto!",
  },
  {
    id: "it.a1.writing.03",
    level: 1,
    section: "writing",
    kind: "production",
    title: "Leave a shopping note",
    instruction: "Write a short note in Italian.",
    capability:
      "Make a practical request using basic food words and quantities.",
    estimatedSeconds: 240,
    prompt:
      "Leave a note for your housemate. Ask them to buy bread and two other foods, give at least one quantity, and say when you will be home.",
    minWords: 20,
    maxWords: 40,
    criteria: [
      "Request bread and two other foods.",
      "Give at least one quantity and a return time.",
      "Make the request understandable with simple words and sentences.",
    ],
    sampleResponse:
      "Ciao! Puoi comprare il pane, due mele e un litro di latte, per favore? Oggi torno a casa alle sei. Preparo la cena per noi. Grazie!",
  },
  {
    id: "it.a1.speaking.01",
    level: 1,
    section: "speaking",
    kind: "production",
    title: "Meet a new neighbour",
    instruction:
      "Speak in Italian for about 30 to 45 seconds. You may invent personal details.",
    capability: "Introduce yourself and ask a simple personal question.",
    estimatedSeconds: 120,
    prompt:
      "You meet a new neighbour. In Italian, say your name, where you are from, and what you do. Ask one question about the neighbour. You may invent the details.",
    minWords: 20,
    maxWords: 50,
    criteria: [
      "Give your name, origin, and occupation or activity.",
      "Ask the neighbour a simple personal question.",
      "Use short phrases that communicate the details; pauses are acceptable.",
    ],
    sampleResponse:
      "Buongiorno, mi chiamo Davide. Sono di Napoli, ma adesso abito qui. Lavoro in un negozio vicino alla stazione. Sono il suo nuovo vicino. Lei come si chiama?",
  },
  {
    id: "it.a1.speaking.02",
    level: 1,
    section: "speaking",
    kind: "production",
    title: "Order lunch",
    instruction: "Speak in Italian for about 30 to 45 seconds.",
    capability: "Order familiar food and ask about a price.",
    estimatedSeconds: 120,
    prompt:
      "At a café, order a sandwich and a drink. Say whether you want to eat there or take them away. Ask how much the order costs.",
    minWords: 20,
    maxWords: 50,
    criteria: [
      "Order a sandwich and a drink.",
      "State whether you will eat there or take the order away.",
      "Ask the price using an understandable, polite request.",
    ],
    sampleResponse:
      "Buongiorno! Vorrei un panino con il formaggio e una bottiglia di acqua, per favore. Mangio qui, al tavolo vicino alla porta. Quanto costa tutto? Grazie.",
  },
  {
    id: "it.a1.speaking.03",
    level: 1,
    section: "speaking",
    kind: "production",
    title: "Describe your home",
    instruction:
      "Speak in Italian for about 30 to 45 seconds. You may describe an invented home.",
    capability: "Describe a familiar place with simple phrases.",
    estimatedSeconds: 120,
    prompt:
      "Describe your home in Italian. Say where it is, name two rooms, and describe one object in a room. You may invent the home.",
    minWords: 20,
    maxWords: 50,
    criteria: [
      "Say where the home is.",
      "Name at least two rooms and describe one object.",
      "Use basic place and household words in understandable phrases.",
    ],
    sampleResponse:
      "La mia casa è a Siena, vicino al centro. È piccola. Ci sono una cucina e una camera. In cucina c'è un tavolo bianco. Mi piace la mia casa.",
  },
  {
    id: "it.a2.language.01",
    level: 2,
    section: "language",
    kind: "gap",
    title: "A completed journey",
    instruction: "Choose the verb phrase that completes the sentence.",
    capability: "Use passato prossimo with essere and plural agreement.",
    estimatedSeconds: 30,
    prompt: "Ieri sera Marco e Paolo ___ a casa alle otto.",
    options: ["ha arrivato", "sono arrivati", "è arrivato", "hanno arrivati"],
    answerIndex: 1,
    explanation:
      "Arrivare uses essere. Marco e Paolo is masculine plural, so the form is sono arrivati.",
  },
  {
    id: "it.a2.language.02",
    level: 2,
    section: "language",
    kind: "gap",
    title: "Buying a ticket yesterday",
    instruction: "Choose the verb phrase that completes the sentence.",
    capability: "Use passato prossimo with avere.",
    estimatedSeconds: 30,
    prompt: "Ieri io ___ un biglietto per il concerto.",
    options: ["sono comprato", "hai comprato", "ho comprato", "ha comprato"],
    answerIndex: 2,
    explanation:
      "Comprare uses avere. With io, the auxiliary is ho: ho comprato.",
  },
  {
    id: "it.a2.language.03",
    level: 2,
    section: "language",
    kind: "gap",
    title: "A childhood habit",
    instruction:
      "Choose the verb that completes the sentence about a past habit.",
    capability: "Use imperfetto for a repeated activity in the past.",
    estimatedSeconds: 30,
    prompt: "Da bambino, ogni estate io ___ dai miei nonni.",
    options: ["andavo", "andrà", "andare", "andiamo"],
    answerIndex: 0,
    explanation:
      "Andavo is the first-person imperfetto of andare and describes the repeated childhood visits.",
  },
  {
    id: "it.a2.language.04",
    level: 2,
    section: "language",
    kind: "gap",
    title: "Buying a jacket",
    instruction: "Choose the pronoun that completes the sentence.",
    capability: "Use a direct object pronoun for a feminine singular noun.",
    estimatedSeconds: 30,
    prompt: "Questa giacca mi piace. ___ compro oggi.",
    options: ["Lo", "Li", "Le", "La"],
    answerIndex: 3,
    explanation: "La replaces the feminine singular noun giacca.",
  },
  {
    id: "it.a2.language.05",
    level: 2,
    section: "language",
    kind: "gap",
    title: "An appointment",
    instruction: "Choose the preposition that completes the sentence.",
    capability: "Use an articulated preposition in a routine service context.",
    estimatedSeconds: 30,
    prompt: "Domani vado ___ dentista per un controllo.",
    options: ["al", "dal", "nel", "sul"],
    answerIndex: 1,
    explanation:
      "Use da when going to a professional: da + il dentista becomes dal dentista.",
  },
  {
    id: "it.a2.language.06",
    level: 2,
    section: "language",
    kind: "gap",
    title: "Comparing two bags",
    instruction: "Choose the word that completes the comparison.",
    capability: "Compare the prices of two everyday objects.",
    estimatedSeconds: 30,
    prompt:
      "La borsa rossa costa venti euro. Quella blu costa trenta euro. La rossa è ___ costosa della blu.",
    options: ["più", "molto", "meno", "troppo"],
    answerIndex: 2,
    explanation:
      "Twenty euros is less than thirty euros, so the red bag is meno costosa.",
  },
  {
    id: "it.a2.language.07",
    level: 2,
    section: "language",
    kind: "gap",
    title: "An early morning",
    instruction: "Choose the pronoun that completes the sentence.",
    capability: "Use a reflexive pronoun with a daily routine.",
    estimatedSeconds: 30,
    prompt: "Domani io ___ sveglio alle sei perché lavoro presto.",
    options: ["ti", "si", "ci", "mi"],
    answerIndex: 3,
    explanation: "The reflexive pronoun with io is mi: io mi sveglio.",
  },
  {
    id: "it.a2.language.08",
    level: 2,
    section: "language",
    kind: "gap",
    title: "Giving a reason",
    instruction: "Choose the connector that gives the reason for staying home.",
    capability: "Explain a simple choice with a causal connector.",
    estimatedSeconds: 30,
    prompt: "Oggi resto a casa ___ ho la febbre.",
    options: ["perché", "quando", "oppure", "anche"],
    answerIndex: 0,
    explanation:
      "Perché introduces the reason for staying home: the speaker has a fever.",
  },
  {
    id: "it.a2.language.09",
    level: 2,
    section: "language",
    kind: "choice",
    title: "A parcel collection notice",
    instruction: "Choose the meaning of ritirarlo in the notice.",
    capability: "Understand common vocabulary for collecting an item.",
    estimatedSeconds: 30,
    prompt:
      "Il tuo pacco è pronto. Puoi ritirarlo in negozio. Che cosa significa «ritirarlo»?",
    options: [
      "Spedirlo a un amico",
      "Andare a prenderlo",
      "Pagare di nuovo",
      "Restituirlo al mittente",
    ],
    answerIndex: 1,
    explanation:
      "In this notice, ritirare il pacco means going to collect the parcel from the shop.",
  },
  {
    id: "it.a2.language.10",
    level: 2,
    section: "language",
    kind: "gap",
    title: "Describing a colleague",
    instruction: "Choose the word that connects the two parts of the sentence.",
    capability: "Use che to introduce a simple relative clause.",
    estimatedSeconds: 30,
    prompt: "La collega ___ lavora con me si chiama Elisa.",
    options: ["dove", "quando", "che", "quanto"],
    answerIndex: 2,
    explanation: "Che refers to la collega and is the subject of lavora.",
  },
  {
    id: "it.a2.reading.01",
    level: 2,
    section: "reading",
    kind: "comprehension",
    title: "A change to a class",
    instruction: "Read the text.",
    capability:
      "Understand a changed arrangement and its consequences in a routine email.",
    estimatedSeconds: 135,
    passage:
      "Gentili studenti, la lezione di cucina di giovedì non si farà nella nostra sede: la cucina è chiusa per lavori. Ci incontriamo alla stessa ora, alle 18, nel ristorante di via Manzoni 8. Il cuoco ci insegnerà a preparare la pasta fresca. Non dovete portare ingredienti, ma ricordate il grembiule. Se non potete partecipare, scrivete alla segreteria entro mercoledì. Recupererete la lezione la settimana prossima senza pagare un altro corso.",
    questions: [
      {
        id: "it.a2.reading.01.q1",
        prompt: "Perché cambia il luogo della lezione?",
        options: [
          "Il cuoco è malato",
          "Ci sono lavori nella cucina della sede",
          "Gli studenti chiedono un altro orario",
        ],
        answerIndex: 1,
        explanation:
          "The email says la cucina è chiusa per lavori. The time remains 18:00.",
      },
      {
        id: "it.a2.reading.01.q2",
        prompt: "Che cosa devono portare gli studenti?",
        options: [
          "Un grembiule e gli ingredienti",
          "Solo gli ingredienti",
          "Solo il grembiule",
        ],
        answerIndex: 2,
        explanation:
          "Students do not need ingredients, but the email asks them to remember the apron.",
      },
      {
        id: "it.a2.reading.01.q3",
        prompt: "Che cosa deve fare chi non può venire?",
        options: [
          "Avvisare la segreteria entro mercoledì",
          "Avvisare il cuoco durante la lezione",
          "Avvisare la segreteria la settimana prossima",
        ],
        answerIndex: 0,
        explanation:
          "Anyone unable to attend must write to the office by Wednesday and can make up the lesson the next week.",
      },
    ],
  },
  {
    id: "it.a2.reading.02",
    level: 2,
    section: "reading",
    kind: "comprehension",
    title: "A weekend away",
    instruction: "Read the text.",
    capability:
      "Follow a short account of a familiar experience and identify reasons.",
    estimatedSeconds: 135,
    passage:
      "Ciao Silvia, sono tornato ieri dal lago. Sabato volevo fare una passeggiata in montagna, ma pioveva e sono rimasto in paese. Ho visitato un piccolo museo e ho mangiato con due amici. Domenica il tempo era bello: abbiamo noleggiato le biciclette e siamo arrivati fino alla spiaggia. Il viaggio di ritorno in treno è stato lungo perché c'era un guasto. Sono arrivato a casa alle dieci, stanco ma contento. La prossima volta vieni anche tu? Matteo.",
    questions: [
      {
        id: "it.a2.reading.02.q1",
        prompt: "Perché Matteo non ha fatto la passeggiata sabato?",
        options: ["Era stanco", "Il museo era chiuso", "Pioveva"],
        answerIndex: 2,
        explanation:
          "The rain stopped the planned mountain walk, so Matteo stayed in the village.",
      },
      {
        id: "it.a2.reading.02.q2",
        prompt: "Come sono andati alla spiaggia domenica?",
        options: ["In bicicletta", "A piedi", "In treno"],
        answerIndex: 0,
        explanation: "On Sunday they rented bicycles and reached the beach.",
      },
      {
        id: "it.a2.reading.02.q3",
        prompt: "Com'è stato il ritorno a casa?",
        options: [
          "Breve e senza problemi",
          "Lungo per un guasto",
          "Impossibile per la pioggia",
        ],
        answerIndex: 1,
        explanation:
          "The return train journey was long because there was a breakdown.",
      },
    ],
  },
  {
    id: "it.a2.reading.03",
    level: 2,
    section: "reading",
    kind: "comprehension",
    title: "Joining a neighbourhood activity",
    instruction: "Read the text.",
    capability:
      "Find participation conditions and practical instructions in a local announcement.",
    estimatedSeconds: 135,
    passage:
      "Sabato 16 maggio puliamo insieme il parco del quartiere. Il ritrovo è alle 9 davanti alla biblioteca, non all'ingresso del parco. L'associazione offre guanti e sacchi; voi portate una bottiglia d'acqua e scarpe comode. Possono partecipare anche i bambini, ma devono essere accompagnati da un adulto. Alle 12 facciamo un pranzo insieme: ognuno porta qualcosa da mangiare. In caso di pioggia l'attività si farà sabato 23. Per partecipare, mandate un messaggio all'associazione entro giovedì.",
    questions: [
      {
        id: "it.a2.reading.03.q1",
        prompt: "Dove devono incontrarsi i partecipanti?",
        options: [
          "All'ingresso del parco",
          "Dentro l'associazione",
          "Davanti alla biblioteca",
        ],
        answerIndex: 2,
        explanation:
          "The meeting point is in front of the library; the announcement explicitly excludes the park entrance.",
      },
      {
        id: "it.a2.reading.03.q2",
        prompt: "Quale condizione vale per i bambini?",
        options: [
          "Un adulto deve accompagnarli.",
          "Un adulto deve iscriverli, ma possono venire soli.",
          "Possono venire soli se portano acqua e scarpe comode.",
        ],
        answerIndex: 0,
        explanation: "Children may participate if an adult accompanies them.",
      },
      {
        id: "it.a2.reading.03.q3",
        prompt: "Che cosa succede se piove il 16 maggio?",
        options: [
          "Si rimanda solo il pranzo al 23 maggio.",
          "Si rimanda tutta l'attività al 23 maggio.",
          "Si cambia luogo, ma si mantiene il 16 maggio.",
        ],
        answerIndex: 1,
        explanation:
          "The announcement gives Saturday the 23rd as the rain date.",
      },
    ],
  },
  {
    id: "it.a2.listening.01",
    level: 2,
    section: "listening",
    kind: "comprehension",
    title: "A delayed appointment",
    instruction: "Listen to the recording.",
    capability:
      "Understand an appointment change, its reason, and the action requested.",
    estimatedSeconds: 135,
    passage:
      "Buongiorno signora Riva, sono Elena dello studio dentistico. La chiamo per l'appuntamento di domani. Il dottore deve andare in ospedale la mattina, quindi non può riceverla alle nove. Può venire alle quattro del pomeriggio? Se questo orario non va bene, c'è un posto venerdì alle undici. Ci richiami oggi entro le sei per confermare. Il numero è quello che ha già. Si ricordi di portare la tessera sanitaria. Grazie e buona giornata.",
    questions: [
      {
        id: "it.a2.listening.01.q1",
        prompt: "Perché il medico non può ricevere la signora alle nove?",
        options: [
          "La signora arriva in ritardo",
          "Deve andare in ospedale",
          "Lo studio è chiuso tutto il giorno",
        ],
        answerIndex: 1,
        explanation:
          "The message explains that the doctor must go to the hospital in the morning.",
      },
      {
        id: "it.a2.listening.01.q2",
        prompt: "Qual è il primo nuovo orario proposto?",
        options: ["Domani alle 16", "Venerdì alle 11", "Oggi alle 18"],
        answerIndex: 0,
        explanation:
          "The first proposal is tomorrow at four in the afternoon. Friday at eleven is the alternative; today at six is the confirmation deadline.",
      },
      {
        id: "it.a2.listening.01.q3",
        prompt: "Che cosa deve fare la signora oggi?",
        options: [
          "Andare in ospedale",
          "Portare la tessera allo studio",
          "Telefonare entro le 18",
        ],
        answerIndex: 2,
        explanation:
          "The office asks her to call back today by six to confirm.",
      },
    ],
  },
  {
    id: "it.a2.listening.02",
    level: 2,
    section: "listening",
    kind: "comprehension",
    title: "A transport announcement",
    instruction: "Listen to the recording.",
    capability:
      "Identify a disruption and an alternative route in a clear public announcement.",
    estimatedSeconds: 135,
    passage:
      "Attenzione, da lunedì a mercoledì l'autobus numero dodici non passa in piazza del Mercato perché ci sono lavori sulla strada. Per andare alla stazione, potete prendere il numero otto alla fermata davanti al supermercato. Il biglietto dell'autobus dodici è valido anche sull'otto, quindi non dovete comprare un altro biglietto. Il servizio normale riprende giovedì mattina. Per altre informazioni chiedete all'autista oppure visitate il sito del comune. Ci scusiamo per il disagio.",
    questions: [
      {
        id: "it.a2.listening.02.q1",
        prompt: "Quale autobus si può prendere per andare alla stazione?",
        options: [
          "Il numero dodici in piazza",
          "Il numero otto",
          "Il numero tre",
        ],
        answerIndex: 1,
        explanation:
          "The alternative to reach the station is bus number eight.",
      },
      {
        id: "it.a2.listening.02.q2",
        prompt:
          "Hai già il biglietto del dodici. Che cosa devi fare per viaggiare sull'otto?",
        options: [
          "Comprare un biglietto alla stazione",
          "Cambiare il biglietto dall'autista",
          "Usare lo stesso biglietto",
        ],
        answerIndex: 2,
        explanation:
          "The ticket for bus twelve is also valid on bus eight, so no exchange or new purchase is required.",
      },
      {
        id: "it.a2.listening.02.q3",
        prompt: "Quando torna il servizio normale?",
        options: ["Giovedì mattina", "Mercoledì sera", "Lunedì mattina"],
        answerIndex: 0,
        explanation: "The normal service resumes on Thursday morning.",
      },
    ],
  },
  {
    id: "it.a2.listening.03",
    level: 2,
    section: "listening",
    kind: "comprehension",
    title: "Planning dinner together",
    instruction: "Listen to the recording.",
    capability:
      "Follow a routine plan and understand preferences and a change.",
    estimatedSeconds: 135,
    passage:
      "Ciao Pietro, per la cena di sabato siamo in sei. Ho prenotato al ristorante vicino al cinema, quello che hai provato il mese scorso. Ho scelto questo posto perché Lucia non mangia carne e lì fanno anche piatti di verdure. La prenotazione è alle otto e mezza, un po' più tardi del previsto: prima non c'erano tavoli liberi. Io e Lucia arriviamo in autobus. Tu puoi avvisare gli altri del nuovo orario? Grazie, ci vediamo sabato.",
    questions: [
      {
        id: "it.a2.listening.03.q1",
        prompt: "Perché la persona ha scelto quel ristorante?",
        options: [
          "È il più vicino alla fermata dell'autobus.",
          "Ha ancora tavoli liberi alle otto.",
          "Serve piatti adatti a chi non mangia carne.",
        ],
        answerIndex: 2,
        explanation:
          "The restaurant has vegetable dishes suitable for Lucia, who does not eat meat.",
      },
      {
        id: "it.a2.listening.03.q2",
        prompt: "A che ora è la prenotazione?",
        options: ["Alle 20:30", "Alle 18:00", "Alle 20:00"],
        answerIndex: 0,
        explanation: "Otto e mezza in the dinner context means 20:30.",
      },
      {
        id: "it.a2.listening.03.q3",
        prompt: "Che cosa deve fare Pietro?",
        options: [
          "Prenotare un altro tavolo",
          "Avvisare gli altri dell'orario",
          "Portare Lucia in macchina",
        ],
        answerIndex: 1,
        explanation:
          "The speaker asks Pietro to tell the others about the new time.",
      },
    ],
  },
  {
    id: "it.a2.writing.01",
    level: 2,
    section: "writing",
    kind: "production",
    title: "Change an appointment",
    instruction: "Write a short email in Italian.",
    capability: "Explain a routine problem and propose a new arrangement.",
    estimatedSeconds: 240,
    prompt:
      "You have a lesson tomorrow afternoon, but cannot attend. Write to your teacher. Explain why, suggest another day and time, and ask whether the new arrangement is possible.",
    minWords: 40,
    maxWords: 70,
    criteria: [
      "Explain why you cannot attend the lesson.",
      "Propose a clear alternative day and time and ask for confirmation.",
      "Link simple sentences and use a suitable greeting and ending.",
    ],
    sampleResponse:
      "Buongiorno professoressa, domani pomeriggio non posso venire alla lezione perché devo lavorare fino alle sei. Mi dispiace. Possiamo fare la lezione venerdì alle quattro? Venerdì sono libero tutto il pomeriggio e posso anche arrivare prima. Mi può dire se questo orario va bene? Grazie per la disponibilità. A presto, Andrea.",
  },
  {
    id: "it.a2.writing.02",
    level: 2,
    section: "writing",
    kind: "production",
    title: "Tell a friend about yesterday",
    instruction:
      "Write a short personal message in Italian. You may invent the experience.",
    capability:
      "Give a short account of an everyday experience and a reaction.",
    estimatedSeconds: 240,
    prompt:
      "Tell a friend in Italian about an outing you took yesterday. Say where you went, who you were with, describe two things you did, and say what you liked or disliked. You may invent the experience.",
    minWords: 40,
    maxWords: 70,
    criteria: [
      "Give the place, company, and at least two details about what happened.",
      "Express a simple reaction or preference.",
      "Use understandable past forms and simple connectors.",
    ],
    sampleResponse:
      "Ciao Martina! Ieri sono andato al mare con mio fratello. Abbiamo preso il treno la mattina e siamo arrivati alle dieci. Abbiamo camminato sulla spiaggia e poi abbiamo mangiato in un piccolo bar. Mi è piaciuta la passeggiata, ma il pranzo era troppo caro. La prossima volta portiamo i panini da casa!",
  },
  {
    id: "it.a2.writing.03",
    level: 2,
    section: "writing",
    kind: "production",
    title: "Report a problem with a purchase",
    instruction: "Write a short email in Italian.",
    capability:
      "Describe a simple purchase problem and request a practical solution.",
    estimatedSeconds: 240,
    prompt:
      "A lamp you ordered online arrived yesterday, but does not work. Write to the shop. Say what you bought and when it arrived, explain the problem, and ask for a replacement or refund.",
    minWords: 40,
    maxWords: 70,
    criteria: [
      "Identify the lamp and when it arrived.",
      "Describe the problem and request a replacement or refund.",
      "Use a polite, understandable message with connected simple sentences.",
    ],
    sampleResponse:
      "Buongiorno, la settimana scorsa ho comprato una lampada sul vostro sito. Il pacco è arrivato ieri, ma la lampada non funziona. Ho provato a cambiare la lampadina e il problema è rimasto. Vorrei ricevere una nuova lampada. Come posso restituire quella che ho ricevuto? Aspetto le vostre istruzioni. Grazie, Elena Riva.",
  },
  {
    id: "it.a2.speaking.01",
    level: 2,
    section: "speaking",
    kind: "production",
    title: "Recommend your neighbourhood",
    instruction:
      "Speak in Italian for about 45 to 60 seconds. You may describe an invented neighbourhood.",
    capability:
      "Describe a familiar environment and give simple reasons for a recommendation.",
    estimatedSeconds: 135,
    prompt:
      "A friend wants to move to your neighbourhood. Describe it in Italian, mention two useful places, and explain one advantage and one problem. You may invent the neighbourhood.",
    minWords: 40,
    maxWords: 80,
    criteria: [
      "Describe the neighbourhood and two useful places.",
      "Explain an advantage and a problem with simple reasons.",
      "Connect short phrases so the listener can follow the description.",
    ],
    sampleResponse:
      "Il mio quartiere è vicino al centro, ma è abbastanza tranquillo. C'è un supermercato grande e c'è una biblioteca dove puoi studiare. Mi piace vivere qui perché posso andare al lavoro a piedi. Il problema è il parcheggio: la sera è difficile trovare un posto. Se non hai una macchina, secondo me è un buon quartiere.",
  },
  {
    id: "it.a2.speaking.02",
    level: 2,
    section: "speaking",
    kind: "production",
    title: "Explain a travel problem",
    instruction: "Speak in Italian for about 45 to 60 seconds.",
    capability:
      "Explain a routine difficulty and ask for concrete travel information.",
    estimatedSeconds: 135,
    prompt:
      "At the station, your train has been cancelled. Tell the information clerk that you need to reach Bologna today before 18:00. Ask about the next train, its platform, and whether you can use your current ticket.",
    minWords: 40,
    maxWords: 80,
    criteria: [
      "Explain the cancelled train and the destination and deadline.",
      "Ask about the next train, platform, and ticket validity.",
      "Use polite, direct questions that communicate the practical need.",
    ],
    sampleResponse:
      "Buongiorno, il mio treno è stato cancellato e devo arrivare a Bologna oggi prima delle sei di sera. Ho già comprato questo biglietto. Quando parte il prossimo treno per Bologna? Da quale binario parte? Posso usare il biglietto che ho già oppure devo cambiarlo? Vorrei sapere anche a che ora arriva. Grazie per l'aiuto.",
  },
  {
    id: "it.a2.speaking.03",
    level: 2,
    section: "speaking",
    kind: "production",
    title: "Describe a change in your routine",
    instruction:
      "Speak in Italian for about 45 to 60 seconds. You may invent the details.",
    capability:
      "Compare a past routine with a current routine and give a simple reason.",
    estimatedSeconds: 135,
    prompt:
      "In Italian, compare your old daily routine with your current one. Explain why it changed and which you prefer. You may invent the details.",
    minWords: 40,
    maxWords: 80,
    criteria: [
      "Describe at least one past habit and one current habit.",
      "Explain the change and express a preference with a reason.",
      "Use understandable past and present forms and simple connectors.",
    ],
    sampleResponse:
      "Prima lavoravo in un ufficio lontano da casa e prendevo l'autobus ogni mattina alle sette. Adesso lavoro da casa tre giorni alla settimana. Mi alzo un po' più tardi e faccio colazione con calma. La mia azienda ha cambiato gli orari. Preferisco la nuova routine perché ho più tempo per cucinare e fare una passeggiata dopo il lavoro.",
  },
];
