export type SituationSeed = {
  id: string;
  title: string;
  seed: string;
};

export type SituationBucketSeed = {
  id: string;
  label: string;
  scenes: SituationSeed[];
};

export type SituationVariation = {
  timing: string;
  socialContext: string;
  friction: string;
};

export type SurpriseSituation = {
  bucket: SituationBucketSeed;
  scene: SituationSeed;
  variation: SituationVariation;
};

export const ROLEPLAY_PLANNING_BUCKETS: SituationBucketSeed[] = [
  {
    id: "money",
    label: "Money",
    scenes: [
      { id: "cash_withdrawal", title: "Cash Machine", seed: "Get help when an ATM keeps your card after a failed withdrawal." },
      { id: "bank_transfer", title: "Transfer Trouble", seed: "Clarify a delayed bank transfer and give the exact details needed to trace it." },
      { id: "shared_expense", title: "Paying Back", seed: "Settle an awkward shared expense with a friend without making the exchange tense." },
      { id: "subscription", title: "Unexpected Renewal", seed: "Cancel a service renewal and ask what will happen to a charge already taken." },
      { id: "exchange_rate", title: "Wrong Rate", seed: "Question an unexpected exchange rate at a counter and decide whether to proceed." },
      { id: "receipt_request", title: "Need a Receipt", seed: "Ask a rushed seller for the right receipt after the payment is complete." },
    ],
  },
  {
    id: "education",
    label: "Education",
    scenes: [
      { id: "missed_class", title: "Missed Class", seed: "Ask a classmate what you missed and work out the next deadline." },
      { id: "office_hours", title: "Office Hours", seed: "Explain where you are stuck and ask a teacher for a useful next step." },
      { id: "group_project", title: "Group Project", seed: "Reset responsibilities when one group member has not delivered their part." },
      { id: "library_hold", title: "Reserved Book", seed: "Ask a librarian why a reserved item is unavailable and what your options are." },
      { id: "exam_change", title: "Exam Change", seed: "Confirm a last-minute room or time change before you go to the wrong place." },
      { id: "course_choice", title: "Course Choice", seed: "Compare two course options with an advisor and make a clear decision." },
    ],
  },
  {
    id: "technology",
    label: "Technology",
    scenes: [
      { id: "account_locked", title: "Locked Out", seed: "Recover access to an account when the verification code is going to the wrong place." },
      { id: "device_repair", title: "Device Repair", seed: "Describe an intermittent device problem clearly enough for a repair technician to reproduce it." },
      { id: "internet_outage", title: "No Connection", seed: "Report an internet outage to support while explaining what you have already tried." },
      { id: "delivery_code", title: "Pickup Code", seed: "Resolve a parcel locker problem when the delivery code does not work." },
      { id: "app_settings", title: "Wrong Setting", seed: "Ask for help changing a confusing privacy or notification setting." },
      { id: "lost_file", title: "Where Is It?", seed: "Find a missing shared file after a colleague says they already sent it." },
    ],
  },
  {
    id: "family",
    label: "Family",
    scenes: [
      { id: "visit_plan", title: "Making Plans", seed: "Coordinate a family visit when everyone has a different availability." },
      { id: "favor_request", title: "A Small Favor", seed: "Ask a relative for help with a practical task without assuming they are free." },
      { id: "miscommunication", title: "Mixed Message", seed: "Clear up a family misunderstanding after two people took the same message differently." },
      { id: "gift_decision", title: "What Should We Get?", seed: "Decide on a shared gift while balancing different budgets and opinions." },
      { id: "pickup_change", title: "Change of Plan", seed: "Tell a family member that a pickup arrangement has changed at short notice." },
      { id: "shared_task", title: "Who Does What?", seed: "Divide a household task fairly when someone feels they are doing too much." },
    ],
  },
  {
    id: "services",
    label: "Services",
    scenes: [
      { id: "haircut_request", title: "Specific Cut", seed: "Explain the haircut you want and correct a misunderstanding before it starts." },
      { id: "laundry_issue", title: "Laundry Mix-Up", seed: "Find out why an item was damaged or missing after a laundry service." },
      { id: "booking_change", title: "Move the Booking", seed: "Change a service appointment without losing your deposit or preferred time." },
      { id: "repair_quote", title: "Repair Quote", seed: "Compare a repair estimate with what was originally promised and ask the right questions." },
      { id: "gym_membership", title: "Membership Pause", seed: "Pause or cancel a membership when the staff offers a confusing alternative." },
      { id: "cleaning_request", title: "Specific Request", seed: "Give clear instructions to a service worker about a delicate item or restricted area." },
    ],
  },
  {
    id: "events",
    label: "Events",
    scenes: [
      { id: "ticket_problem", title: "Ticket Problem", seed: "Resolve a ticket issue at the entrance when the name on the booking is wrong." },
      { id: "find_seat", title: "Find Your Seat", seed: "Ask an usher for help after someone is already sitting in your assigned seat." },
      { id: "meetup_spot", title: "Where Are You?", seed: "Find friends in a crowded venue using landmarks and partial directions." },
      { id: "coat_check", title: "Coat Check", seed: "Recover an item from coat check when you have lost the claim ticket." },
      { id: "schedule_change", title: "Schedule Change", seed: "Understand a programme change and decide whether the event is still worth attending." },
      { id: "guest_list", title: "Not on the List", seed: "Handle a guest-list mix-up politely while a busy organiser checks the details." },
    ],
  },
  {
    id: "culture",
    label: "Culture",
    scenes: [
      { id: "museum_entry", title: "Museum Entry", seed: "Ask what is included in an exhibition ticket and whether photography is allowed." },
      { id: "tour_question", title: "Tour Question", seed: "Join a guided tour late and ask for the key context without holding everyone up." },
      { id: "bookshop_order", title: "Bookshop Order", seed: "Order a book that is unavailable and confirm the edition you actually need." },
      { id: "gallery_piece", title: "Gallery Piece", seed: "Ask a gallery worker about an artwork without sounding like you already understand it." },
      { id: "cinema_subtitles", title: "Subtitles", seed: "Check whether a film screening has the right subtitles before buying a ticket." },
      { id: "workshop_arrival", title: "Workshop Arrival", seed: "Arrive late to a small workshop and ask how to join without disrupting it." },
    ],
  },
  {
    id: "outdoors",
    label: "Outdoors",
    scenes: [
      { id: "weather_shift", title: "Weather Turn", seed: "Change an outdoor plan when the weather turns and the group needs a quick decision." },
      { id: "trail_direction", title: "Which Trail?", seed: "Check a trail direction with a local after a sign has become unclear." },
      { id: "rental_equipment", title: "Rental Gear", seed: "Explain what equipment you need and ask what is included in the rental price." },
      { id: "park_rule", title: "Park Rule", seed: "Clarify a local rule after a ranger tells you something is not allowed." },
      { id: "bike_problem", title: "Bike Problem", seed: "Get help with a bike rental when a brake or gear starts behaving strangely." },
      { id: "meeting_point", title: "Meeting Point", seed: "Coordinate a meeting point outdoors when landmarks are confusing and phones have poor signal." },
    ],
  },
  {
    id: "logistics",
    label: "Logistics",
    scenes: [
      { id: "wrong_address", title: "Wrong Address", seed: "Correct a delivery address after the driver is already nearby." },
      { id: "storage_access", title: "Storage Access", seed: "Get access to a storage unit when your code or key is not working." },
      { id: "moving_van", title: "Moving Van", seed: "Coordinate a moving pickup when the driver cannot park where expected." },
      { id: "package_return", title: "Return Label", seed: "Ask how to return a package when the label instructions do not match the counter." },
      { id: "lost_item", title: "Lost Item", seed: "Report a lost item with enough detail for staff to check the right place." },
      { id: "access_pass", title: "Access Pass", seed: "Replace a building or transport pass that stopped working unexpectedly." },
    ],
  },
  {
    id: "daily_life",
    label: "Daily Life",
    scenes: [
      { id: "pet_sitting", title: "Pet Sitting", seed: "Leave clear care instructions for a pet sitter and handle one awkward request." },
      { id: "local_class", title: "Local Class", seed: "Ask whether you can try a local class once before committing to a membership." },
      { id: "neighborhood_help", title: "Need a Hand", seed: "Ask a neighbour for a practical favour while making it easy for them to decline." },
      { id: "donation_dropoff", title: "Drop-Off", seed: "Find out what a donation centre can accept after you have carried items across town." },
      { id: "community_board", title: "Community Board", seed: "Reply to a local listing and confirm the important details before you travel there." },
      { id: "lost_keys", title: "Lost Keys", seed: "Ask a building manager what to do after losing your keys outside normal hours." },
    ],
  },
];

