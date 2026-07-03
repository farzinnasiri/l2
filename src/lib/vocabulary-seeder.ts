// =============================================================================
// VOCABULARY SEEDER
// =============================================================================
// Convex owns term reads now. The content-generation path currently calls this
// from client-side orchestration, so it cannot safely query the authenticated
// backend without a Convex client. Keep the interface stable and return no seeds;
// term-aware seeding can be restored inside a Convex action where auth and data
// access live together.

export const getVocabularySeeds = async (
    uid: string,
    collectionName: string,
    count: number,
    seed: string
): Promise<string[]> => {
    void uid;
    void collectionName;
    void count;
    void seed;
    return [];
};

export const getVocabularySeedsWithFallback = async (
    uid: string,
    collectionName: string,
    count: number,
    seed: string
): Promise<string[]> => {
    return getVocabularySeeds(uid, collectionName, count, seed);
};
