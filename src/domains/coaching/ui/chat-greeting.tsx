"use client";

import { Fragment, useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { fillGreetingPlaceholders, resolveChatHomeGreeting } from "@/domains/coaching/chat-home-greeting-copy";
import type { HomeGreetingSelection } from "@/domains/coaching/chat-home-model";
import styles from "./chat-greeting.module.css";
import { LANGUAGES } from "@/domains/learning-profile/languages";
import type { LanguageCode } from "@/domains/learning-profile/languages";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";

const TYPESET_SESSION_KEY = "l2:home-greeting-typeset";
const COMPACT_GREETING: Record<LanguageCode | "en", { named: string; anonymous: string }> = {
  en: { named: "Hey, {name}!", anonymous: "Hey there!" },
  it: { named: "Ciao, {name}!", anonymous: "Ciao!" },
  de: { named: "Hallo, {name}!", anonymous: "Hallo!" },
  es: { named: "¡Hola, {name}!", anonymous: "¡Hola!" },
  fr: { named: "Salut, {name} !", anonymous: "Salut !" },
};

/**
 * The greeting settles into place a word at a time on the first Home visit of
 * a session. Reads as being greeted rather than being shown a string.
 *
 * `greeting` names which variant `selectHomeGreeting` picked, not a rendered
 * string — resolving through the adaptive-copy registry here (rather than in
 * the caller) is what lets the same variant pool speak English or the
 * learner's target language depending on level.
 */
export function HomeGreeting({ greeting, className }: { greeting: HomeGreetingSelection; className?: string }) {
  const { language: learningLanguage, profile } = useLanguage();
  // Resolved during the first client render so the words never flash their
  // final state before animating. The server renders without it, which is why
  // the wrapper suppresses its hydration warning.
  const [shouldTypeset] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      if (window.sessionStorage.getItem(TYPESET_SESSION_KEY) === "1") return false;
      window.sessionStorage.setItem(TYPESET_SESSION_KEY, "1");
      return true;
    } catch {
      return false;
    }
  });

  const phrase = resolveChatHomeGreeting(greeting.copyId, learningLanguage, profile?.proficiencyLevel ?? 1);
  const language = LANGUAGES[greeting.language];
  const text = fillGreetingPlaceholders(phrase.text, {
    name: greeting.name,
    lang: phrase.languageTag ? language.nativeLabel : language.label,
  });
  const english = fillGreetingPlaceholders(phrase.english, { name: greeting.name, lang: language.label });
  const words = text.split(" ");
  const compact = COMPACT_GREETING[phrase.languageTag ?? "en"];
  const compactText = text.length > 35
    ? fillGreetingPlaceholders(greeting.name ? compact.named : compact.anonymous, { name: greeting.name })
    : null;

  return (
    <h2
      suppressHydrationWarning
      data-typeset={shouldTypeset ? "true" : undefined}
      className={cn(styles.greeting, className)}
      lang={phrase.languageTag ?? undefined}
      title={phrase.languageTag ? english : undefined}
    >
      <span className={compactText ? styles.fullGreeting : undefined}>
        {words.map((word, index) => (
          <Fragment key={index}>
            {index > 0 && " "}
            <span className={styles.word} style={{ "--word-index": index } as CSSProperties}>
              {word}
            </span>
          </Fragment>
        ))}
      </span>
      {compactText && <span className={styles.compactGreeting}>{compactText}</span>}
    </h2>
  );
}
