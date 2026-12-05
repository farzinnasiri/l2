import type { Doc } from '@backend/_generated/dataModel';
import type { SituationBucketSeed, SituationSeed } from '@backend/domains/roleplay/surprise_situations';

export type RoleplayChannel = NonNullable<Doc<'roleplaySessions'>['channel']>;
export type RoleplayExerciseRef = Doc<'roleplaySessions'>['exerciseRef'];
type RoleplaySituation = SituationSeed & { channel?: RoleplayChannel };

export const roleplaySituations: readonly (Omit<SituationBucketSeed, 'scenes'> & { scenes: RoleplaySituation[] })[] = [
  {
    id: "errand",
    label: "Errand",
    scenes: [
      { id: "wrong_counter", title: "Wrong Line", seed: "Get to the right desk without losing your spot after waiting in the wrong line." },
      { id: "return_item", title: "Product Return", seed: "Explain a defect and navigate the store policy without sounding confused or hostile." },
      { id: "closed_service", title: "Beat the Clock", seed: "Get one crucial answer before the shutters go down and the staff sends you away." },
      { id: "ask_availability", title: "In Stock?", seed: "Find out if they have your item or a valid alternative before you waste the trip." },
      { id: "repair_pickup", title: "The Delay", seed: "Push back when your item is not ready when promised and lock in a new pickup time." },
      { id: "payment_problem", title: "Card Declined", seed: "Calmly handle a terminal error and offer another payment method while the line waits." },
    ],
  },
  {
    id: "food",
    label: "Food",
    scenes: [
      { id: "espresso_followup", title: "Espresso at the counter", seed: "Order an espresso, answer a short follow-up about how you’d like it, and ask what you owe." },
      { id: "phone_table", title: "Phone table reservation", channel: "call", seed: "Reserve a table for two. Ask what times are free, then give your name and confirm the time." },
      { id: "menu_water", title: "Ask for the menu and water", seed: "Ask to see the menu, order still or sparkling water, and answer whether you’d like anything else." },
      { id: "busy_counter", title: "Pivot Order", seed: "Your first choice is sold out; pick a fast alternative under counter pressure." },
      { id: "market_price", title: "The Haggler", seed: "Ask about freshness, haggle on quantity, and ask for a taste without annoying the seller." },
      { id: "wrong_order", title: "Not My Dish", seed: "Politely send a plate back to the kitchen without sounding rude or entitled." },
      { id: "diet_request", title: "Allergy Check", seed: "Grill the waiter about hidden ingredients you cannot eat and confirm what is safe." },
      { id: "split_bill", title: "Math at the Table", seed: "Coordinate a complex bill split with a busy waiter and impatient friends." },
      { id: "table_wait", title: "Get on the List", seed: "Negotiate a long wait time, leave your name, and understand when to come back." },
    ],
  },
  {
    id: "work",
    label: "Work",
    scenes: [
      { id: "lunch_table", title: "Watercooler Talk", seed: "Seamlessly jump into a fast-moving weekend chat with colleagues at lunch." },
      { id: "ask_clarification", title: "Clarify Chaos", seed: "Get a vague manager to give you concrete instructions before you start the wrong task." },
      { id: "polite_disagree", title: "Diplomatic Pushback", seed: "Shoot down an idea in a meeting without making an enemy." },
      { id: "late_deadline", title: "Buying Time", seed: "Deliver the bad news that a project is late and offer a realistic alternative." },
      { id: "ask_feedback", title: "The Review", seed: "Prompt your manager for constructive, actionable criticism instead of vague praise." },
      { id: "tech_issue", title: "IT Support", seed: "Explain a complex software glitch to tech support clearly enough to get help." },
    ],
  },
  {
    id: "social",
    label: "Social",
    scenes: [
      { id: "morning_text", title: "Text a friend about your morning", channel: "text_messages", seed: "Tell a friend how your morning is going, ask about theirs, and reply to a suggestion to meet later." },
      { id: "new_group", title: "Breaking Ice", seed: "Navigate a dinner with strangers and laugh off a joke you missed." },
      { id: "small_talk", title: "Elevator Pitch", seed: "Keep a casual conversation alive with a neighbor in a confined space." },
      { id: "missed_joke", title: "Faking It?", seed: "Smoothly recover when everyone laughs except you and you missed the point." },
      { id: "join_plans", title: "The Invite", seed: "Ask to tag along on weekend plans without sounding desperate or intrusive." },
      { id: "host_gift", title: "Arriving Well", seed: "Hand over a host gift and open the night with natural warmth." },
      { id: "leave_early", title: "The Ghost", seed: "Slip out of a party early with a clean, polite excuse." },
    ],
  },
  {
    id: "dating",
    label: "Dating",
    scenes: [
      { id: "first_date", title: "Vibe Check", seed: "Keep it warm, catch subtle hints, and smooth over awkward pauses." },
      { id: "ask_out", title: "The Move", seed: "Pitch a casual hang-out clearly without over-complicating it." },
      { id: "polite_exit", title: "Eject Button", seed: "Wrap up a bad date early without hurting their feelings." },
      { id: "confirm_plans", title: "Lock It In", seed: "Text out a final time and place while keeping the energy good." },
      { id: "compliment", title: "Sincere Praise", seed: "Drop a natural, non-creepy compliment that feels earned." },
      { id: "mixed_signal", title: "Read the Room", seed: "Clarify an ambiguous comment without killing the romance." },
    ],
  },
  {
    id: "travel",
    label: "Travel",
    scenes: [
      { id: "delayed_flight", title: "Stranded", seed: "Battle an airline agent for baggage updates and meal vouchers after a delay." },
      { id: "lost_way", title: "Rapid Fire", seed: "Ask a local for help and decode their lightning-fast response." },
      { id: "hotel_problem", title: "Wrong Room", seed: "Fix a booking mix-up at the front desk when they cannot find your name." },
      { id: "train_platform", title: "Gate Change", seed: "Panic-check a sudden platform announcement with station staff." },
      { id: "taxi_route", title: "The Scenic Route", seed: "Correct a driver who seems to be taking the long way around." },
      { id: "lost_bag", title: "Carousel Empty", seed: "File a claim for a missing suitcase with specific details." },
    ],
  },
  {
    id: "housing",
    label: "Housing",
    scenes: [
      { id: "landlord_call", title: "The Leak", seed: "Get an impatient landlord to commit to an urgent repair time." },
      { id: "neighbor_noise", title: "Keep It Down", seed: "Ask a neighbor to kill the music without starting a hallway war." },
      { id: "view_apartment", title: "The Interrogation", seed: "Grill an agent on hidden fees, utilities, and deposit paperwork." },
      { id: "utility_bill", title: "Overcharged", seed: "Dispute a confusing bill over the phone and find the true total." },
      { id: "roommate_rules", title: "Chore War", seed: "Confront a roommate about cleaning schedules and shared bills." },
      { id: "maintenance_visit", title: "The Window", seed: "Negotiate a tight arrival window with a building manager." },
    ],
  },
  {
    id: "health",
    label: "Health",
    scenes: [
      { id: "pharmacy_quick_question", title: "A quick pharmacy question", seed: "Ask whether the pharmacy has plasters, say which size you need, and check the price." },
      { id: "doctor_visit", title: "The Diagnosis", seed: "Explain exactly what is wrong and clarify the dosage instructions." },
      { id: "pharmacy", title: "Over the Counter", seed: "Describe a minor ailment and get the right self-care product." },
      { id: "appointment", title: "Calendar Slot", seed: "Find an opening with a fully booked medical receptionist." },
      { id: "explain_pain", title: "Scale of 1-10", seed: "Describe the type, duration, and severity of physical pain." },
      { id: "insurance_card", title: "Check-In", seed: "Figure out which card the receptionist actually wants from you." },
      { id: "side_effects", title: "The Warning", seed: "Ask a pharmacist what to avoid when taking a new prescription." },
    ],
  },
  {
    id: "bureaucracy",
    label: "Bureaucracy",
    scenes: [
      { id: "form_mistake", title: "Typo at the Desk", seed: "Find out how to fix an error on an official document without being sent in circles." },
      { id: "missing_document", title: "Come Back Tomorrow", seed: "Find out exactly what paper you forgot to bring to the office." },
      { id: "number_called", title: "Next Up", seed: "Figure out which specific window to go to in a chaotic waiting room." },
      { id: "reschedule_visit", title: "Missed Slot", seed: "Deal with the fallout of missing a strict government appointment." },
      { id: "address_change", title: "Paper Trail", seed: "Register your new address and confirm the required proofs." },
      { id: "permit_question", title: "Red Tape", seed: "Deconstruct a complex application process with a desk agent." },
    ],
  },
  {
    id: "conflict",
    label: "Conflict",
    scenes: [
      { id: "misunderstanding", title: "Clear the Air", seed: "Smoothly correct someone who completely misread your intent." },
      { id: "complaint", title: "Formal Protest", seed: "Complain about a terrible service experience while staying professional." },
      { id: "say_no", title: "Hard Boundary", seed: "Turn down an aggressive request without burning the bridge." },
      { id: "wrong_charge", title: "Check the Math", seed: "Challenge an incorrect line item on your bill calmly." },
      { id: "set_boundary", title: "Pushing Back", seed: "Hold your ground against someone who refuses to take no for an answer." },
      { id: "late_friend", title: "Pattern Behavior", seed: "Tell a chronically late friend that you are tired of waiting." },
    ],
  },
];