const timingVariations = [
  "It is just before a fixed cutoff, so the pace is quicker than usual.",
  "It is an off-peak moment, but one small detail suddenly matters.",
  "It happens just after another plan has changed, so the participant needs a clear answer now.",
  "It is the first time the participant has dealt with this place or process.",
];

const socialVariations = [
  "The participant is handling it for themself and needs to sound appropriately direct.",
  "A friend or colleague is waiting on the outcome, adding a little pressure.",
  "The participant promised someone else they would sort it out, so they need to confirm details carefully.",
  "The other person is helpful but has limited time, so the participant needs to be concise.",
];

const frictionVariations = [
  "The other person starts with one incorrect assumption that the participant must repair politely.",
  "One important detail is missing or does not match, creating a practical obstacle.",
  "The participant has a reasonable constraint that changes which option will work.",
  "A small interruption or competing request makes the conversation less straightforward.",
];

const planningBucketIdsByInterestArea: Record<string, readonly string[]> = {
  food_dining: ["services", "events", "daily_life"],
  work_office: ["technology", "logistics", "education", "services"],
  tech_software: ["technology", "logistics"],
  social_life: ["family", "events", "daily_life", "culture"],
  travel_nav: ["logistics", "outdoors", "services", "events"],
  news_events: ["culture", "education", "events"],
  psychology: ["family", "education", "daily_life"],
  history: ["culture", "education", "events"],
  philosophy: ["culture", "education", "family"],
  science: ["technology", "education", "outdoors", "culture"],
};

