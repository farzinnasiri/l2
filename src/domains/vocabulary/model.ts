export interface Meaning {
  translation: string;
  grammaticalContext?: string;
  contextPhrase?: string;
  contextTranslation?: string;
}

export interface Term {
  id: string;
  term: string;
  termLower?: string;
  meanings: Meaning[];
  notes?: string;
  favorite?: boolean;
  status: number;
  reviewCount: number;
  lastReviewedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export type TermInput = Omit<
  Term,
  "id" | "createdAt" | "updatedAt" | "lastReviewedAt" | "reviewCount"
> & {
  notes?: string;
};
