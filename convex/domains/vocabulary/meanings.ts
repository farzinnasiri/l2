export type MeaningExample = {
  text: string;
  translation: string;
};

export type Meaning = {
  translation: string;
  grammaticalContext?: string;
  examples: MeaningExample[];
};

export const MAX_MEANING_EXAMPLES = 3;

export function catalogMeanings(entry: {
  meaning: string;
  examples: Array<{ contextPhrase: string; contextTranslation: string }>;
  meanings?: Meaning[];
}): Meaning[] {
  return entry.meanings ?? [{
    translation: entry.meaning,
    examples: entry.examples.slice(0, MAX_MEANING_EXAMPLES).map((example) => ({
      text: example.contextPhrase,
      translation: example.contextTranslation,
    })),
  }];
}

function normalized(value: string) {
  return value.trim().toLocaleLowerCase();
}

export function meaningTranslationMatches(left: string, right: string) {
  return normalized(left) === normalized(right);
}

export function mergeMeaning(current: Meaning[], incoming: Meaning): Meaning[] {
  const index = current.findIndex((meaning) =>
    meaningTranslationMatches(meaning.translation, incoming.translation));
  if (index < 0) {
    return [...current, { ...incoming, examples: incoming.examples.slice(0, MAX_MEANING_EXAMPLES) }];
  }

  const examples = [...current[index].examples];
  for (const example of incoming.examples) {
    if (!examples.some((candidate) => normalized(candidate.text) === normalized(example.text))) {
      examples.push(example);
    }
  }
  const merged = [...current];
  merged[index] = {
    ...current[index],
    grammaticalContext: current[index].grammaticalContext || incoming.grammaticalContext,
    examples: examples.slice(0, MAX_MEANING_EXAMPLES),
  };
  return merged;
}
