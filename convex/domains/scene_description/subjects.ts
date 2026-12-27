import { broadInterestIds, interestSubjects } from "../../../shared/learning-profile/interest_catalog";

export type SceneSubject = {
  id: string;
  label: string;
  topic: string;
  source: "interest" | "archetype";
};

export const SCENE_SUBJECT_ARCHETYPES: readonly SceneSubject[] = [
  { id: "train-platform", label: "Train platform", topic: "A couple rushes down the platform as their train arrives", source: "archetype" },
  { id: "family-kitchen", label: "Family kitchen", topic: "A family makes fresh pasta together in a small kitchen", source: "archetype" },
  { id: "cafe-terrace", label: "The corner table", topic: "Two friends are deep in conversation at a café", source: "archetype" },
  { id: "market-stall", label: "Market stall", topic: "A vendor hands a customer a basket of peaches at the market", source: "archetype" },
  { id: "living-room", label: "Living room", topic: "Two roommates clear the table after a dinner party", source: "archetype" },
  { id: "office-meeting", label: "Office meeting", topic: "A colleague presents an idea around a shared table", source: "archetype" },
  { id: "rainy-crossing", label: "Rainy street", topic: "Two neighbors share an umbrella at a busy crossing", source: "archetype" },
  { id: "harbor", label: "Harbor", topic: "Two friends unload their boat at a quiet harbor", source: "archetype" },
  { id: "park-picnic", label: "Park picnic", topic: "A family shares a picnic while a football game starts nearby", source: "archetype" },
  { id: "classroom", label: "Classroom", topic: "Students pack up their bags at the end of class", source: "archetype" },
];

const INTEREST_SCENE_TOPICS: Record<string, ReadonlyArray<{ label: string; topic: string }>> = {
  food: [
    { label: "Family kitchen", topic: "A family makes fresh pasta together in a small kitchen" },
    { label: "Market stall", topic: "A vendor hands a customer a basket of peaches at the market" },
    { label: "Lunch counter", topic: "Friends sharing a table at a busy lunch counter" },
  ],
  work: [
    { label: "Office meeting", topic: "A colleague presents an idea around a shared table" },
    { label: "After a meeting", topic: "Two colleagues talking beside a printer after a meeting" },
    { label: "Shared desk", topic: "A shared desk at the end of the workday" },
  ],
  tech: [
    { label: "Studio laptop", topic: "A small team gathers around a laptop in a bright studio" },
    { label: "Cafe screen", topic: "Someone explaining a screen to a colleague in a cafe" },
  ],
  people: [
    { label: "The corner table", topic: "Two friends are deep in conversation at a café" },
    { label: "Living room", topic: "Two roommates clear the table after a dinner party" },
    { label: "Park bench", topic: "Friends meeting on a park bench" },
  ],
  travel: [
    { label: "Train platform", topic: "A couple rushes down the platform as their train arrives" },
    { label: "Rainy street", topic: "Two neighbors share an umbrella at a busy crossing" },
    { label: "Harbor", topic: "Two friends unload their boat at a quiet harbor" },
  ],
  news: [
    { label: "Newsstand", topic: "People gathered around a newsstand on a city corner" },
    { label: "Public square", topic: "A public square during a small outdoor event" },
  ],
  history: [
    { label: "Museum room", topic: "Visitors looking at objects in a quiet museum room" },
    { label: "Old square", topic: "A neighborhood square with an old fountain and people passing through" },
  ],
  books: [
    { label: "Bookshop", topic: "Two people talking over coffee in a quiet bookshop corner" },
    { label: "Cafe window", topic: "Someone writing at a cafe table by a window" },
  ],
  sport: [
    { label: "Morning run", topic: "Two runners stretch by a fountain while a third ties a shoe" },
    { label: "Climbing wall", topic: "A climber reaches for the next hold while a friend holds the rope" },
  ],
  football: [
    { label: "Sunday match", topic: "Neighbours play football on a small pitch while others cheer from the side" },
    { label: "Match night", topic: "Friends jump up in a bar as their team scores" },
  ],
  racing: [
    { label: "Pit stop", topic: "Mechanics change the tyres of a racing car while the driver waits" },
    { label: "Old garage", topic: "Two friends lean over the open bonnet of an old sports car" },
  ],
  music: [
    { label: "Rehearsal", topic: "A small band rehearses in a garage while a neighbour listens at the door" },
    { label: "Street concert", topic: "A crowd gathers around a violinist in a square at dusk" },
  ],
  screen: [
    { label: "Film set", topic: "A small film crew shoots a scene outside a bakery" },
    { label: "Cinema queue", topic: "People share popcorn while they queue outside an old cinema" },
  ],
  games: [
    { label: "Chess in the park", topic: "Two people play chess in a park while a small crowd watches" },
    { label: "Game night", topic: "Four friends argue happily over a board game on the floor" },
  ],
  art: [
    { label: "Painter's studio", topic: "A painter steps back from a large canvas in a bright studio" },
    { label: "Photo walk", topic: "Someone photographs an old doorway while a cat walks past" },
  ],
  nature: [
    { label: "Mountain path", topic: "Two hikers share water on a mountain path while a dog runs ahead" },
    { label: "Vegetable garden", topic: "A grandmother and a child pick tomatoes in a small garden" },
  ],
  making: [
    { label: "Workbench", topic: "Someone sands a wooden chair in a workshop full of tools" },
    { label: "Fixing a bike", topic: "Two people repair a bicycle upside down on a pavement" },
  ],
  science: [
    { label: "Workshop", topic: "A small workshop table covered with tools and a partly assembled object" },
    { label: "Science hall", topic: "People looking at a display in a science museum hall" },
  ],
};

