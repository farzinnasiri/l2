"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useReducedMotion } from "framer-motion";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { FEATURES } from "@/constants/features";
import { useActiveL2Surface } from "@/domains/l2-presence/client/presence-context";
import { OmnipresentCoach } from "@/domains/l2-presence/ui/omnipresent-coach";
import { shouldShowFloatingDock } from "@/shell/navigation-visibility";
import { coachSurfaceScopeKey } from "@/domains/l2-presence/model";
import { L2Face } from "@/platform/sensory/l2-face/l2-face";
import { companionEdgePlacement } from "@/platform/sensory/l2-face/draggable-l2-companion";
import {
  COMPANION_FLIGHT_DONE,
  COMPANION_FLIGHT_MS,
  COMPANION_FLIGHT_START,
  peekCompanionOrigin,
  takeCompanionOrigin,
  type CompanionFlightOrigin,
} from "@/platform/sensory/l2-face/companion-flight";

function presenceSize() {
  return Math.min(82, Math.max(58, window.innerWidth * 0.14));
}

function CompanionFlight() {
  const reduceMotion = useReducedMotion();
  const flyingRef = useRef(false);
  const [flight, setFlight] = useState<{
    from: CompanionFlightOrigin;
    left: number;
    top: number;
    scale: number;
  } | null>(null);

  useEffect(() => {
    const start = () => {
      if (!FEATURES.COACH_FACE_ENABLED || !FEATURES.OMNIPRESENT_COACH_AI_ENABLED) return;
      if (flyingRef.current) return;
      const from = peekCompanionOrigin();
      if (!from) return;
      flyingRef.current = true;
      const size = presenceSize();
      const dest = companionEdgePlacement(size, size);
      const home = document.querySelector("[data-l2-home-face]");
      if (home instanceof HTMLElement) home.style.visibility = "hidden";
      if (reduceMotion) {
        flyingRef.current = false;
        takeCompanionOrigin();
        window.dispatchEvent(new Event(COMPANION_FLIGHT_DONE));
        return;
      }
      setFlight({ from, left: dest.left, top: dest.top, scale: size / from.width });
    };
    window.addEventListener(COMPANION_FLIGHT_START, start);
    return () => window.removeEventListener(COMPANION_FLIGHT_START, start);
  }, [reduceMotion]);

  const nodeRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!flight) return;
    const node = nodeRef.current;
    if (!node) return;
    const from = `translate(${flight.from.left}px, ${flight.from.top}px) scale(1)`;
    const to = `translate(${flight.left}px, ${flight.top}px) scale(${flight.scale})`;
    node.style.transform = from;
    const animation = node.animate(
      [{ transform: from }, { transform: to }],
      { duration: COMPANION_FLIGHT_MS, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" },
    );
    animation.onfinish = () => {
      flyingRef.current = false;
      takeCompanionOrigin();
      setFlight(null);
      window.dispatchEvent(new Event(COMPANION_FLIGHT_DONE));
    };
    return () => animation.cancel();
  }, [flight]);

  if (!flight) return null;

  return (
    <div
      ref={nodeRef}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[70]"
      style={{
        width: flight.from.width,
        transformOrigin: "top left",
        transform: `translate(${flight.from.left}px, ${flight.from.top}px) scale(1)`,
      }}
    >
      <L2Face expression="neutral" size="companion" />
    </div>
  );
}

export function PersistentL2Companion() {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const { experience, surface, activation } = useActiveL2Surface();
  const [holdForFlight, setHoldForFlight] = useState(false);
  const previousPath = useRef(pathname);
  const onEdgePage = pathname !== "/home" && pathname !== "/chat";
  const visible = FEATURES.COACH_FACE_ENABLED
    && FEATURES.OMNIPRESENT_COACH_AI_ENABLED
    && onEdgePage
    && Boolean(experience && surface)
    && shouldShowFloatingDock({
      pathname,
      authLoading: loading,
      signedIn: Boolean(user),
    });

  useEffect(() => {
    const start = () => setHoldForFlight(true);
    const done = () => setHoldForFlight(false);
    window.addEventListener(COMPANION_FLIGHT_START, start);
    window.addEventListener(COMPANION_FLIGHT_DONE, done);
    return () => {
      window.removeEventListener(COMPANION_FLIGHT_START, start);
      window.removeEventListener(COMPANION_FLIGHT_DONE, done);
    };
  }, []);

  useEffect(() => {
    const fromHome = previousPath.current === "/home" || previousPath.current === "/chat";
    previousPath.current = pathname;
    if (fromHome && onEdgePage && peekCompanionOrigin() && !holdForFlight) {
      window.dispatchEvent(new Event(COMPANION_FLIGHT_START));
    }
  }, [holdForFlight, onEdgePage, pathname]);

  useEffect(() => {
    if (!holdForFlight) return;
    const fallback = window.setTimeout(() => setHoldForFlight(false), COMPANION_FLIGHT_MS + 80);
    return () => window.clearTimeout(fallback);
  }, [holdForFlight]);

  // Layer policy: the companion floats above pages and full-screen readers,
  // but yields to modal dialogs. Radix modals mark every other body child
  // aria-hidden; this layer then also becomes invisible and non-interactive.
  return (
    <div
      data-l2-companion-layer
      className="contents [&[aria-hidden=true]]:pointer-events-none [&[aria-hidden=true]]:invisible"
    >
      <CompanionFlight />
      {visible && !holdForFlight && experience && surface ? (
        <OmnipresentCoach
          key={experience.scopeKey}
          experience={experience}
          surface={surface}
          scopeKey={coachSurfaceScopeKey(surface)}
          activation={activation}
        />
      ) : null}
    </div>
  );
}
