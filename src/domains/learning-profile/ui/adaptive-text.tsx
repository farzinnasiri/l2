"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import {
  resolveAdaptivePhrase,
  resolveAdaptivePluralPhrase,
  type AdaptiveCopyId,
  type AdaptivePluralCopyId,
} from "@/domains/learning-profile/adaptive-copy";
import styles from "./adaptive-text.module.css";

export function useAdaptiveCopy() {
  const { language, profile } = useLanguage();
  const proficiencyLevel = profile?.proficiencyLevel ?? 1;
  return (id: AdaptiveCopyId) => resolveAdaptivePhrase(id, language, proficiencyLevel);
}

/**
 * A chrome label that appears in the learner's target language once they have
 * the level for it. Tap or focus to fall back to English — which is itself a
 * small act of retrieval.
 */
export function AdaptiveText({
  id,
  className,
  interactive = true,
}: {
  id: AdaptiveCopyId;
  className?: string;
  /**
   * Set false when the label sits inside another button or link. Nesting
   * interactive elements is invalid HTML and traps keyboard users, so the
   * English stays reachable through the title and accessible name instead.
   */
  interactive?: boolean;
}) {
  const resolve = useAdaptiveCopy();
  const [revealed, setRevealed] = useState(false);
  const phrase = resolve(id);

  if (phrase.languageTag === null) return <span className={className}>{phrase.english}</span>;

  if (!interactive) {
    return (
      <span
        className={cn(styles.static, className)}
        lang={phrase.languageTag}
        title={phrase.english}
        aria-label={phrase.english}
      >
        {phrase.text}
      </span>
    );
  }

  return (
    <button
      type="button"
      className={cn(styles.revealable, className)}
      // The English is always the accessible name, so nothing is gated for
      // screen reader users regardless of level.
      aria-label={phrase.english}
      title={phrase.english}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        setRevealed((value) => !value);
      }}
    >
      {revealed ? (
        phrase.english
      ) : (
        <span lang={phrase.languageTag}>{phrase.text}</span>
      )}
    </button>
  );
}

/**
 * Count-bearing counterpart to `AdaptiveText` (e.g. "2 active days"). Always
 * non-interactive: these labels sit next to a number, not on their own, so
 * there is no sensible place to hang a tap target.
 */
export function AdaptivePluralText({
  id,
  count,
  className,
}: {
  id: AdaptivePluralCopyId;
  count: number;
  className?: string;
}) {
  const { language, profile } = useLanguage();
  const proficiencyLevel = profile?.proficiencyLevel ?? 1;
  const phrase = resolveAdaptivePluralPhrase(id, count, language, proficiencyLevel);

  if (phrase.languageTag === null) return <span className={className}>{phrase.english}</span>;

  return (
    <span
      className={cn(styles.static, className)}
      lang={phrase.languageTag}
      title={phrase.english}
      aria-label={phrase.english}
    >
      {phrase.text}
    </span>
  );
}
