"use client";

import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { ICON_BUTTON, SURFACE_CARD } from "@/constants/ui";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";
export { LanguageCharacterKeyboard as ComposerLanguageCharacters } from "@/components/ui/language-character-keyboard";

export const COMPOSER_SURFACE_CLASS = cn(
  SURFACE_CARD,
  "relative z-20 flex min-h-[66px] items-end rounded-[28px] bg-background/95 py-1.5 backdrop-blur-2xl",
  "transition-[border-color,box-shadow,opacity] duration-[var(--duration-ui)] ease-[var(--ease-out-quint)]",
  "hover:shadow-md focus-within:ring-2 focus-within:ring-primary/20",
);

export const COMPOSER_EMBEDDED_SURFACE_CLASS = cn(
  COMPOSER_SURFACE_CLASS,
  "!rounded-t-none !rounded-b-[29px] !border-0 !bg-transparent !shadow-none !backdrop-blur-none hover:!shadow-none focus-within:!ring-0",
);

export const COMPOSER_MIC_CLASS = cn(
  ICON_BUTTON,
  "h-10 w-10 transition-[background-color,color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)]",
);

export const COMPOSER_ATTACH_CLASS = cn(
  ICON_BUTTON,
  "ml-2 mb-[7px] size-10 shrink-0 rounded-full transition-transform duration-[var(--duration-press)] ease-[var(--ease-out-quint)] active:scale-[0.97]",
);

export function ComposerIdlePrompt({
  text,
}: {
  text: string;
}) {
  if (!text) return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center px-2 text-[16px] leading-6 text-muted-foreground/70 sm:px-6"
    >
      <span className="truncate">{text}</span>
    </div>
  );
}

export const COMPOSER_SEND_CLASS =
  "h-12 w-12 rounded-full shadow-sm transition-[background-color,color,box-shadow,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] active:scale-[0.96] motion-reduce:active:scale-100";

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
          transition={{ duration: 0.16, ease: MOTION_EASE_OUT }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
