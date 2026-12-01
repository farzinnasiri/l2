import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import type { Id } from "@backend/_generated/dataModel";
import { readClock, writeClock } from "./examination-clock-storage";

export function useExaminationClock(id: Id<"examinations">, running: boolean) {
  const key = `l2-examination-active-ms:${id}`;
  const [milliseconds, setMilliseconds] = useState(() => {
    try {
      return Number(readClock(key)) || 0;
    } catch {
      return 0;
    }
  });
  const elapsed = useRef(milliseconds);
  useEffect(() => {
    if (!running) return;
    let since = AppState.currentState === "active" ? Date.now() : null;
    function tick() {
      if (since === null) return;
      const now = Date.now();
      elapsed.current += Math.max(0, now - since);
      since = now;
      setMilliseconds(elapsed.current);
      try {
        writeClock(key, String(elapsed.current));
      } catch {
        // The local timer is supplementary to the saved Examination.
      }
    }
    const timer = setInterval(tick, 1000);
    const subscription = AppState.addEventListener("change", (state) => {
      tick();
      since = state === "active" ? Date.now() : null;
    });
    return () => {
      tick();
      subscription.remove();
      clearInterval(timer);
    };
  }, [key, running]);
  return Math.floor(milliseconds / 1000);
}
