import type { LearningTarget } from "../../../shared/guided-learning/learning_target";

export type GuidedLearningTeachingBrief = {
  idea: string;
  notice: string;
  progression: string;
  confusions: string;
  transfer: string;
  evidence: string;
};

const briefs: Record<string, GuidedLearningTeachingBrief> = {
  small_numbers: {
    idea: "Small numbers should become direct sound-meaning units, not translations performed one by one.",
    notice: "The language's core number words, their sound shapes, and any irregular forms in the basic sequence.",
    progression: "Find secure anchors first; contrast nearby or easily confused forms; alternate hearing, meaning, and production; then place them in tiny useful situations.",
    confusions: "Counting in order can hide weak recall; similar-sounding forms, spelling uncertainty, and English mediation are common.",
    transfer: "A quantity, a score, a floor, a table number, an age, or a small group.",
    evidence: "The learner understands and produces non-sequential numbers promptly in more than one context without a visible model.",
  },
  two_digit_numbers: {
    idea: "Two-digit numbers are a compositional sound system whose tens and units must be parsed and assembled automatically.",
    notice: "How tens combine with units, where sounds contract or change, and which neighboring numbers are easy to transpose.",
    progression: "Establish the tens pattern; contrast troublesome pairs; switch unpredictably between comprehension and production; increase speed only after accuracy.",
    confusions: "Digit reversal, teen-versus-tens confusion, overgeneralized forms, and success only when numbers appear in order.",
    transfer: "A price, age, room number, score, bus number, temperature, or time.",
    evidence: "The learner accurately handles unfamiliar two-digit numbers in both directions and across distinct practical uses.",
  },
  large_numbers: {
    idea: "Large numbers are hierarchical groups that must be chunked by place value rather than decoded as a long digit string.",
    notice: "Grouping conventions, singular and plural behavior, connectors, and how the language voices hundreds, thousands, and millions.",
    progression: "Build one place-value boundary at a time; compare near neighbors; move between digits and speech; then combine groups in meaningful quantities.",
    confusions: "Lost zeros, misplaced groups, scale-name false friends, separator conventions, and reading digits individually.",
    transfer: "Population, distance, salary, statistics, years, addresses, or large prices.",
    evidence: "The learner can reconstruct and produce novel large values accurately, including zeros and mixed place values, in more than one context.",
  },
  decimals_fractions_percentages: {
    idea: "These forms express parts and ratios; the learner must connect notation, spoken form, and the comparison it represents.",
    notice: "Decimal separator conventions, fraction naming, agreement or plurality, and natural percentage expressions.",
    progression: "Connect one notation to meaning; contrast close quantities; move between written and spoken forms; then use them to explain a real comparison.",
    confusions: "Comma-versus-point conventions, numerator and denominator order, literal English transfer, and reading notation without understanding magnitude.",
    transfer: "A discount, recipe, survey result, interest rate, measurement, or sports statistic.",
    evidence: "The learner understands and expresses new fractional quantities and uses them correctly to compare or explain something.",
  },
  measurements_units: {
    idea: "A measurement is a quantity plus a culturally and grammatically appropriate unit.",
    notice: "Unit names, agreement, decimal conventions, common abbreviations, and which units speakers actually use.",
    progression: "Pair familiar quantities with units; contrast units and scales; estimate and compare; then request or report measurements in context.",
    confusions: "Missing units, wrong scale, agreement errors, literal abbreviation reading, and false equivalence between measurement systems.",
    transfer: "Weather, cooking, travel distance, body measurements, packages, or room dimensions.",
    evidence: "The learner interprets and communicates unfamiliar measurements naturally enough for a practical decision or action.",
  },
  codes_and_digits: {
    idea: "Digit strings are precision communication: segmentation, confirmation, and repair matter more than arithmetic meaning.",
    notice: "How speakers group digits, say repeated digits or zeros, pace delivery, and confirm a critical sequence.",
    progression: "Hear short groups; reproduce segmented strings; exchange longer strings; introduce noise or correction; then confirm the final version.",
    confusions: "Dropped or transposed digits, unnatural grouping, ambiguity around zero, and failing to verify important information.",
    transfer: "A phone number, address, booking reference, verification code, account number, or license plate.",
    evidence: "The learner exchanges and repairs a novel digit string accurately without relying on written copying.",
  },
  prices_currency: {
    idea: "Prices combine number processing with the natural conventions speakers use for major and minor currency units.",
    notice: "Currency placement, decimal speech, omitted unit words, singular/plural behavior, and casual price forms.",
    progression: "Interpret common prices; say them naturally; contrast close prices; ask and answer about cost; then make a purchase choice.",
    confusions: "Reading notation literally, confusing decimal conventions, omitting scale, and producing a correct but locally unnatural form.",
    transfer: "A menu, market, ticket, online listing, rent, or quoted service.",
    evidence: "The learner understands and states unfamiliar prices, then uses them correctly in a transaction or comparison.",
  },
  paying_and_change: {
    idea: "Payment language is a short interaction built around totals, method, amount tendered, and expected change.",
    notice: "Natural payment questions, card/cash conventions, confirmation phrases, and how discrepancies are raised politely.",
    progression: "Confirm a total; choose a payment method; understand change; handle a mismatch; complete a compact transaction.",
    confusions: "Knowing currency words but missing the cashier's compressed phrasing, confusing amount due with amount received, and not confirming uncertainty.",
    transfer: "A café, shop, taxi, ticket machine, cash register, or card failure.",
    evidence: "The learner completes and repairs varied payment exchanges while tracking the amounts correctly.",
  },
  discounts_tax_tips: {
    idea: "The learner must connect percentage language to what is included, removed, or added to a price.",
    notice: "Expressions for included/excluded charges, percentage-off constructions, service conventions, and final-total questions.",
    progression: "Interpret one adjustment; compare original and final price; explain a calculation; then clarify an ambiguous bill.",
    confusions: "Off-versus-remaining percentage, included-versus-added charges, decimal conventions, and culturally assumed tipping rules.",
    transfer: "A sale, restaurant bill, hotel charge, invoice, tax notice, or service tip.",
    evidence: "The learner accurately explains what a charge or discount does and arrives at or verifies the practical total.",
  },
  splitting_bills: {
    idea: "Splitting a bill requires quantities plus clear social coordination about shares, exceptions, and payment method.",
    notice: "Equal-share language, individual-item language, rounding, inclusion, and tactful correction.",
    progression: "Propose an equal split; assign different items; handle one exception; resolve a disagreement; confirm who pays what.",
    confusions: "Arithmetic may be correct while reference is unclear; pronouns, inclusion, and vague shares cause practical mistakes.",
    transfer: "Dinner, shared taxi, group gift, accommodation, utilities, or a joint purchase.",
    evidence: "The learner can propose, explain, and repair a novel split so every person's share is unambiguous.",
  },
  budgets_comparisons: {
    idea: "Budget talk connects numerical comparison to priorities, constraints, and value judgments.",
    notice: "More/less, cheaper/dearer, affordability, limits, approximation, and reasons for preferring one option.",
    progression: "Compare two costs; state a limit; weigh price against benefit; make and justify a choice under a constraint.",
    confusions: "Comparative word order, price-versus-value confusion, vague quantities, and giving a preference without a usable reason.",
    transfer: "Travel plans, rent, shopping, subscriptions, event planning, or monthly expenses.",
    evidence: "The learner interprets costs and makes a clear, justified decision within a new budget scenario.",
  },
  clock_time: {
    idea: "Clock time is a conventional system with both precise and conversational ways of locating a moment in the day.",
    notice: "Hour structure, minutes relative to the hour, day-part clarification, prepositions, and local 12/24-hour preferences.",
    progression: "Anchor whole and half hours; add common minute patterns; contrast casual and exact forms; then embed time in a real exchange.",
    confusions: "Reversing before/after the hour, missing day part, number agreement, and mapping written digital time too literally.",
    transfer: "A departure, appointment, opening time, meeting, movie, or informal plan.",
    evidence: "The learner understands and produces novel times in both displayed and conversational forms across distinct situations.",
  },
  dates_years: {
    idea: "Dates combine ordered calendar components with language-specific conventions for days, months, years, and prepositions.",
    notice: "Component order, ordinal/cardinal choices, articles, month forms, year grouping, and written-date ambiguity.",
    progression: "Establish the date frame; add months and years; contrast ambiguous written forms; ask and answer dates in context.",
    confusions: "Day/month reversal, copied English prepositions, malformed years, and correct components in the wrong order.",
    transfer: "A birthday, booking, historical event, document, deadline, or travel date.",
    evidence: "The learner accurately understands and communicates unfamiliar dates and resolves an ambiguous written date.",
  },
  schedules_duration: {
    idea: "Schedules locate events; duration measures their span. The learner must keep start, end, and elapsed time distinct.",
    notice: "At/from/until/for distinctions, duration units, approximate timing, and common schedule compression.",
    progression: "Identify starts and ends; calculate or state duration; compare schedules; explain a short itinerary or timetable.",
    confusions: "Since/for-style confusion, start time mistaken for duration, omitted boundaries, and wrong time prepositions.",
    transfer: "Transport, work shifts, classes, events, cooking, or a daily plan.",
    evidence: "The learner correctly interprets and explains a novel schedule including its boundaries and duration.",
  },
  appointments_deadlines: {
    idea: "This is coordinated time: proposing, checking availability, committing, changing, and acknowledging urgency.",
    notice: "Polite proposals, availability, confirmation, rescheduling, deadline language, and register.",
    progression: "Confirm a fixed time; propose alternatives; reschedule with a reason; negotiate a constrained deadline.",
    confusions: "Ambiguous commitment, confusing an appointment with a due date, register mismatch, and failing to restate the final arrangement.",
    transfer: "A doctor, office, delivery, meeting, repair visit, or application deadline.",
    evidence: "The learner successfully arranges or changes a novel commitment and makes the final time unmistakable.",
  },
  frequency_routines: {
    idea: "Frequency places repeated actions on a scale from never to always and often combines with habitual time frames.",
    notice: "Adverb placement, every/each constructions, times-per-period, habitual aspect, and exceptions.",
    progression: "Describe a simple routine; vary frequency; add timing and exceptions; compare two people's patterns.",
    confusions: "Word-order transfer, mixing frequency with duration, rigid calendar phrasing, and claims that contradict the stated schedule.",
    transfer: "Exercise, work, medication, transport, household habits, or social plans.",
    evidence: "The learner gives and understands a varied routine with frequency, timing, and at least one exception.",
  },
  talk_about_now: {
    idea: "Talking about now distinguishes an action in progress, a current state, and a broader present truth.",
    notice: "Which present forms the language uses for states versus unfolding actions and when an explicit progressive form is natural.",
    progression: "Contrast state and action; describe a visible moment; add temporary context; explain what is currently happening around a goal.",
    confusions: "Overusing an English-like progressive, treating states as actions, and confusing current with habitual meaning.",
    transfer: "A live update, photo, phone call, workplace situation, travel disruption, or current project.",
    evidence: "The learner chooses natural present framing while describing unfamiliar current situations, not merely conjugating a supplied verb.",
  },
  tell_what_happened: {
    idea: "A past account helps another person reconstruct a completed event: what happened, in what order, and with what result.",
    notice: "Completed-event forms, time anchors, event sequence, background versus foreground, and relevant detail.",
    progression: "Report one completed action; connect two events; add context and outcome; retell a fresh event coherently.",
    confusions: "Listing forms without a timeline, tense transfer, missing subject reference, and irrelevant detail that obscures the event.",
    transfer: "A missed train, weekend, mistake, purchase, accident, conversation, or work update.",
    evidence: "The learner independently makes a novel past event understandable, ordered, and complete enough for a listener to follow.",
  },
  life_experience: {
    idea: "Experience language connects whether something has occurred in one's life with when, how often, or what was learned from it.",
    notice: "Experience-versus-finished-time distinctions, ever/never/already/yet equivalents, and natural follow-up detail.",
    progression: "State whether an experience exists; ask a reciprocal question; add a specific episode; compare experiences.",
    confusions: "Combining experience forms with incompatible finished-time markers, answering only yes/no, and confusing ongoing states with past experiences.",
    transfer: "Travel, food, work, culture, study, hobbies, or personal milestones.",
    evidence: "The learner discusses unfamiliar experiences and moves naturally between general experience and a specific event.",
  },
  plans_intentions: {
    idea: "Future talk distinguishes an intention, an arrangement, a prediction, and an immediate decision.",
    notice: "Which forms signal commitment or arrangement, relevant time expressions, and how certainty is conveyed.",
    progression: "State an intention; add time and preparation; contrast tentative and arranged plans; negotiate a shared plan.",
    confusions: "Using one future form for every meaning, confusing desire with commitment, and leaving arrangements underspecified.",
    transfer: "A weekend, trip, career step, meeting, meal, study plan, or social invitation.",
    evidence: "The learner communicates a novel plan with an appropriate degree of commitment and enough detail to coordinate action.",
  },
  predictions_possibilities: {
    idea: "Prediction language expresses evidence, probability, uncertainty, and imagined outcomes rather than a single generic future.",
    notice: "Probability markers, modal strength, evidence-based versus speculative phrasing, and conditional relationships.",
    progression: "Make a likely prediction; qualify certainty; give evidence; compare possible outcomes under changing conditions.",
    confusions: "Treating possibility as certainty, literal modal transfer, mismatched conditional forms, and unsupported predictions.",
    transfer: "Weather, travel delays, decisions, technology, work outcomes, plans, or social situations.",
    evidence: "The learner independently expresses and justifies different degrees of possibility in fresh scenarios.",
  },
  sequence_events: {
    idea: "Sequencing makes temporal and causal relationships between events explicit for the listener.",
    notice: "Before/after/while/then/eventually relationships, clause order, reference time, and simultaneous versus consecutive events.",
    progression: "Order simple events; reverse clause order without changing meaning; add overlap; narrate a new multi-step event.",
    confusions: "Connector meaning reversed by clause order, tense inconsistency, overusing one connector, and confusing sequence with cause.",
    transfer: "A journey, recipe, workday, accident, instructions, historical account, or personal story.",
    evidence: "The learner organizes an unfamiliar event chain so temporal relationships remain clear even when the presentation order changes.",
  },
  describe_people_things: {
    idea: "A useful description selects distinguishing features for a listener's purpose rather than listing every visible property.",
    notice: "Adjective position and agreement, identifying versus evaluative detail, relative location, and natural feature grouping.",
    progression: "Identify one object; distinguish it from a similar one; describe an unseen person or thing; adapt detail to a practical purpose.",
    confusions: "English word order, agreement, vague adjectives, and descriptions that are grammatical but not identifying.",
    transfer: "Lost property, a person to meet, a product, a room, an image, or a recommendation.",
    evidence: "A listener could reliably identify or imagine a novel referent from the learner's independent description.",
  },
  compare_options: {
    idea: "Comparison organizes shared criteria, meaningful differences, and a conclusion appropriate to the decision.",
    notice: "Comparative and superlative structures, equality, reference points, exceptions, and criterion-specific language.",
    progression: "Compare one feature; add a second criterion; express a trade-off; recommend an option for a new need.",
    confusions: "Malformed comparatives, unclear reference, declaring 'better' without a criterion, and ignoring important trade-offs.",
    transfer: "Products, routes, neighborhoods, jobs, courses, meals, or travel options.",
    evidence: "The learner compares unfamiliar alternatives clearly and reaches a justified, context-sensitive conclusion.",
  },
  preferences_opinions: {
    idea: "An opinion becomes communicatively useful when its strength, basis, and openness to response are clear.",
    notice: "Preference structures, stance markers, reason-giving, softening, and register-appropriate certainty.",
    progression: "State a preference; give one concrete reason; qualify it; respond to a contrasting view; form a new opinion in context.",
    confusions: "Literal preference constructions, repetitive 'I think', unsupported claims, and accidental overstatement.",
    transfer: "Food, media, work, cities, habits, education, or a group decision.",
    evidence: "The learner independently states, supports, and adjusts an opinion during a fresh exchange.",
  },
  reasons_results: {
    idea: "Reason and result language makes the direction of causality visible: why something happened and what followed.",
    notice: "Because/so/due-to/therefore distinctions, clause structure, register, and direct versus contributing causes.",
    progression: "Give one reason; state one result; reverse the framing; connect a short causal chain; explain a new outcome.",
    confusions: "Reversing cause and consequence, connector duplication, fragments after conjunctions, and treating chronology as causality.",
    transfer: "A delay, decision, problem, success, health effect, purchase, or workplace change.",
    evidence: "The learner explains an unfamiliar causal relationship clearly using more than one natural framing.",
  },
  location_direction: {
    idea: "Spatial language builds a shared mental map from reference points, movement, and orientation.",
    notice: "Static versus directional prepositions, landmarks, relative position, path verbs, and perspective.",
    progression: "Locate one thing; relate two positions; give a short route; repair a misunderstanding; guide through an unfamiliar map.",
    confusions: "Static/dynamic preposition transfer, left/right perspective, missing landmarks, and instructions too vague to follow.",
    transfer: "A street route, building, room, transit station, object location, or meeting point.",
    evidence: "Another person could locate or reach a novel destination by following the learner's independent language.",
  },
  conditions_tradeoffs: {
    idea: "Conditional language connects a circumstance to its consequence and helps weigh what is gained or lost.",
    notice: "Real, possible, and unreal conditions; consequence strength; unless/provided-that equivalents; and trade-off framing.",
    progression: "State a real dependency; compare outcomes; introduce an exception; reason through a hypothetical decision.",
    confusions: "Mismatched conditional forms, unclear dependency direction, treating a preference as a condition, and hiding the actual trade-off.",
    transfer: "Travel, work, purchases, housing, relationships, planning, or policy choices.",
    evidence: "The learner independently reasons through a new conditional choice while keeping dependencies and trade-offs clear.",
  },
  ask_questions: {
    idea: "A good question makes the desired information and conversational next step clear while fitting the social situation.",
    notice: "Question word order, intonation, question words, open versus closed scope, and useful follow-ups.",
    progression: "Form a clear information question; contrast yes/no and open questions; ask a relevant follow-up; navigate a short inquiry.",
    confusions: "Statement word order carried over inappropriately, wrong question word, over-formality, and disconnected follow-ups.",
    transfer: "Getting information, meeting someone, shopping, an interview, travel, or asking for advice.",
    evidence: "The learner independently obtains specific information through natural initial and follow-up questions in a fresh situation.",
  },
  clarify_repeat: {
    idea: "Conversation repair is a normal interactive skill: signal the problem precisely, request the needed help, and verify the repair.",
    notice: "Ways to request repetition, slower speech, rephrasing, spelling, or confirmation without abandoning the exchange.",
    progression: "Ask for repetition; identify the missed element; request a different kind of support; confirm the repaired understanding.",
    confusions: "Generic 'I don't understand', apologizing excessively, pretending to understand, and repeating the same failed request.",
    transfer: "A noisy shop, phone call, unfamiliar accent, instructions, name, number, or technical explanation.",
    evidence: "The learner successfully repairs different kinds of misunderstanding and resumes the interaction independently.",
  },
  confirm_understanding: {
    idea: "Confirmation externalizes a tentative interpretation so both speakers can catch errors before acting.",
    notice: "Natural echo questions, paraphrase, detail checks, and the difference between confirming facts and merely saying yes.",
    progression: "Confirm one detail; paraphrase an instruction; isolate conflicting information; close with a shared final understanding.",
    confusions: "Mechanical repetition, leading confirmation, vague 'okay', and failing to update after correction.",
    transfer: "An order, appointment, direction, task, price, deadline, or personal detail.",
    evidence: "The learner independently detects ambiguity, checks the right detail, and arrives at an accurate shared understanding.",
  },
  names_spelling_details: {
    idea: "Personal-detail exchange requires accuracy, privacy awareness, conventional formatting, and efficient repair.",
    notice: "Alphabet naming, spelling conventions, address order, capitalization, special characters, and confirmation chunks.",
    progression: "Spell a short name; exchange one detail; handle an unfamiliar form; repair a misheard or mistyped detail.",
    confusions: "Letter-name interference, address-order transfer, similar sounds, and giving sensitive detail without confirming the request.",
    transfer: "A reservation, registration, delivery, phone call, email address, or official form.",
    evidence: "The learner exchanges and corrects unfamiliar personal details accurately through spoken interaction.",
  },
  requests_refusals: {
    idea: "Requests and refusals balance clarity, entitlement, relationship, burden, and face-saving.",
    notice: "Directness levels, modal or conditional forms, softeners, reasons, alternatives, and register.",
    progression: "Make a small request; adjust formality; refuse with an appropriate reason; negotiate an alternative under pressure.",
    confusions: "Literal politeness transfer, accidental commands, excessive apology, vague refusal, and agreement when the learner means no.",
    transfer: "Work, home, a shop, hospitality, borrowing, scheduling, or setting a boundary.",
    evidence: "The learner makes and refuses novel requests clearly while adapting tone to different relationships and stakes.",
  },
  agree_disagree: {
    idea: "Agreement is graduated: speakers can align, qualify, challenge a premise, or disagree while preserving the relationship.",
    notice: "Partial agreement, hedging, contrast markers, reason-giving, turn-taking, and register.",
    progression: "Agree naturally; add a qualification; disagree with one reason; respond to pushback in a fresh discussion.",
    confusions: "Binary yes/no responses, translated hedges, accidental harshness, and disagreeing with a point the other person did not make.",
    transfer: "A plan, meeting, recommendation, debate, friendship, or service problem.",
    evidence: "The learner independently maintains a coherent, appropriately toned position through a novel disagreement.",
  },
  tell_story: {
    idea: "A short story creates orientation, a meaningful change, and an outcome rather than merely listing events.",
    notice: "Who/where/when setup, event selection, temporal links, foreground/background, and a clear point.",
    progression: "Tell a three-beat event; add necessary context; create a turn; retell a fresh story with less scaffolding.",
    confusions: "Chronological lists without a point, tense drift, excessive setup, unclear pronouns, and missing outcome.",
    transfer: "A surprise, mistake, trip, childhood memory, work incident, or funny encounter.",
    evidence: "A listener can follow and retell the essential arc of the learner's independent novel story.",
  },
  explain_process: {
    idea: "A process explanation gives an audience the right steps, dependencies, and reasons at the moment they need them.",
    notice: "Sequence markers, imperative or impersonal forms, prerequisites, branching, and audience assumptions.",
    progression: "Explain a familiar three-step process; add prerequisites; handle an exception; adapt a new explanation to a specific listener.",
    confusions: "Missing steps, unexplained jargon, chronology without dependency, inconsistent grammatical framing, and no check for understanding.",
    transfer: "A recipe, app workflow, administrative task, repair, exercise, or work procedure.",
    evidence: "Another person could successfully perform an unfamiliar process from the learner's independent explanation.",
  },
  summarize: {
    idea: "A summary preserves the central meaning and necessary relationships while discarding detail that does not serve the listener.",
    notice: "Main claim, essential actors and events, causal structure, stance, and audience relevance.",
    progression: "Identify the point; compress one paragraph; distinguish essential from interesting detail; summarize new material for a purpose.",
    confusions: "Retelling everything, deleting the causal link, copying source wording, adding an opinion, and losing who did what.",
    transfer: "An article, conversation, meeting, film, story, instruction, or problem report.",
    evidence: "The learner independently produces a concise, accurate summary of unfamiliar material for a stated listener need.",
  },
  give_instructions: {
    idea: "Instructions convert a desired outcome into ordered, actionable language with constraints and checks.",
    notice: "Command forms, sequence, warnings, reference clarity, optional versus required actions, and confirmation.",
    progression: "Give a short command sequence; add a condition and warning; repair a misunderstood step; instruct a new task coherently.",
    confusions: "Ambiguous pronouns, skipped prerequisites, register mismatch, unordered steps, and statements that do not clearly direct action.",
    transfer: "Directions, cooking, device use, safety, work tasks, or helping someone complete a form.",
    evidence: "A listener could complete an unfamiliar task correctly from the learner's independent instructions.",
  },
  hypothetical_situations: {
    idea: "Hypothetical language creates a coherent imagined world and keeps its distance from present or past reality clear.",
    notice: "Degrees of unreality, conditional form relationships, consequence framing, wishes, and counterfactual time reference.",
    progression: "Imagine a possible change; explore its consequence; move to an unreal present; reflect on an unreal past in a new scenario.",
    confusions: "Form mismatches, losing the imagined frame, confusing prediction with counterfactual, and mechanically translating English conditionals.",
    transfer: "Advice, planning, ethics, missed opportunities, creative scenarios, work decisions, or travel contingencies.",
    evidence: "The learner independently sustains and reasons within novel possible and counterfactual situations without collapsing the time frame.",
  },
};

