export type ReadingSentence = {
  text: string;
  translation: string;
  index: number;
};

export type ReadingParagraph = {
  text: string;
  translation: string;
  sentences: ReadingSentence[];
  index: number;
};

export type ReadingPlaybackSegment = {
  id: string;
  text: string;
  language?: string;
};

export type ReadingPosition = {
  paragraphIndex: number;
  sentenceIndex: number;
};
