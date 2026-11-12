"use client";

import { type FormEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, HeartHandshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  L2_PROMISES,
  LEARNER_PROMISES,
  type CommitmentBeatId,
} from "./commitment-content";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

const EASE_OUT = MOTION_EASE_OUT;

function wordCount(value: string) {
  return value.trim().split(/\s+/).length;
}

function activeNarrationRegion(progress: number, regions: readonly string[], leadWords = 0) {
  const weights = regions.map(wordCount);
  const spokenWords = progress * (leadWords + weights.reduce((total, weight) => total + weight, 0));
  let boundary = leadWords;
  for (let index = 0; index < weights.length; index += 1) {
    boundary += weights[index];
    if (spokenWords <= boundary) return index;
  }
  return Math.max(0, regions.length - 1);
}

function NarrationFocus({ active, narrationSpeaking, children, className }: {
  active: boolean;
  narrationSpeaking: boolean;
  children: ReactNode;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      animate={{ opacity: narrationSpeaking && !active ? 0.48 : 1 }}
      transition={{ duration: reduceMotion ? 0.01 : 0.28, ease: EASE_OUT }}
      className={cn("relative", className)}
      data-narration-focus={active && narrationSpeaking ? "active" : undefined}
    >
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-3 -inset-y-2 rounded-xl bg-primary/[0.07] ring-1 ring-primary/20"
        initial={false}
        animate={{
          opacity: active && narrationSpeaking ? 1 : 0,
          scale: active && narrationSpeaking ? 1 : 0.985,
        }}
        transition={{ duration: reduceMotion ? 0.01 : 0.3, ease: EASE_OUT }}
      />
      <div className="relative">{children}</div>
    </motion.div>
  );
}

function FocusedReveal({ order, active, narrationSpeaking, children }: {
  order: number;
  active: boolean;
  narrationSpeaking: boolean;
  children: ReactNode;
}) {
  return (
    <Reveal order={order}>
      <NarrationFocus active={active} narrationSpeaking={narrationSpeaking}>
        {children}
      </NarrationFocus>
    </Reveal>
  );
}

