"use client";

import { forwardRef, useLayoutEffect, useRef, type HTMLAttributes, type ReactNode, type RefObject } from "react";
import { usePresence, useReducedMotion } from "framer-motion";

// One physical panel travels between the trigger's bounds and its open bounds.
// Its contents keep their natural size while the outer shell changes dimensions.
export const TriggerMorph = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement> & {
  anchor: RefObject<HTMLElement | null>;
  narrow?: boolean;
  fadeContent?: boolean;
  persistentContent?: ReactNode;
  anchorPosition?: "start" | "center" | "end";
  responsiveSheet?: boolean;
}>(function TriggerMorph({ anchor, narrow = false, fadeContent = true, persistentContent, anchorPosition, responsiveSheet = false, children, style, ...props }, forwardedRef) {
  const panel = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const fadingContent = useRef<HTMLDivElement>(null);
  const [present, safeToRemove] = usePresence();
  const hasPersistentContent = persistentContent !== undefined && persistentContent !== null;
  const safeToRemoveRef = useRef(safeToRemove);
  safeToRemoveRef.current = safeToRemove;
  const reduced = useReducedMotion();
  const geometry = useRef<{ width: number; height: number; dx: number; dy: number; radius: string; openRadius: string; openWidth: number; openHeight: number } | null>(null);
  const interrupted = useRef<{ frame: Keyframe; opacity: string } | null>(null);

  useLayoutEffect(() => {
    const element = panel.current;
    const origin = anchor.current;
    const inner = content.current;
    const fadingInner = hasPersistentContent ? fadingContent.current : inner;
    if (!element || !origin || !inner || !fadingInner) return;
    let animation: Animation | undefined;
    let fade: Animation | undefined;
    let placement: Animation | undefined;
    const firstOpen = !geometry.current;
    const animate = () => {
    const sheet = Boolean(responsiveSheet && window.innerWidth < 640);
    if (!geometry.current) {
      const from = origin.getBoundingClientRect();
      if (narrow) {
        element.style.position = "fixed";
        element.style.left = `${from.left}px`;
        element.style.top = `${from.top}px`;
        element.style.width = `${from.width}px`;
      } else if (anchorPosition && !sheet) {
        const natural = element.getBoundingClientRect();
        const margin = window.innerWidth < 640 ? 12 : 20;
        const desiredLeft = anchorPosition === "start"
          ? from.left
          : anchorPosition === "end"
            ? from.right - natural.width
            : from.left + from.width / 2 - natural.width / 2;
        const left = Math.min(
          window.innerWidth - natural.width - margin,
          Math.max(margin, desiredLeft),
        );
        const top = Math.min(
          window.innerHeight - natural.height - margin,
          Math.max(margin, from.top),
        );
        element.style.left = `${left}px`;
        element.style.top = `${top}px`;
      }
      const to = element.getBoundingClientRect();
      const computed = getComputedStyle(element);
      geometry.current = {
        width: from.width, height: from.height,
        dx: from.left - to.left, dy: from.top - to.top,
        radius: pixelRadius(getComputedStyle(origin).borderRadius, from),
        openRadius: computed.borderRadius,
        openWidth: to.width, openHeight: to.height,
      };
      if (!sheet) inner.style.width = `${inner.getBoundingClientRect().width}px`;
      // Non-rail morphs keep the trigger's radius after the Web Animation is
      // cancelled. Otherwise the panel snaps back to its own class radius on
      // the final frame, even though the animation keyframe matched the
      // trigger.
      element.style.borderRadius = narrow || sheet ? computed.borderRadius : geometry.current.radius;
    }
    if (!sheet) inner.style.width = `${inner.getBoundingClientRect().width}px`;
    const g = geometry.current;
    const closed = sheet
      ? reduced ? { opacity: 0 } : { transform: "translateY(100%)" }
      : { width: `${g.width}px`, height: `${g.height}px`, transform: `translate(${g.dx}px, ${g.dy}px)`, borderRadius: g.radius };
    // Keep the shared element's identity through the whole transition. The
    // expanded surface should retain the trigger's corner radius instead of
    // snapping to whatever radius happens to be on the panel class.
    const opened = sheet
      ? reduced ? { opacity: 1 } : { transform: "translateY(0px)" }
      : {
        width: `${g.openWidth}px`,
        height: `${g.openHeight}px`,
        transform: "translate(0px, 0px)",
        borderRadius: narrow || sheet ? g.openRadius : g.radius,
      };
    const computed = getComputedStyle(element);
    const current = interrupted.current ?? {
      frame: sheet
        ? reduced ? { opacity: computed.opacity } : { transform: computed.transform }
        : { width: computed.width, height: computed.height, transform: computed.transform, borderRadius: computed.borderRadius },
      opacity: getComputedStyle(fadingInner).opacity,
    };
    interrupted.current = null;
    if (!sheet) origin.style.visibility = "hidden";
    const popper = element.parentElement;
    if (popper?.hasAttribute("data-radix-popper-content-wrapper")) {
      const transform = getComputedStyle(popper).transform;
      placement = popper.animate([{ transform }, { transform }], {
        duration: reduced ? 0 : 280,
        fill: "both",
      });
    }
    element.style.visibility = "visible";
    animation = element.animate([firstOpen ? closed : current.frame, present ? opened : closed], {
      duration: reduced ? (sheet ? 160 : 0) : 280,
      easing: sheet ? "cubic-bezier(0.32, 0.72, 0, 1)" : "cubic-bezier(0.83, 0, 0.17, 1)",
      fill: "both",
    });
    if (fadeContent && !sheet) {
      fade = fadingInner.animate([{ opacity: firstOpen ? 0 : current.opacity }, { opacity: present ? 1 : 0 }], {
        duration: reduced ? 0 : 220, fill: "both", easing: "ease-out",
      });
    }
    animation.onfinish = () => {
      if (!present) safeToRemoveRef.current?.();
      else {
        animation?.cancel();
        inner.style.width = "";
      }
    };
    };
    // Only initial placement needs a deferred measurement. Hiding an existing
    // panel here leaves a blank frame between the open and closing states.
    let timer: number | undefined;
    if (firstOpen) {
      element.style.visibility = "hidden";
      timer = window.setTimeout(animate, 0);
    } else {
      animate();
    }
    return () => {
      window.clearTimeout(timer);
      if (animation?.playState === "running") {
        const computed = getComputedStyle(element);
        interrupted.current = {
          frame: { width: computed.width, height: computed.height, transform: computed.transform, borderRadius: computed.borderRadius },
          opacity: getComputedStyle(fadingInner).opacity,
        };
      }
      animation?.cancel();
      fade?.cancel();
      placement?.cancel();
    };
  }, [anchor, anchorPosition, fadeContent, hasPersistentContent, narrow, present, reduced, responsiveSheet]);

  useLayoutEffect(() => {
    const origin = anchor.current;
    return () => { if (origin) origin.style.visibility = ""; };
  }, [anchor]);

  return <div {...props} ref={node => {
    panel.current = node;
    if (typeof forwardedRef === "function") forwardedRef(node);
    else if (forwardedRef) forwardedRef.current = node;
  }} style={{ ...style, overflow: "hidden", boxSizing: "border-box", minWidth: 0, transformOrigin: "top left" }}>
    <div ref={content}>
      {persistentContent}
      {hasPersistentContent ? <div ref={fadingContent}>{children}</div> : children}
    </div>
  </div>;
});

/**
 * A circular trigger reports "50%", which would turn the expanded panel into
 * an ellipse. Resolve it against the trigger's size so the panel keeps the
 * trigger's corner curve as a fixed pixel radius.
 */
function pixelRadius(radius: string, box: { width: number; height: number }) {
  if (!radius.includes("%")) return radius;
  const percent = Number.parseFloat(radius);
  if (!Number.isFinite(percent)) return radius;
  return `${(Math.min(box.width, box.height) * percent) / 100}px`;
}
