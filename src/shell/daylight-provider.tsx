"use client";

import { useEffect } from "react";
import { daylightAt, daylightVariables, millisecondsToNextHour } from "./daylight";

/**
 * Lights the whole app from the learner's local clock. Opening L2 at 7am and at
 * 11pm should not look identical.
 */
export function DaylightProvider() {
  useEffect(() => {
    let timer: number | undefined;

    const apply = () => {
      const now = new Date();
      const hour = now.getHours() + now.getMinutes() / 60;
      const variables = daylightVariables(daylightAt(hour));
      for (const [name, value] of Object.entries(variables)) {
        document.documentElement.style.setProperty(name, value);
      }
      // Re-light on the hour so a session open at dusk still changes.
      timer = window.setTimeout(apply, millisecondsToNextHour(now) + 1_000);
    };

    apply();
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  return null;
}
