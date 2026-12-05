"use client";

import { useEffect, useState } from "react";
import {
  selectHomeChatSuggestions,
  type HomeChatSuggestion,
} from "@backend/domains/coaching/chat_suggestions";
import type { LanguageCode } from "@shared/learning-profile/languages";

const STORAGE_VERSION = 3;
const RECENT_MESSAGE_LIMIT = 12;

type BrowserStorage = Pick<Storage, "getItem" | "setItem">;

function sessionKey(learningProfileId: string, proficiencyLevel?: number) {
  return `l2:home-chat-suggestions:v${STORAGE_VERSION}:${learningProfileId}:${proficiencyLevel ?? "unknown"}`;
}

function historyKey(learningProfileId: string) {
  return `l2:home-chat-suggestion-history:v${STORAGE_VERSION}:${learningProfileId}`;
}

function parseSuggestions(value: string | null): HomeChatSuggestion[] | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed) || parsed.length !== 3) return null;
    if (!parsed.every((item) => item
      && typeof item === "object"
      && ["prepare", "explore", "practice"].includes((item as HomeChatSuggestion).intent)
      && typeof (item as HomeChatSuggestion).message === "string")) return null;
    return parsed as HomeChatSuggestion[];
  } catch {
    return null;
  }
}

function parseHistory(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export function homeChatSuggestionsForSession(input: {
  learningProfileId: string;
  language: LanguageCode;
  proficiencyLevel?: number;
  interests: readonly string[];
  sessionStorage: BrowserStorage;
  persistentStorage: BrowserStorage;
  random?: () => number;
}) {
  const currentKey = sessionKey(input.learningProfileId, input.proficiencyLevel);
  const existing = parseSuggestions(input.sessionStorage.getItem(currentKey));
  if (existing) return existing;

  const recentKey = historyKey(input.learningProfileId);
  const recentMessages = parseHistory(input.persistentStorage.getItem(recentKey));
  const suggestions = selectHomeChatSuggestions(input.interests, {
    language: input.language,
    proficiencyLevel: input.proficiencyLevel,
    random: input.random,
    excludedMessages: recentMessages,
  });
  input.sessionStorage.setItem(currentKey, JSON.stringify(suggestions));
  input.persistentStorage.setItem(
    recentKey,
    JSON.stringify([
      ...suggestions.map((suggestion) => suggestion.message),
      ...recentMessages,
    ].slice(0, RECENT_MESSAGE_LIMIT)),
  );
  return suggestions;
}

export function useHomeChatSuggestions(input: {
  learningProfileId: string | null;
  language: LanguageCode;
  proficiencyLevel?: number;
  interests?: readonly string[];
}) {
  const [suggestions, setSuggestions] = useState<HomeChatSuggestion[]>([]);
  const interestKey = input.interests?.join("\u001f");

  useEffect(() => {
    setSuggestions([]);
    if (!input.learningProfileId || interestKey === undefined) return;
    const interests = interestKey ? interestKey.split("\u001f") : [];
    try {
      setSuggestions(homeChatSuggestionsForSession({
        learningProfileId: input.learningProfileId,
        language: input.language,
        proficiencyLevel: input.proficiencyLevel,
        interests,
        sessionStorage: window.sessionStorage,
        persistentStorage: window.localStorage,
      }));
    } catch {
      setSuggestions(selectHomeChatSuggestions(interests, { language: input.language, proficiencyLevel: input.proficiencyLevel }));
    }
  }, [input.learningProfileId, input.language, input.proficiencyLevel, interestKey]);

  return suggestions;
}
