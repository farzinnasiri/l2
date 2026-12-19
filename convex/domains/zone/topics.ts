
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
  morning: ["how they slept", "coffee, tea or nothing at all", "what is on their plate today", "the weather where they are", "a small thing they are looking forward to", "their morning routine"],
  midday: ["what they are having for lunch, or wish they were", "how the morning went", "a favourite place to eat", "how they switch off on a break", "something they would rather be doing right now"],
  afternoon: ["how the day is going", "the afternoon slump and snacks", "music they have had on lately", "something that made them smile today", "plans for tonight"],
  evening: ["how the day went", "what is for dinner", "a show or film they are into", "plans for the weekend", "a small win from today"],
  late: ["what is keeping them up tonight", "a show or video they are watching lately", "late-night snacks, yes or no", "the best part of their day", "a song stuck in their head", "something they want to do tomorrow"],
};

const ANY_TIME = [
  "a place they would love to visit", "the last thing that made them laugh", "a food they could eat every day", "something they are getting into lately",
  "an app they use too much", "a small habit of theirs", "the best thing they bought recently", "a city they know well", "a film they would watch again",
  "the season they like best", "sport, watching or playing", "a hobby they would like to start", "a snack or game from when they were a kid",
  "what they can cook well", "their ideal weekend", "cats, dogs or neither", "going out or staying in", "a song that always lifts their mood",
  "books or podcasts lately", "a small luxury they love", "being a morning or a night person", "the best trip they have taken", "a skill they wish they had",
  "something they are proud of this month", "games, on a board, a screen or none", "a perfect rainy day", "a perfect breakfast", "the sea or the mountains",
  "how they relax", "a show everyone loves that they never watched", "their favourite time of year to travel", "a gadget they could not live without",
];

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
];

/** How L2 can carry a topic on. One is picked at random for each message. */
export const TOPIC_MOVES = [
  "ask the natural follow-up to what they just said",
  "give your own take on what they said, then ask one small thing",
  "tease them lightly about their answer, then ask something",
  "ask why, or how, about their answer",
  "pick up one detail of their answer and ask about it",
  "agree or disagree with them a little, with a reason, and ask what they think",
];

const TOPICS_PER_SESSION = 3;
export const EXCHANGES_PER_TOPIC = 4;

function shuffled<T>(items: readonly T[], random: () => number) {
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

function topicAt(topics: string[], index: number) {
  return topics.length ? topics[index % topics.length]! : "whatever comes up";
}

/** Which topic the next exchange is on, and whether it opens that topic or carries it on. */
export function topicStage(topics: string[], written: number, first: boolean) {
  const index = Math.floor(written / EXCHANGES_PER_TOPIC);
  const opens = written % EXCHANGES_PER_TOPIC === 0;
  return {
    topic: topicAt(topics, index),
    stage: first ? "first" as const : opens ? "open" as const : "continue" as const,
    previousTopic: opens && index > 0 ? topicAt(topics, index - 1) : null,
  };
}
