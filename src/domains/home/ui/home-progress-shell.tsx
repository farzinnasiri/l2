"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import styles from "./home-progress-shell.module.css";

export function HomeProgressShell({ open, onContainerChange, children }: {
  open: boolean;
  onContainerChange: (container: HTMLDivElement | null) => void;
  children: ReactNode;
}) {
  const anchor = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState({ offset: 0, extent: 0 });

  useLayoutEffect(() => {
    const card = anchor.current;
    if (!card) return;
    const placePanel = () => {
      const extent = open ? Math.min(320, window.innerWidth - 48) : 0;
      const offset = !open || window.innerWidth < 640 ? 0 : -Math.max(
        0, card.getBoundingClientRect().right + extent + 16 - window.innerWidth,
      );
      setLayout({ offset, extent });
    };
    placePanel();
    const observer = new ResizeObserver(placePanel);
    observer.observe(card);
    window.addEventListener("resize", placePanel);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", placePanel);
    };
  }, [open]);

  return (
    <div ref={anchor}>
      <div className={styles.frame} style={{ transform: `translateX(${layout.offset}px)` }}>
        <div className={styles.shell} style={{ "--goals-extent": `${layout.extent}px` } as CSSProperties}>
          <div className={styles.main}>{children}</div>
          <div ref={onContainerChange} className="contents" />
        </div>
      </div>
    </div>
  );
}