const customBrief = (target: LearningTarget): GuidedLearningTeachingBrief => ({
  idea: `The learner wants a usable capability around “${target.label}”; infer the communicative job behind those words before teaching forms.`,
  notice: "The smallest language distinction or convention that materially improves that real-world capability.",
  progression: "Diagnose with a representative attempt; establish one useful pattern; retrieve it with fading support; then vary the situation rather than drilling one wording.",
  confusions: "The request may hide several skills. Do not silently choose a broad curriculum; clarify briefly when the intended use is genuinely ambiguous.",
  transfer: "Choose realistic situations implied by the learner's wording and profile, then move to a meaningfully different situation.",
  evidence: "The learner independently accomplishes the intended communicative job in more than one plausible context.",
});

export function teachingBriefFor(target: LearningTarget) {
  return briefs[target.id] ?? customBrief(target);
}

export function hasTeachingBrief(targetId: string) {
  return Object.hasOwn(briefs, targetId);
}

export function formatTeachingBrief(target: LearningTarget) {
  const brief = teachingBriefFor(target);
  return `TEACHING BRIEF
Underlying idea: ${brief.idea}
What to help the learner notice: ${brief.notice}
Useful progression: ${brief.progression}
Likely confusions: ${brief.confusions}
Transfer situations: ${brief.transfer}
Credible evidence: ${brief.evidence}`;
}
