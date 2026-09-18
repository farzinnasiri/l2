import type { LanguageCode } from "@/domains/learning-profile/languages";

const STORAGE_KEY = "l2.guidedLearningSetupContext";

export type GuidedLearningSetupContextCache = {
  languageCode: LanguageCode;
  proficiencyLevel: number;
  progress: Array<{
    topicId: string;
    lessonCompletedAt?: number;
    passedPracticeSlotIds: string[];
  }>;
};

type CacheStore = Record<string, GuidedLearningSetupContextCache>;

function readStore(): CacheStore {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) as CacheStore : {};
  } catch {
    return {};
  }
}

export function readGuidedLearningSetupCache(cacheKey: string) {
  return readStore()[cacheKey] ?? null;
}

export function writeGuidedLearningSetupCache(
  cacheKey: string,
  value: GuidedLearningSetupContextCache,
) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
      ...readStore(),
      [cacheKey]: value,
    }));
  } catch {
    // Ignore quota and private-mode failures; the live query still works.
  }
}
