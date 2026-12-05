export const MAX_READING_INTERESTS = 15;

export type InterestItem = {
    id: string;
    label: string;
    emoji: string;
};

export type InterestCategory = {
    id: string;
    label: string;
    emoji: string;
    items: readonly InterestItem[];
};

export const INTEREST_CATEGORIES: readonly InterestCategory[] = [
    {
        id: "world_politics",
        label: "World & Politics",
        emoji: "🌍",
        items: [
            { id: "geopolitics", label: "Geopolitics", emoji: "🧭" },
            { id: "politics", label: "Politics", emoji: "🏛️" },
            { id: "elections", label: "Elections", emoji: "🗳️" },
            { id: "international_relations", label: "International Relations", emoji: "🤝" },
            { id: "european_union", label: "European Union", emoji: "🇪🇺" },
            { id: "public_policy", label: "Public Policy", emoji: "📜" },
            { id: "diplomacy", label: "Diplomacy", emoji: "🕊️" },
            { id: "human_rights", label: "Human Rights", emoji: "⚖️" },
            { id: "global_conflicts", label: "Global Conflicts", emoji: "🗺️" },
            { id: "current_events", label: "Current Events", emoji: "📰" },
        ],
    },
    {
        id: "science_space",
        label: "Science & Space",
        emoji: "🔬",
        items: [
            { id: "physics", label: "Physics", emoji: "⚛️" },
            { id: "astronomy", label: "Astronomy", emoji: "🔭" },
            { id: "space_exploration", label: "Space Exploration", emoji: "🚀" },
            { id: "quantum_science", label: "Quantum Science", emoji: "🌀" },
            { id: "biology", label: "Biology", emoji: "🧬" },
            { id: "chemistry", label: "Chemistry", emoji: "⚗️" },
            { id: "neuroscience", label: "Neuroscience", emoji: "🧠" },
            { id: "medicine", label: "Medicine", emoji: "🩺" },
            { id: "mathematics", label: "Mathematics", emoji: "➗" },
            { id: "scientific_discoveries", label: "Scientific Discoveries", emoji: "💡" },
        ],
    },
    {
        id: "technology_future",
        label: "Technology & Future",
        emoji: "💻",
        items: [
            { id: "artificial_intelligence", label: "Artificial Intelligence", emoji: "🤖" },
            { id: "software", label: "Software", emoji: "🧑‍💻" },
            { id: "startups", label: "Startups", emoji: "🚀" },
            { id: "cybersecurity", label: "Cybersecurity", emoji: "🔐" },
            { id: "consumer_tech", label: "Consumer Tech", emoji: "📱" },
            { id: "robotics", label: "Robotics", emoji: "🦾" },
            { id: "gaming_technology", label: "Gaming Technology", emoji: "🎮" },
            { id: "internet_culture", label: "Internet Culture", emoji: "🌐" },
            { id: "future_of_work", label: "Future of Work", emoji: "🧑‍🚀" },
            { id: "digital_privacy", label: "Digital Privacy", emoji: "🕵️" },
        ],
    },
    {
        id: "sports_motorsport",
        label: "Sports & Motorsport",
        emoji: "🏆",
        items: [
            { id: "formula_one", label: "Formula One", emoji: "🏎️" },
            { id: "football", label: "Football", emoji: "⚽" },
            { id: "basketball", label: "Basketball", emoji: "🏀" },
            { id: "tennis", label: "Tennis", emoji: "🎾" },
            { id: "cycling", label: "Cycling", emoji: "🚴" },
            { id: "olympics", label: "Olympics", emoji: "🥇" },
            { id: "motogp", label: "MotoGP", emoji: "🏍️" },
            { id: "combat_sports", label: "Combat Sports", emoji: "🥊" },
            { id: "athletics", label: "Athletics", emoji: "🏃" },
            { id: "sports_science", label: "Sports Science", emoji: "📈" },
        ],
    },
    {
        id: "business_economy",
        label: "Business & Economy",
        emoji: "📊",
        items: [
            { id: "global_economy", label: "Global Economy", emoji: "🌎" },
            { id: "personal_finance", label: "Personal Finance", emoji: "💳" },
            { id: "investing", label: "Investing", emoji: "📈" },
            { id: "entrepreneurship", label: "Entrepreneurship", emoji: "🧑‍💼" },
            { id: "business_strategy", label: "Business Strategy", emoji: "♟️" },
            { id: "markets", label: "Markets", emoji: "🏦" },
            { id: "cryptocurrency", label: "Cryptocurrency", emoji: "₿" },
            { id: "economic_policy", label: "Economic Policy", emoji: "🏛️" },
            { id: "brands_marketing", label: "Brands & Marketing", emoji: "📣" },
            { id: "leadership", label: "Leadership", emoji: "🧑‍✈️" },
        ],
    },
    {
        id: "history_ideas",
        label: "History & Ideas",
        emoji: "🏺",
        items: [
            { id: "ancient_history", label: "Ancient History", emoji: "🏛️" },
            { id: "modern_history", label: "Modern History", emoji: "📻" },
            { id: "military_history", label: "Military History", emoji: "🛡️" },
            { id: "philosophy", label: "Philosophy", emoji: "🤔" },
            { id: "political_philosophy", label: "Political Philosophy", emoji: "📚" },
            { id: "religion", label: "Religion", emoji: "🕯️" },
            { id: "archaeology", label: "Archaeology", emoji: "🏺" },
            { id: "mythology", label: "Mythology", emoji: "🐉" },
            { id: "great_thinkers", label: "Great Thinkers", emoji: "🧠" },
            { id: "history_of_ideas", label: "History of Ideas", emoji: "💭" },
        ],
    },
    {
        id: "culture_arts",
        label: "Culture & Arts",
        emoji: "🎨",
        items: [
            { id: "visual_art", label: "Visual Art", emoji: "🖼️" },
            { id: "architecture", label: "Architecture", emoji: "🏙️" },
            { id: "design", label: "Design", emoji: "✏️" },
            { id: "photography", label: "Photography", emoji: "📷" },
            { id: "literature", label: "Literature", emoji: "📖" },
            { id: "poetry", label: "Poetry", emoji: "🪶" },
            { id: "classical_music", label: "Classical Music", emoji: "🎻" },
            { id: "contemporary_music", label: "Contemporary Music", emoji: "🎧" },
            { id: "theatre", label: "Theatre", emoji: "🎭" },
            { id: "museums", label: "Museums", emoji: "🏛️" },
        ],
    },
    {
        id: "screen_entertainment",
        label: "Screen & Entertainment",
        emoji: "🎬",
        items: [
            { id: "cinema", label: "Cinema", emoji: "🎥" },
            { id: "television", label: "Television", emoji: "📺" },
            { id: "documentaries", label: "Documentaries", emoji: "🎞️" },
            { id: "animation", label: "Animation", emoji: "🪄" },
            { id: "video_games", label: "Video Games", emoji: "🕹️" },
            { id: "comedy", label: "Comedy", emoji: "😂" },
            { id: "celebrity_culture", label: "Celebrity Culture", emoji: "⭐" },
            { id: "streaming", label: "Streaming", emoji: "🍿" },
            { id: "music_industry", label: "Music Industry", emoji: "🎤" },
            { id: "pop_culture", label: "Pop Culture", emoji: "✨" },
        ],
    },
    {
        id: "people_society",
        label: "People & Society",
        emoji: "🫂",
        items: [
            { id: "psychology", label: "Psychology", emoji: "🧠" },
            { id: "sociology", label: "Sociology", emoji: "👥" },
            { id: "education", label: "Education", emoji: "🎓" },
            { id: "relationships", label: "Relationships", emoji: "💞" },
            { id: "social_media", label: "Social Media", emoji: "💬" },
            { id: "cities_urban_life", label: "Cities & Urban Life", emoji: "🌆" },
            { id: "identity_culture", label: "Identity & Culture", emoji: "🪞" },
            { id: "law_justice", label: "Law & Justice", emoji: "⚖️" },
            { id: "media_journalism", label: "Media & Journalism", emoji: "🗞️" },
            { id: "social_change", label: "Social Change", emoji: "✊" },
        ],
    },
    {
        id: "food_travel",
        label: "Food & Travel",
        emoji: "✈️",
        items: [
            { id: "world_cuisine", label: "World Cuisine", emoji: "🍽️" },
            { id: "italian_food", label: "Italian Food", emoji: "🍝" },
            { id: "restaurants", label: "Restaurants", emoji: "🥂" },
            { id: "cooking", label: "Cooking", emoji: "👩‍🍳" },
            { id: "coffee", label: "Coffee", emoji: "☕" },
            { id: "wine", label: "Wine", emoji: "🍷" },
            { id: "travel", label: "Travel", emoji: "🧳" },
            { id: "hidden_places", label: "Hidden Places", emoji: "🗺️" },
            { id: "hotels_hospitality", label: "Hotels & Hospitality", emoji: "🏨" },
            { id: "cultural_travel", label: "Cultural Travel", emoji: "🚆" },
        ],
    },
    {
        id: "nature_planet",
        label: "Nature & Planet",
        emoji: "🌱",
        items: [
            { id: "climate_change", label: "Climate Change", emoji: "🌡️" },
            { id: "wildlife", label: "Wildlife", emoji: "🦁" },
            { id: "oceans", label: "Oceans", emoji: "🌊" },
            { id: "environment", label: "Environment", emoji: "🌿" },
            { id: "renewable_energy", label: "Renewable Energy", emoji: "☀️" },
            { id: "sustainability", label: "Sustainability", emoji: "♻️" },
            { id: "weather", label: "Weather", emoji: "⛈️" },
            { id: "geography", label: "Geography", emoji: "🗻" },
            { id: "agriculture", label: "Agriculture", emoji: "🌾" },
            { id: "natural_wonders", label: "Natural Wonders", emoji: "🏞️" },
        ],
    },
    {
        id: "life_hobbies",
        label: "Life & Hobbies",
        emoji: "🌞",
        items: [
            { id: "health_fitness", label: "Health & Fitness", emoji: "🏋️" },
            { id: "mental_wellbeing", label: "Mental Wellbeing", emoji: "🧘" },
            { id: "fashion", label: "Fashion", emoji: "👗" },
            { id: "home_design", label: "Home Design", emoji: "🛋️" },
            { id: "cars", label: "Cars", emoji: "🚗" },
            { id: "books", label: "Books", emoji: "📚" },
            { id: "gardening", label: "Gardening", emoji: "🪴" },
            { id: "diy_making", label: "DIY & Making", emoji: "🛠️" },
            { id: "pets", label: "Pets", emoji: "🐕" },
            { id: "personal_growth", label: "Personal Growth", emoji: "🌻" },
        ],
    },
];

const INTERESTS_BY_ID = new Map<string, InterestItem>(
    INTEREST_CATEGORIES.flatMap((category) => category.items).map((item) => [item.id, item]),
);

const INTEREST_CATEGORIES_BY_INTEREST_ID = new Map<string, InterestCategory>(
    INTEREST_CATEGORIES.flatMap((category) => category.items.map((item) => [item.id, category])),
);

export function interestById(id: string): InterestItem | undefined {
    return INTERESTS_BY_ID.get(id);
}

export function interestCategoryByInterestId(id: string): InterestCategory | undefined {
    return INTEREST_CATEGORIES_BY_INTEREST_ID.get(id);
}
