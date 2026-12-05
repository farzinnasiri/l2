export type NaturalSpeechPack = {
  language: string;
  source: string;
  glue: Array<{ word: string; per1000?: number; use: string; easy?: boolean }>;
  minimalReplies: string[];
  reactions: string;
  texting: string;
  mixing: string;
  avoid: string;
  rewrites: Array<{ stiff: string; natural: string[] }>;
  chats: Array<Array<{ learner: string } | { l2: string[] }>>;
  assistantisms: string[];
};
