"use client";

import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import {
  resolveAdaptivePhrase,
  resolveAdaptivePluralPhrase,
  type AdaptiveCopyId,
  type AdaptivePluralCopyId,
} from "@/domains/learning-profile/adaptive-copy";

export function useAdaptiveCopy() {
  const { language, profile } = useLanguage();
  const proficiencyLevel = profile?.proficiencyLevel ?? 1;
  return (id: AdaptiveCopyId) => resolveAdaptivePhrase(id, language, proficiencyLevel);
}

export function AdaptiveText({
  id,
  className,
}: {
  id: AdaptiveCopyId;
  className?: string;
}) {
  const resolve = useAdaptiveCopy();
  const phrase = resolve(id);

  if (phrase.languageTag === null) return <span className={className}>{phrase.english}</span>;

  return (
    <span className={className} title={phrase.english}>
      <span lang={phrase.languageTag}>{phrase.text}</span>
      <span className="sr-only"> ({phrase.english})</span>
    </span>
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
    <span className={className} title={phrase.english}>
      <span lang={phrase.languageTag}>{phrase.text}</span>
      <span className="sr-only"> ({phrase.english})</span>
    </span>
  );
}
