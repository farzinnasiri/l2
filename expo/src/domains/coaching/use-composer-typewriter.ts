"use client";

import { useEffect, useState } from "react";

export function useComposerTypewriter(prompts: readonly string[], active: boolean, reduceMotion: boolean) {
  const [displayed, setDisplayed] = useState("");

  useEffect(() => {
    if (!active || prompts.length === 0) {
      setDisplayed("");
      return;
    }
    if (reduceMotion) {
      setDisplayed(prompts[0] ?? "");
      return;
    }
    let index = 0;
    let timer: ReturnType<typeof setTimeout>;
    const type = () => {
      const prompt = prompts[index] ?? "";
      let length = 0;
      setDisplayed("");
      const tick = () => {
        length += 1;
        setDisplayed(prompt.slice(0, length));
        timer = setTimeout(() => {
          if (length < prompt.length) tick();
          else {
            index = (index + 1) % prompts.length;
            type();
          }
        }, length < prompt.length ? 65 : 2800);
      };
      tick();
    };
    type();
    return () => clearTimeout(timer);
  }, [active, prompts, reduceMotion]);

  return displayed;
}
