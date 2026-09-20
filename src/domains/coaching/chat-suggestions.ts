import { interestById } from "../learning-profile/interests";

export const PHRASE_PACK_SAVE_SUGGESTIONS = [
  "Save all the phrases, without practicing yet.",
  "Let's practice these without saving.",
  "Save all the phrases and let's practice.",
];

export function homeChatSuggestions(interests: readonly string[] = []) {
  const interest = interests.map(interestById).find(Boolean);
  return [
    "Find me phrases for a place I'm going.",
    "Help me shop at the local market.",
    interest
      ? `Let's talk about ${interest.label.toLowerCase()}.`
      : "Help me break the ice with someone new.",
  ];
}

export function latestChatSuggestions(messages: ReadonlyArray<{
  role: "user" | "ai";
  isLoading?: boolean;
  isError?: boolean;
  suggestions?: string[];
  ui?: { kind: string };
}>) {
  const latest = messages.at(-1);
  if (!latest || latest.role !== "ai" || latest.isLoading || latest.isError
    || latest.ui?.kind === "phrase_pack_gathering") return [];
  return latest.suggestions ?? [];
}
