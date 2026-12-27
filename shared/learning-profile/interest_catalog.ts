export const MOST_INTERESTS = 6;

export type Interest = {
  id: string;
  label: string;
  emoji: string;
  picks: readonly { id: string; label: string }[];
};

function interest(id: string, emoji: string, label: string, picks: Record<string, string>): Interest {
  return { id, emoji, label, picks: Object.entries(picks).map(([pick, name]) => ({ id: `${id}.${pick}`, label: name })) };
}

export const INTERESTS: readonly Interest[] = [
  interest("food", "🍝", "Food", { cooking: "Cooking", restaurants: "Eating out", coffee: "Coffee", wine: "Wine", baking: "Baking" }),
  interest("travel", "🧳", "Travel", { cities: "Cities", mountains: "Mountains", sea: "The sea", road_trips: "Road trips", hidden_places: "Hidden places" }),
  interest("music", "🎧", "Music", { pop: "Pop music", rap: "Rap", rock: "Rock music", electronic: "Electronic music", classical: "Classical music", playing: "Playing an instrument" }),
  interest("screen", "🎬", "Films and series", { films: "Films", series: "Series", documentaries: "Documentaries", comedy: "Comedy", animation: "Animation" }),
  interest("football", "⚽", "Football", { matches: "Football matches", players: "Footballers", tactics: "Football tactics", playing: "Playing football" }),
  interest("racing", "🏎️", "Racing", { f1: "Formula 1", rally: "Rallying", motogp: "MotoGP", endurance: "Endurance racing", cars: "Cars" }),
  interest("sport", "🏃", "Sport and fitness", { gym: "The gym", running: "Running", cycling: "Cycling", tennis: "Tennis", basketball: "Basketball", climbing: "Climbing" }),
  interest("tech", "💻", "Technology", { ai: "AI", apps: "Apps and software", gadgets: "Gadgets", robots: "Robots", internet: "Internet culture" }),
  interest("games", "🎮", "Games", { video: "Video games", board: "Board games", chess: "Chess", esports: "Esports" }),
  interest("people", "💬", "People and relationships", { friends: "Friendship", dating: "Dating", family: "Family", psychology: "Psychology" }),
  interest("work", "💼", "Work and business", { startups: "Startups", money: "Money", careers: "Careers", marketing: "Marketing" }),
  interest("art", "🎨", "Art and design", { painting: "Painting", architecture: "Architecture", photography: "Photography", fashion: "Fashion", interiors: "Interiors" }),
  interest("books", "📚", "Books and ideas", { novels: "Novels", philosophy: "Philosophy", poetry: "Poetry", language: "Languages" }),
  interest("history", "🏛️", "History", { ancient: "Ancient history", modern: "Modern history", myths: "Myths", crime: "True crime" }),
  interest("science", "🔭", "Science", { space: "Space", physics: "Physics", body: "The human body", brain: "The brain" }),
  interest("nature", "🌿", "Nature and animals", { animals: "Animals", hiking: "Hiking", gardening: "Gardening", climate: "Climate" }),
  interest("news", "📰", "News and politics", { world: "World news", politics: "Politics", economy: "The economy", society: "Society" }),
  interest("making", "🛠️", "Making things", { diy: "DIY", crafts: "Crafts", building: "Building products", content: "Making videos" }),
];

const BY_ID = new Map(INTERESTS.map((item) => [item.id, item]));

export function interestById(id: string): Interest | undefined {
  return BY_ID.get(id.split(".")[0]);
}

export function interestLabel(id: string): string | undefined {
  const interest = interestById(id);
  return id === interest?.id ? interest.label : interest?.picks.find((pick) => pick.id === id)?.label;
}

export function broadInterestIds(ids: readonly string[]) {
  return [...new Set(ids.flatMap((id) => interestById(id)?.id ?? []))];
}

export function interestSubjects(ids: readonly string[]) {
  return broadInterestIds(ids).flatMap((broad) => {
    const picks = ids.filter((id) => id.startsWith(`${broad}.`)).flatMap((id) => interestLabel(id) ?? []);
    return picks.length ? picks : [interestLabel(broad)!];
  });
}

export function subjectInSentence(subject: string) {
  return /\d|[A-Z].*[A-Z]/.test(subject) ? subject : subject[0].toLowerCase() + subject.slice(1);
}

export function interestsInWords(ids: readonly string[]) {
  return broadInterestIds(ids).map((broad) => {
    const picks = ids.filter((id) => id.startsWith(`${broad}.`)).flatMap((id) => interestLabel(id) ?? []);
    return picks.length ? `${interestLabel(broad)} (${picks.join(", ")})` : interestLabel(broad)!;
  });
}