function stableIndex(seed: string, length: number) {
  let hash = 2166136261;
  for (const character of seed) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % length;
}

function pickOne<T>(items: readonly T[], seed?: string): T {
  const index = seed === undefined
    ? Math.floor(Math.random() * items.length)
    : stableIndex(seed, items.length);
  const item = items[index];
  if (item === undefined) throw new Error("Cannot choose from an empty roleplay catalog.");
  return item;
}

export function pickSituationVariation(seed?: string): SituationVariation {
  return {
    timing: pickOne(timingVariations, seed === undefined ? undefined : `${seed}:timing`),
    socialContext: pickOne(socialVariations, seed === undefined ? undefined : `${seed}:social`),
    friction: pickOne(frictionVariations, seed === undefined ? undefined : `${seed}:friction`),
  };
}

export function pickSurpriseSituation(visibleBuckets: readonly SituationBucketSeed[]): SurpriseSituation {
  const bucket = pickOne([...visibleBuckets, ...ROLEPLAY_PLANNING_BUCKETS]);
  return {
    bucket,
    scene: pickOne(bucket.scenes),
    variation: pickSituationVariation(),
  };
}

export function planRoleplaySituation(input: {
  seed: string;
  interestAreaIds: readonly string[];
  excludedKeys?: readonly string[];
}) {
  const preferredBucketIds = new Set(
    input.interestAreaIds.flatMap((interestAreaId) => planningBucketIdsByInterestArea[interestAreaId] ?? []),
  );
  const preferredBuckets = ROLEPLAY_PLANNING_BUCKETS.filter((bucket) => preferredBucketIds.has(bucket.id));
  const eligibleBuckets = preferredBuckets.length > 0 ? preferredBuckets : ROLEPLAY_PLANNING_BUCKETS;
  const situations = eligibleBuckets.flatMap((bucket) =>
    bucket.scenes.map((scene) => ({ bucket, scene, key: `${bucket.id}_${scene.id}` })),
  );
  const excludedKeys = new Set(input.excludedKeys ?? []);
  const freshSituations = situations.filter((situation) => !excludedKeys.has(situation.key));
  const { bucket, scene, key } = pickOne(
    freshSituations.length > 0 ? freshSituations : situations,
    `${input.seed}:situation`,
  );
  const variation = pickSituationVariation(`${input.seed}:${bucket.id}:${scene.id}`);

  return {
    key,
    title: scene.title,
    detail: scene.seed,
    situation: [scene.seed, variation.timing, variation.socialContext, variation.friction].join(" "),
  };
}
