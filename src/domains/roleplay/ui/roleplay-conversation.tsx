"use client";

import { useCallback, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Languages, MessageCircle, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import type { RoleplayDisplayMessage } from "@/domains/roleplay/model";

export function RoleplaySceneCard({
  message,
  isSpeaking,
  onSpeak,
  onStopSpeak,
}: {
  message: RoleplayDisplayMessage;
  isSpeaking: boolean;
  onSpeak: (text: string) => void;
  onStopSpeak: () => void;
}) {
  const [translationOpen, setTranslationOpen] = useState(false);

  const handleSpeak = useCallback(() => {
    if (isSpeaking) {
      onStopSpeak();
      return;
    }
    onSpeak(message.content);
  }, [isSpeaking, message.content, onSpeak, onStopSpeak]);

  return (
    <div className="flex justify-center">
      <div className="max-w-xl rounded-2xl border border-dashed border-border/70 bg-muted/35 px-4 py-3 text-center text-sm leading-6 text-muted-foreground">
        <div className="mb-1 flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wide">
          <MessageCircle className="size-3.5" />
          Scene
        </div>
        <div className="whitespace-pre-wrap">{message.content}</div>
        <div className="mt-2 flex items-center justify-center gap-1">
          <button
            type="button"
            onClick={handleSpeak}
            aria-label={isSpeaking ? "Stop scene audio" : "Listen to scene"}
            className={cn(
              "flex size-9 items-center justify-center rounded-full transition-colors",
              isSpeaking ? "text-primary" : "text-muted-foreground hover:text-primary",
            )}
          >
            {isSpeaking ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </button>
          {message.translation && (
            <button
              type="button"
              onClick={() => setTranslationOpen((open) => !open)}
              aria-label={translationOpen ? "Hide scene translation" : "Translate scene"}
              className={cn(
                "flex size-9 items-center justify-center rounded-full transition-colors",
                translationOpen ? "text-primary" : "text-muted-foreground hover:text-primary",
              )}
            >
              <Languages className="size-4" />
            </button>
          )}
        </div>
        <AnimatePresence initial={false}>
          {translationOpen && message.translation && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="overflow-hidden"
            >
              <div className="mt-2 border-t border-border/50 pt-2 text-xs normal-case tracking-normal text-muted-foreground/85">
                {message.translation}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
