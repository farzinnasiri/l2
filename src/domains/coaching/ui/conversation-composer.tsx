"use client";

import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";
import styles from "./conversation-composer.module.css";
import { ArrowUp, Loader2, Mic, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LiveWaveform } from "@/platform/audio/live-waveform";
import { isLanguageCode } from "@/domains/learning-profile/languages";
import { cn } from "@/lib/utils";
import { COMPOSER_EMBEDDED_SURFACE_CLASS, COMPOSER_MIC_CLASS, COMPOSER_SEND_CLASS, COMPOSER_SURFACE_CLASS, ComposerIdlePrompt, ComposerLanguageCharacters, ComposerSendReveal } from "./composer-parts";

/** The conversation editor used by chat, sessions and life encounters. Surface-specific actions stay in slots. */
export function ConversationComposer({
  value, onChange, onSend, language, direction, placeholder, label = "Message L2", id,
  inputRef, onInsertCharacter, leading, templateEditor, idlePrompt, actions,
  isRecording = false, audioStream, duration = 0, onVoice, onCancelRecording,
  processing = false, sending = false, loading = false, sendBlocked = false,
  embedded = false, className, maxLength, layoutDependency,
}: {
  value: string; onChange: (value: string) => void; onSend: () => void;
  language: string; direction?: "ltr" | "rtl"; placeholder?: string; label?: string; id?: string;
  inputRef?: RefObject<HTMLTextAreaElement | null>; onInsertCharacter: (character: string) => void;
  leading?: ReactNode; templateEditor?: ReactNode; idlePrompt?: string; actions?: ReactNode;
  isRecording?: boolean; audioStream?: MediaStream | null; duration?: number;
  onVoice: () => void; onCancelRecording: () => void;
  processing?: boolean; sending?: boolean; loading?: boolean; sendBlocked?: boolean;
  embedded?: boolean; className?: string; maxLength?: number; layoutDependency?: unknown;
}) {
  const reduceMotion = useReducedMotion();
  const ownRef = useRef<HTMLTextAreaElement>(null);
  const editorRef = inputRef ?? ownRef;
  useLayoutEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    let width = editor.clientWidth;
    const resize = () => {
      editor.style.height = "0px";
      const height = editor.scrollHeight;
      editor.style.height = `${Math.min(height, 200)}px`;
      editor.style.overflowY = height > 200 ? "auto" : "hidden";
    };
    resize();
    const observer = new ResizeObserver(() => {
      if (width !== editor.clientWidth) { width = editor.clientWidth; resize(); }
    });
    observer.observe(editor);
    return () => observer.disconnect();
  }, [value, templateEditor, isRecording, editorRef]);
  const blocked = processing || sending || loading || isRecording || sendBlocked || !value.trim();
  function send() { if (!blocked) onSend(); }
  return <motion.div layout={reduceMotion || layoutDependency === undefined ? false : "position"} layoutDependency={layoutDependency} transition={{ layout: { duration: .28, ease: MOTION_EASE_OUT } }} className={cn(embedded ? COMPOSER_EMBEDDED_SURFACE_CLASS : COMPOSER_SURFACE_CLASS, styles.surface, className)}>
    {isRecording && audioStream ? <div className="flex h-[54px] min-w-0 flex-1 items-center gap-2 self-center px-4">
      <Button variant="ghost" size="icon" aria-label="Cancel dictation" onClick={onCancelRecording}><X size={16} /></Button>
      <LiveWaveform audioStream={audioStream} duration={duration} onStop={onVoice} onCancel={onCancelRecording} />
      <span className="text-xs tabular-nums text-muted-foreground">{Math.floor(duration / 60)}:{String(Math.floor(duration % 60)).padStart(2, "0")}</span>
    </div> : <>{leading}{templateEditor ?? <div className={cn("relative min-w-0 flex-1 self-center", styles.writing)}>
      <textarea ref={editorRef} id={id} placeholder={idlePrompt ? "" : placeholder} aria-label={label} value={value} onChange={event => onChange(event.target.value)} onKeyDown={event => {
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send(); }
      }} enterKeyHint="send" lang={language} dir={direction} maxLength={maxLength} disabled={processing || loading}
        className="block min-h-[54px] max-h-[200px] w-full min-w-0 flex-1 resize-none appearance-none self-center overflow-y-hidden border-0 bg-transparent px-2 py-[15px] text-[16px] leading-6 shadow-none outline-none placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-0 sm:px-6" />
      {idlePrompt && !value && <ComposerIdlePrompt text={idlePrompt} />}
    </div>}</>}
    <div className={cn("mb-[3px] flex h-12 shrink-0 items-center gap-2 pr-2", styles.actions)}>
      {actions}
      {isLanguageCode(language) && <ComposerLanguageCharacters language={language} disabled={processing || sending || loading || isRecording} onInsert={onInsertCharacter} />}
      <Button type="button" onClick={onVoice} size="icon" disabled={processing || sending || loading} variant={isRecording ? "default" : "ghost"} className={cn(COMPOSER_MIC_CLASS, !isRecording && "hover:bg-muted")}>
        {processing ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /> : isRecording ? <Square className="h-4 w-4 fill-current" /> : <Mic className="h-5 w-5 text-muted-foreground" />}
        <span className="sr-only">{processing ? "Processing..." : isRecording ? "Stop dictating" : "Dictate a message"}</span>
      </Button>
      <ComposerSendReveal visible={Boolean(value.trim())}>
        <Button type="button" onClick={send} size="icon" disabled={blocked} className={COMPOSER_SEND_CLASS}>
          {sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowUp className="h-6 w-6 stroke-[2.5px]" />}<span className="sr-only">Send</span>
        </Button>
      </ComposerSendReveal>
    </div>
  </motion.div>;
}
