"use client";

import { motion, useReducedMotion } from "framer-motion";
import { MessageMarkdown } from "@/components/ui/message-markdown";
import { cn } from "@/lib/utils";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

export function CompactCoachMessage({
  speaker,
  text,
  pending = false,
  animateEntrance = true,
  className,
}: {
  speaker: "learner" | "l2";
  text: string;
  pending?: boolean;
  animateEntrance?: boolean;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      layout
      initial={!animateEntrance || reduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reduceMotion ? 0 : 0.24,
        ease: MOTION_EASE_OUT,
      }}
      className={cn(
        "w-fit max-w-[86%] rounded-2xl px-3.5 py-2.5 text-sm leading-5",
        speaker === "learner"
          ? "ml-auto rounded-br-md bg-primary text-primary-foreground"
          : "rounded-bl-md bg-muted text-foreground",
        className,
      )}
    >
      <motion.div
        key={pending ? "thinking" : "content"}
        initial={animateEntrance && !reduceMotion ? { opacity: 0 } : false}
        animate={{ opacity: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.2 }}
      >
        {pending ? (
          <div
            className="flex h-5 items-center gap-1"
            role="status"
            aria-label="L2 is thinking"
          >
            {[0, 1, 2].map((dot) => (
              <motion.span
                key={dot}
                className="size-1.5 rounded-full bg-muted-foreground/65"
                animate={reduceMotion ? undefined : { y: [0, -3, 0] }}
                transition={{
                  duration: 0.8,
                  repeat: Infinity,
                  delay: dot * 0.12,
                }}
              />
            ))}
          </div>
        ) : speaker === "l2" ? (
          <MessageMarkdown>{text}</MessageMarkdown>
        ) : (
          <span className="whitespace-pre-wrap">{text}</span>
        )}
      </motion.div>
    </motion.div>
  );
}
