"use client";

import { type FormEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, HeartHandshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  L2_PROMISES,
  LEARNER_PROMISES,
  type CommitmentBeatId,
} from "./commitment-content";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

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

function PromiseList({ title, promises, startOrder }: {
  title: string;
  promises: string[];
  startOrder: number;
}) {
  return (
    <section className="border-t border-border/70 pt-4 sm:pt-5">
      <Reveal order={startOrder}>
        <h3 className="mb-3 text-sm font-semibold tracking-tight sm:text-base">{title}</h3>
      </Reveal>
      <div className="space-y-3">
        {promises.map((promise, index) => (
          <Reveal key={promise} order={startOrder + index + 1}>
            <div className="grid grid-cols-[1.25rem_1fr] gap-3 text-[0.95rem] leading-6 text-muted-foreground sm:text-base">
              <span className="mt-1 grid size-5 place-items-center rounded-full bg-success-soft text-success-foreground" aria-hidden="true">
                <Check className="size-3" strokeWidth={2.5} />
              </span>
              <p>{promise}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function CommitmentBeatCopy({ id, name }: { id: CommitmentBeatId; name: string }) {
  if (id === "honesty") {
    return (
      <div className="space-y-5 text-lg leading-8 text-muted-foreground sm:text-xl sm:leading-9">
        <Reveal order={1}><p><span className="font-semibold text-foreground">{name},</span> before we go any further, I want to be straight with you.</p></Reveal>
        <Reveal order={2}><p>This only works if we’re honest with each other from the start.</p></Reveal>
      </div>
    );
  }

  if (id === "messy") {
    return (
      <div className="space-y-5 text-lg leading-8 text-muted-foreground sm:text-xl sm:leading-9">
        <Reveal order={1}><p>Chaotic, some days. Things won’t click when you want them to.</p></Reveal>
        <Reveal order={2}><p>And then they’ll click when you least expect it.</p></Reveal>
        <Reveal order={3}><p className="font-medium text-foreground">That doesn’t mean you’re bad at this. It means you’re learning.</p></Reveal>
      </div>
    );
  }

  if (id === "support") {
    return (
      <div className="space-y-5 text-lg leading-8 text-muted-foreground sm:text-xl sm:leading-9">
        <Reveal order={1}><p>I won’t pretend it’s going to be easy. But I will make sure you’re never doing it alone.</p></Reveal>
        <div className="border-l-2 border-primary/45 pl-5 sm:pl-6">
          <Reveal order={2}><p>I’ll remember what trips you up.</p></Reveal>
          <Reveal order={3}><p>I’ll notice the things you keep stepping around.</p></Reveal>
          <Reveal order={4}><p>I’ll push, gently, when you need pushing—and back off when you don’t.</p></Reveal>
        </div>
      </div>
    );
  }

  if (id === "real-talk") {
    return (
      <div className="space-y-5 text-lg leading-8 text-muted-foreground sm:text-xl sm:leading-9">
        <Reveal order={1}><p>I’m a little green guy with two eyes and no arms.</p></Reveal>
        <Reveal order={2}><p>But you learning this language is kind of my whole thing.</p></Reveal>
        <Reveal order={3}><p className="font-medium text-foreground">I take it seriously—even if I look ridiculous doing it.</p></Reveal>
      </div>
    );
  }

  if (id === "deal") {
    return (
      <div className="grid gap-6 md:grid-cols-2 md:gap-8">
        <PromiseList title="I promise" promises={L2_PROMISES} startOrder={1} />
        <PromiseList title="I need you to promise" promises={LEARNER_PROMISES} startOrder={5} />
      </div>
    );
  }

  return null;
}

export function CommitmentSignature({ value, onChange, onSign, disabled }: {
  value: string;
  onChange: (value: string) => void;
  onSign: () => void;
  disabled: boolean;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!disabled) onSign();
  };

  return (
    <form onSubmit={submit} className="space-y-7">
      <Reveal order={1}>
        <p className="max-w-xl text-lg leading-8 text-muted-foreground sm:text-xl sm:leading-9">
          Sign your name below, and let’s begin. I’ll bring the patience. You bring the nerve to keep trying.
        </p>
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
