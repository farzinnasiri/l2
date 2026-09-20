import { expect, it } from "vitest";
import { latestChatSuggestions } from "./chat-suggestions";

it("only offers choices from the latest completed coach reply", () => {
  const offer = { role: "ai" as const, suggestions: ["Yes, gather them.", "Not now."] };
  expect(latestChatSuggestions([offer])).toEqual(offer.suggestions);
  expect(latestChatSuggestions([offer, { role: "user" }])).toEqual([]);
  expect(latestChatSuggestions([offer, { role: "ai", isLoading: true }])).toEqual([]);
  expect(latestChatSuggestions([offer, { role: "ai", isError: true }])).toEqual([]);
  expect(latestChatSuggestions([offer, { role: "ai", ui: { kind: "phrase_pack_gathering" } }])).toEqual([]);
  expect(latestChatSuggestions([offer, { role: "ai" }])).toEqual([]);
});
