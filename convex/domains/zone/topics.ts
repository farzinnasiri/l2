
export type ZoneHour = "morning" | "midday" | "afternoon" | "evening" | "late";

const at = (hours: number, minutes = 0) => hours * 60 + minutes;

export function hourOf(localMinute: number): ZoneHour {
  if (localMinute >= at(22, 30) || localMinute < at(5)) return "late";
  if (localMinute < at(11)) return "morning";
  if (localMinute < at(14, 30)) return "midday";
  if (localMinute < at(18)) return "afternoon";
  return "evening";
}

const FOR_THE_HOUR: Record<ZoneHour, string[]> = {
  morning: ["how they slept", "coffee, tea or nothing at all", "breakfast, sweet or savoury", "what is on their plate today", "the weather where they are", "a small thing they are looking forward to", "their morning routine"],
  midday: ["what they are having for lunch, or wish they were", "what they cook when they are short of time", "how the morning went", "a favourite place to eat", "how they switch off on a break", "something they would rather be doing right now"],
  afternoon: ["how the day is going", "the afternoon slump and snacks", "music they have had on lately", "something that made them smile today", "plans for tonight"],
  evening: ["how the day went", "what is for dinner", "what they would order at an aperitivo", "a show or film they are into", "plans for the weekend", "a small win from today"],
  late: ["what they are doing before bed", "a show or video they are watching lately", "late-night snacks, yes or no", "the best part of their day", "a song stuck in their head", "something they want to do tomorrow"],
};

const ANY_TIME = [
  "a place they would love to visit", "the last thing that made them laugh", "a food they could eat every day", "something they are getting into lately",
  "an app they use too much", "a small habit of theirs", "the best thing they bought recently", "a city they know well", "a film they would watch again",
  "the season they like best", "sport, watching or playing", "a hobby they would like to start", "a snack or game from when they were a kid",
  "what they can cook well", "their ideal weekend", "cats, dogs or neither", "going out or staying in", "a song that always lifts their mood",
  "books or podcasts lately", "a small luxury they love", "being a morning or a night person", "the best trip they have taken", "a skill they wish they had",
  "something they are proud of this month", "games, on a board, a screen or none", "a perfect rainy day", "a perfect breakfast", "the sea or the mountains",
  "how they relax", "a show everyone loves that they never watched", "their favourite time of year to travel", "a gadget they could not live without",
  "what they would do with one extra free day", "an object at home they love", "their favourite room at home", "a small vice of theirs",
  "how they save money on everyday things", "a dish from their childhood", "what they miss when they are away from home", "small superstitions and lucky charms",
  "a series they would recommend", "the one thing they would take to a desert island", "their style and favourite colours", "how much they talk with their hands",
  "small talk with strangers in a queue or a lift", "who makes them laugh the most", "the first thing they would change about where they live", "city or countryside",
  "a gift they loved getting", "a stereotype about their country, true or false",
];

/** The moves where L2 tells something true about everyday life where the language is spoken. The writer gets a few real facts with them. */
export const TRUE_OPENING = "tell them something true and a bit surprising about it from everyday life where the language is spoken, and ask what they make of it";
export const TRUE_THING = "don't ask anything this time: tell them something true and a bit surprising about it from everyday life where the language is spoken, and the replies are their reactions to it";

/** How L2 can open a topic. One is picked at random each time, so the same topic never opens the same way twice in a row. */
export const TOPIC_OPENINGS = [
  "ask them to pick between two concrete options, and say which one you would pick",
  "start with a small, slightly bold opinion of yours about it and ask if they agree",
  "ask about the last time they did or saw something to do with it",
  "ask a playful would-you-rather about it",
  "ask them for a recommendation",
  "ask about their favourite one",
  "ask about a small habit of theirs around it",
  "make a light guess about them and ask if you are right",
  "own up to a small preference of yours and ask about theirs",
  "ask what they would never pick, related to it",
  TRUE_OPENING,
];

/** How L2 can carry a topic on. One is picked at random for each message; some say something instead of asking. */
export const TOPIC_MOVES = [
  "don't ask anything this time: share a take of your own on what they said, and the replies are what they'd text back to it",
  TRUE_THING,
  "ask the natural follow-up to what they just said",
  "give your own take on what they said, then ask one small thing",
  "tease them lightly about their answer, then ask something",
  "ask why, or how, about their answer",
  "pick up one detail of their answer and ask about it",
  "agree or disagree with them a little, with a reason, and ask what they think",
];

const TOPICS_PER_SESSION = 5;

export function shuffled<T>(items: readonly T[], random: () => number) {
  const out = [...items];
  for (let index = out.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [out[index], out[swap]] = [out[swap]!, out[index]!];
  }
  return out;
}

export function pick<T>(items: readonly T[], random: () => number = Math.random) {
  return items[Math.floor(random() * items.length)]!;
}

/** A session's topics: one for the hour, then a random mix of the learner's interests and everyday subjects, avoiding recent ones. */
export function topicDeck(input: { hour: ZoneHour; interests: string[]; recent: string[]; random?: () => number }) {
  const random = input.random ?? Math.random;
  const fresh = (topics: string[]) => topics.filter((topic) => !input.recent.includes(topic));
  const hour = fresh(FOR_THE_HOUR[input.hour]);
  const opener = pick(hour.length ? hour : FOR_THE_HOUR[input.hour], random);
  const rest = shuffled(fresh([...ANY_TIME, ...input.interests.map((interest) => `their interest in ${interest}`)]), random)
    .filter((topic) => topic !== opener);
  return [opener, ...rest].slice(0, TOPICS_PER_SESSION);
}

export function topicAt(topics: string[], index: number) {
  return topics.length ? topics[index % topics.length]! : "whatever comes up";
}
