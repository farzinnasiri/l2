"use client";

import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { ICON_BUTTON, SURFACE_CARD } from "@/constants/ui";
export { LanguageCharacterKeyboard as ComposerLanguageCharacters } from "@/components/ui/language-character-keyboard";

export const COMPOSER_SURFACE_CLASS = cn(
  SURFACE_CARD,
  "relative z-20 flex min-h-[66px] items-end rounded-[28px] bg-background/95 py-1.5 backdrop-blur-2xl",
  "transition-[border-color,box-shadow,opacity] duration-[var(--duration-ui)] ease-[var(--ease-out-quint)]",
  "hover:shadow-md focus-within:ring-2 focus-within:ring-primary/20",
);

export const COMPOSER_MIC_CLASS = cn(
  ICON_BUTTON,
  "h-10 w-10 transition-[background-color,color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] hover:scale-[1.03]",
);

export const COMPOSER_ATTACH_CLASS = cn(
  ICON_BUTTON,
  "ml-2 mb-[7px] size-10 shrink-0 rounded-full transition-transform duration-[var(--duration-press)] ease-[var(--ease-out-quint)] active:scale-[0.97]",
);

export function ComposerIdlePrompt({
  text,
  complete,
}: {
  text: string;
  complete: boolean;
}) {
  if (!text) return null;
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 flex items-center px-2 text-[16px] sm:px-6",
        complete ? "text-muted-foreground/80" : "text-muted-foreground/60",
      )}
    >
      <span className="truncate">
        {text}
        {!complete && <span className="ml-px inline-block h-[1.05em] w-px translate-y-px animate-pulse bg-current align-middle motion-reduce:animate-none" />}
      </span>
    </div>
  );
}

export const COMPOSER_SEND_CLASS =
  "h-12 w-12 rounded-full shadow-sm transition-[background-color,color,box-shadow,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] hover:scale-[1.03]";

export function ComposerSendReveal({
  visible,
  children,
  removeFromLayoutOnExit = false,
}: {
  visible: boolean;
  children: ReactNode;
  removeFromLayoutOnExit?: boolean;
}) {
  return (
    <AnimatePresence initial={false} mode={removeFromLayoutOnExit ? "popLayout" : "sync"}>
      {visible && (
        <motion.div
          layout={removeFromLayoutOnExit}
          initial={{ scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.96, opacity: 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
