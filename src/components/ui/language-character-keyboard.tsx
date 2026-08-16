"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Keyboard, X } from "lucide-react";

import type { LanguageCode } from "@/domains/learning-profile/ui/language-context";
import { ICON_BUTTON } from "@/constants/ui";
import { cn } from "@/lib/utils";

const SPECIAL_CHARACTERS: Record<LanguageCode, { label: string; characters: string[] }> = {
  it: { label: "Italian", characters: ["à", "è", "é", "ì", "ò", "ù"] },
  de: { label: "German", characters: ["ä", "ö", "ü", "ß"] },
  es: { label: "Spanish", characters: ["á", "é", "í", "ñ", "ó", "ú", "¿", "¡"] },
  fr: { label: "French", characters: ["à", "â", "ç", "é", "è", "ê", "ë", "î", "ï", "ô", "ù", "û", "ü", "œ"] },
};

export const LANGUAGE_CHARACTER_TRIGGER_CLASS = cn(
  ICON_BUTTON,
  "h-10 w-10 transition-[background-color,color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] hover:scale-[1.03]",
);

export function LanguageCharacterKeyboard({
  language,
  disabled = false,
  onInsert,
  panelClassName,
}: {
  language: LanguageCode;
  disabled?: boolean;
  onInsert: (character: string) => void;
  panelClassName?: string;
}) {
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const characterSet = SPECIAL_CHARACTERS[language];

  useEffect(() => {
    if (!open) return;
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsidePress);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePress);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  useEffect(() => setOpen(false), [language]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        aria-label={`${characterSet.label} special characters`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className={cn(
          LANGUAGE_CHARACTER_TRIGGER_CLASS,
          "grid place-items-center rounded-full hover:bg-muted active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
          open && "bg-primary-soft text-primary",
        )}
      >
        <Keyboard className="size-5" />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            role="group"
            aria-label={`${characterSet.label} characters`}
            initial={{ opacity: 0, transform: "translateY(4px) scale(0.97)" }}
            animate={{ opacity: 1, transform: "translateY(0) scale(1)" }}
            exit={{ opacity: 0, transform: "translateY(3px) scale(0.98)" }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              "absolute bottom-[calc(100%+0.6rem)] right-[-6rem] z-50 w-max max-w-[min(19rem,calc(100vw-2rem))] origin-bottom-right rounded-2xl border border-border/75 bg-background/98 p-2 shadow-xl backdrop-blur-xl sm:right-0",
              panelClassName,
            )}
          >
            <div className="mb-1 flex items-center justify-between gap-3 px-1">
              <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                {characterSet.label}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close special characters"
                className="grid size-6 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
              >
                <X className="size-3.5" />
              </button>
            </div>
            <div className="flex max-w-[17rem] flex-wrap gap-1.5">
              {characterSet.characters.map((character) => (
                <button
                  key={character}
                  type="button"
                  onClick={() => onInsert(character)}
                  className="grid size-9 place-items-center rounded-xl border border-border/70 bg-card text-base font-semibold text-foreground transition-[border-color,background-color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] hover:border-primary/35 hover:bg-primary-soft/60 active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
                >
                  {character}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