function Reveal({ order, children, className }: {
  order: number;
  children: ReactNode;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, delay: reduceMotion ? 0 : order * 0.11, ease: EASE_OUT }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function PromiseList({ title, promises, startOrder, activeIndex, narrationSpeaking }: {
  title: string;
  promises: string[];
  startOrder: number;
  activeIndex: number;
  narrationSpeaking: boolean;
}) {
  return (
    <section className="border-t border-border/70 pt-4 sm:pt-5">
      <Reveal order={startOrder}>
        <h3 className="mb-3 text-sm font-semibold tracking-tight sm:text-base">{title}</h3>
      </Reveal>
      <div className="space-y-3">
        {promises.map((promise, index) => (
          <FocusedReveal
            key={promise}
            order={startOrder + index + 1}
            active={activeIndex === index}
            narrationSpeaking={narrationSpeaking}
          >
            <div className="grid grid-cols-[1.25rem_1fr] gap-3 text-[0.95rem] leading-6 text-muted-foreground sm:text-base">
              <span className="mt-1 grid size-5 place-items-center rounded-full bg-success-soft text-success-foreground" aria-hidden="true">
                <Check className="size-3" strokeWidth={2.5} />
              </span>
              <p>{promise}</p>
            </div>
          </FocusedReveal>
        ))}
      </div>
    </section>
  );
}

export function CommitmentBeatCopy({ id, name, narrationProgress, narrationSpeaking }: {
  id: CommitmentBeatId;
  name: string;
  narrationProgress: number;
  narrationSpeaking: boolean;
}) {
  if (id === "honesty") {
    const opening = " before we go any further, I want to be straight with you.";
    const regions = [
      `${name},${opening}`,
      "This only works if we’re honest with each other from the start.",
    ];
    const active = activeNarrationRegion(narrationProgress, regions);
    return (
      <div className="space-y-5 text-lg leading-8 text-muted-foreground sm:text-xl sm:leading-9">
        <FocusedReveal order={1} active={active === 0} narrationSpeaking={narrationSpeaking}>
          <p><span className="font-semibold text-foreground">{name},</span>{opening}</p>
        </FocusedReveal>
        <FocusedReveal order={2} active={active === 1} narrationSpeaking={narrationSpeaking}>
          <p>{regions[1]}</p>
        </FocusedReveal>
      </div>
    );
  }

  if (id === "messy") {
    const regions = [
      "Chaotic, some days. Things won’t click when you want them to.",
      "And then they’ll click when you least expect it.",
      "That doesn’t mean you’re bad at this. It means you’re learning.",
    ];
    const active = activeNarrationRegion(narrationProgress, regions, 5);
    return (
      <div className="space-y-5 text-lg leading-8 text-muted-foreground sm:text-xl sm:leading-9">
        <FocusedReveal order={1} active={active === 0} narrationSpeaking={narrationSpeaking}>
          <p>{regions[0]}</p>
        </FocusedReveal>
        <FocusedReveal order={2} active={active === 1} narrationSpeaking={narrationSpeaking}>
          <p>{regions[1]}</p>
        </FocusedReveal>
        <FocusedReveal order={3} active={active === 2} narrationSpeaking={narrationSpeaking}>
          <p className="font-medium text-foreground">{regions[2]}</p>
        </FocusedReveal>
      </div>
    );
  }

  if (id === "support") {
    const regions = [
      "I won’t pretend it’s going to be easy. But I will make sure you’re never doing it alone.",
      "I’ll remember what trips you up.",
      "I’ll notice the things you keep stepping around.",
      "I’ll push, gently, when you need pushing—and back off when you don’t.",
    ];
    const active = activeNarrationRegion(narrationProgress, regions);
    return (
      <div className="space-y-5 text-lg leading-8 text-muted-foreground sm:text-xl sm:leading-9">
        <FocusedReveal order={1} active={active === 0} narrationSpeaking={narrationSpeaking}>
          <p>{regions[0]}</p>
        </FocusedReveal>
        <div className="border-l-2 border-primary/45 pl-5 sm:pl-6">
          <FocusedReveal order={2} active={active === 1} narrationSpeaking={narrationSpeaking}>
            <p>{regions[1]}</p>
          </FocusedReveal>
          <FocusedReveal order={3} active={active === 2} narrationSpeaking={narrationSpeaking}>
            <p>{regions[2]}</p>
          </FocusedReveal>
          <FocusedReveal order={4} active={active === 3} narrationSpeaking={narrationSpeaking}>
            <p>{regions[3]}</p>
          </FocusedReveal>
        </div>
      </div>
    );
  }

  if (id === "real-talk") {
    const regions = [
      "I’m a little green guy with two eyes and no arms.",
      "But you learning this language is kind of my whole thing.",
      "I take it seriously—even if I look ridiculous doing it.",
    ];
    const active = activeNarrationRegion(narrationProgress, regions, 3);
    return (
      <div className="space-y-5 text-lg leading-8 text-muted-foreground sm:text-xl sm:leading-9">
        <FocusedReveal order={1} active={active === 0} narrationSpeaking={narrationSpeaking}>
          <p>{regions[0]}</p>
        </FocusedReveal>
        <FocusedReveal order={2} active={active === 1} narrationSpeaking={narrationSpeaking}>
          <p>{regions[1]}</p>
        </FocusedReveal>
        <FocusedReveal order={3} active={active === 2} narrationSpeaking={narrationSpeaking}>
          <p className="font-medium text-foreground">{regions[2]}</p>
        </FocusedReveal>
      </div>
    );
  }

  if (id === "deal") {
    const regions = [...L2_PROMISES, ...LEARNER_PROMISES];
    const active = activeNarrationRegion(narrationProgress, regions, 11);
    return (
      <div className="grid gap-6 md:grid-cols-2 md:gap-8">
        <PromiseList
          title="I promise"
          promises={L2_PROMISES}
          startOrder={1}
          activeIndex={active}
          narrationSpeaking={narrationSpeaking}
        />
        <PromiseList
          title="I need you to promise"
          promises={LEARNER_PROMISES}
          startOrder={5}
          activeIndex={active - L2_PROMISES.length}
          narrationSpeaking={narrationSpeaking}
        />
      </div>
    );
  }

  return null;
}

export function CommitmentSignature({ value, onChange, onSign, disabled, narrationSpeaking }: {
  value: string;
  onChange: (value: string) => void;
  onSign: () => void;
  disabled: boolean;
  narrationSpeaking: boolean;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!disabled) onSign();
  };

  return (
    <form onSubmit={submit} className="space-y-7">
      <Reveal order={1}>
        <NarrationFocus active narrationSpeaking={narrationSpeaking}>
          <p className="max-w-xl text-lg leading-8 text-muted-foreground sm:text-xl sm:leading-9">
            Sign your name below, and let’s begin. I’ll bring the patience. You bring the nerve to keep trying.
          </p>
        </NarrationFocus>
      </Reveal>

      <Reveal order={2}>
        <label htmlFor="commitment-signature" className="mb-3 block text-sm font-semibold text-foreground">
          Your signature
        </label>
        <div className="relative border-b-2 border-foreground/80 pb-2 focus-within:border-primary">
          <input
            id="commitment-signature"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            autoComplete="name"
            maxLength={80}
            placeholder="Type your name"
            className="h-14 w-full bg-transparent pr-12 text-3xl font-semibold italic tracking-[-0.035em] text-foreground outline-none placeholder:text-muted-foreground/45 sm:h-16 sm:text-4xl"
          />
          <AnimatePresence>
            {!disabled && (
              <motion.span
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.18, ease: EASE_OUT }}
                className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-success-soft text-success-foreground"
                aria-hidden="true"
              >
                <Check className="size-4" strokeWidth={2.5} />
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">Type it yourself. That’s the point.</p>
      </Reveal>

      <Reveal order={3} className="flex items-center justify-between gap-4 border-t border-border/70 pt-6">
        <span className="text-sm font-medium text-muted-foreground">— L2 💚</span>
        <Button
          type="submit"
          size="lg"
          disabled={disabled}
          className="h-12 rounded-full px-6 text-base font-semibold shadow-lg shadow-primary/15 sm:px-8"
        >
          Make the deal
          <HeartHandshake className="size-5" />
        </Button>
      </Reveal>
    </form>
  );
}
