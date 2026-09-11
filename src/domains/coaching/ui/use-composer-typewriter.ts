"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { typewriterStepDelay } from "@/domains/coaching/composer-idle-prompts";

export function useComposerTypewriter(prompts: readonly string[], active: boolean) {
  const reduceMotion = useReducedMotion();
  const [displayed, setDisplayed] = useState("");
  const [complete, setComplete] = useState(false);
  const [full, setFull] = useState("");
  const indexRef = useRef(0);

  useEffect(() => {
    if (!active || prompts.length === 0) {
      setDisplayed("");
      setComplete(false);
      setFull("");
      return;
    }

    let cancelled = false;
    let timeout: number | null = null;
    let deleting = false;
    let length = 0;
    indexRef.current = indexRef.current % prompts.length;

    const currentPrompt = () => prompts[indexRef.current] ?? "";
    setFull(currentPrompt());

    const schedule = (delay: number, work: () => void) => {
      timeout = window.setTimeout(() => {
        if (!cancelled) work();
      }, delay);
    };

    const tick = () => {
      const full = currentPrompt();
      if (reduceMotion) {
        setDisplayed(full);
        setComplete(true);
        schedule(4000, () => {
          indexRef.current = (indexRef.current + 1) % prompts.length;
          setFull(prompts[indexRef.current] ?? "");
          tick();
        });
        return;
      }

      if (!deleting) {
        if (length >= full.length) {
          setComplete(true);
          schedule(4200 + Math.floor(Math.random() * 1400), () => {
            deleting = true;
            setComplete(false);
            tick();
          });
          return;
        }
        length += 1;
        setDisplayed(full.slice(0, length));
        schedule(typewriterStepDelay({ deleting: false, nextChar: full[length] ?? null }), tick);
        return;
      }

      if (length <= 0) {
        deleting = false;
        indexRef.current = (indexRef.current + 1) % prompts.length;
        setFull(prompts[indexRef.current] ?? "");
        setDisplayed("");
        schedule(420, tick);
        return;
      }
      length -= 1;
      setDisplayed(currentPrompt().slice(0, length));
      schedule(typewriterStepDelay({ deleting: true, nextChar: null }), tick);
    };

    tick();
    return () => {
      cancelled = true;
      if (timeout !== null) window.clearTimeout(timeout);
    };
  }, [active, prompts, reduceMotion]);

  return { displayed, complete, full };
}
