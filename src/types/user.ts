export interface UserProfile {
    // Identity
    displayName: string;
    birthYear: number;

    // Learning Settings
    targetLanguage: string; // 'it', 'de', 'es'
    /**
     * 1: Total Stranger
     * 2: The Tourist
     * 3: The Eavesdropper
     * 4: The Basic Speaker
     * 5: The Intermediate
     * 6: The Almost-Native
     */
    proficiency: number;

    // Personalization
    domains: string[]; // e.g., ['tech_software', 'food_dining']
    interests?: string[]; // Daily Digest catalogue item IDs
    /**
     * 1: The Insider
     * 2: The Journalist
     * 3: The Thinker
     * 4: The Catalyst
     * 5: The Tourguide
     */
    persona: number;
    learningGoals: number[]; // 1: Social, 2: Professional, 3: Explorer, 4: Intellectual, 5: Resident
    /** Deprecated compatibility field. Use learningGoals. */
    missions?: number[];
    trainingRhythm: 'pulse' | 'flow' | 'immersion';
    exposureChannels: Array<'l2_only' | 'media' | 'people' | 'work_study' | 'local_environment'>;
    timezoneOffsetMinutes?: number;

    // Meta
    onboardingStatus: 'completed' | 'pending';
    /** Tracks whether user has completed the app introduction walkthrough */
    introWalkthroughStatus?: 'completed' | 'skipped' | null;
    createdAt: number;
    updatedAt: number;
}