export function sceneSubjectsForLearner(input: {
  interests?: readonly string[];
  limit?: number;
}): SceneSubject[] {
  const limit = input.limit ?? 8;
  const selected = new Set<string>();
  const subjects: SceneSubject[] = [];
  const archetypeReserve = Math.min(3, limit);

  const add = (subject: SceneSubject, room = limit) => {
    const key = subject.topic.toLocaleLowerCase("en-US");
    if (selected.has(key) || subjects.length >= room) return;
    selected.add(key);
    subjects.push(subject);
  };

  const interestRoom = Math.max(0, limit - archetypeReserve);
  for (const interest of interestSubjects(input.interests ?? []).slice(0, 3)) {
    add({
      id: `interest-${interest.toLocaleLowerCase("en-US").replace(/[^a-z0-9]+/g, "-")}`,
      label: interest,
      topic: interest,
      source: "interest",
    }, interestRoom);
  }

  for (const areaId of broadInterestIds(input.interests ?? [])) {
    for (const scene of INTEREST_SCENE_TOPICS[areaId] ?? []) {
      add({
        id: `area-${areaId}-${scene.label}`,
        label: scene.label,
        topic: scene.topic,
        source: "interest",
      }, interestRoom);
    }
  }

  for (const archetype of SCENE_SUBJECT_ARCHETYPES) {
    add(archetype);
  }

  return subjects;
}

export function proposedSubjects(profile: { interests?: string[] }, seed: string) {
  const subjects = sceneSubjectsForLearner({ interests: profile.interests, limit: 15 });
  const curated = subjects.filter(subject => !subject.id.startsWith("interest-"));
  const personal = curated.filter(subject => subject.source === "interest");
  const pool = personal.length ? personal : curated;
  const index = Array.from(seed.slice(-16)).reduce((total, c) => total + c.charCodeAt(0), 0);
  const first = pool[index % pool.length];
  const start = curated.indexOf(first);
  return [...curated.slice(start), ...curated.slice(0, start), ...subjects.filter(subject => subject.id.startsWith("interest-"))];
}
