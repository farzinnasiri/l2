import { expect, it } from "vitest";
import { latestChatSuggestions } from "./chat-suggestions";
import { homeChatSuggestionsForSession } from "./client/use-home-chat-suggestions";

function memoryStorage(): Pick<Storage, "getItem" | "setItem"> {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
  };
}

it("keeps a varied personalized Home set stable for one browser session", () => {
  const sessionStorage = memoryStorage();
  const persistentStorage = memoryStorage();
  const first = homeChatSuggestionsForSession({
    learningProfileId: "profile-1",
    language: "it",
    interests: ["formula_one"],
    sessionStorage,
    persistentStorage,
    random: () => 0,
  });
  const returningHome = homeChatSuggestionsForSession({
    learningProfileId: "profile-1",
    language: "it",
    interests: ["formula_one"],
    sessionStorage,
    persistentStorage,
    random: () => 0.99,
  });

  expect(returningHome).toEqual(first);
  expect(first.map((suggestion) => suggestion.intent)).toEqual(["prepare", "explore", "practice"]);
  expect(first[1]?.message).toContain("formula one");

  const nextBrowserSession = homeChatSuggestionsForSession({
    learningProfileId: "profile-1",
    language: "it",
    interests: ["formula_one"],
    sessionStorage: memoryStorage(),
    persistentStorage,
    random: () => 0,
  });
  expect(nextBrowserSession[0]?.message).not.toBe(first[0]?.message);
  expect(nextBrowserSession[1]?.message).not.toBe(first[1]?.message);
  expect(nextBrowserSession[2]?.message).not.toBe(first[2]?.message);
});

it("only offers choices from the latest completed coach reply", () => {
  const offer = { role: "ai" as const, suggestions: ["Yes, gather them.", "Not now."] };
  expect(latestChatSuggestions([offer])).toEqual(offer.suggestions);
  expect(latestChatSuggestions([offer, { role: "user" }])).toEqual([]);
  expect(latestChatSuggestions([offer, { role: "ai", isLoading: true }])).toEqual([]);
  expect(latestChatSuggestions([offer, { role: "ai", isError: true }])).toEqual([]);
  expect(latestChatSuggestions([offer, { role: "ai", ui: { kind: "phrase_pack_gathering" } }])).toEqual([]);
  expect(latestChatSuggestions([offer, { role: "ai" }])).toEqual([]);
});
