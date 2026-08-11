declare const termIdBrand: unique symbol;

export type TermId = string & { readonly [termIdBrand]: "TermId" };

export function termId(value: string): TermId {
  return value as TermId;
}

export interface Meaning {
  translation: string;
  grammaticalContext?: string;
  contextPhrase?: string;
  contextTranslation?: string;
}

export type MeaningSuggestion = Required<Meaning>;

export interface Term {
  id: TermId;
  term: string;
  termLower?: string;
  meanings: Meaning[];
  notes?: string;
  favorite?: boolean;
  status: number;
  reviewCount: number;
  lastReviewedAt: number | null;
  catalogTrack?: "everyday_1000";
  catalogPriority?: 1 | 2 | 3 | 4;
  catalogRank?: number;
  catalogOrder?: number;
  catalogStep?: number;
  catalogExamples?: Meaning[];
  createdAt: number;
  updatedAt: number;
}

export type TermInput = Omit<
  Term,
  "id" | "createdAt" | "updatedAt" | "lastReviewedAt" | "reviewCount"
> & {
  notes?: string;
};
