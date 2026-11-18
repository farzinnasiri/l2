"use client";

import { useEffect, useState } from "react";

/** Canvas 2D resolves the theme's OKLCH into sRGB for three.js, including live theme changes. */
export function useWorldAccent() {
  const [accent, setAccent] = useState("#808080");
  useEffect(() => {
    const probe = document.createElement("span");
    probe.style.color = "var(--primary)";
    probe.hidden = true;
    document.body.append(probe);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    const read = () => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = getComputedStyle(probe).color;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
      setAccent(`#${[r, g, b].map(n => n.toString(16).padStart(2, "0")).join("")}`);
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, { attributes: true });
    return () => { observer.disconnect(); probe.remove(); };
  }, []);
  return accent;
}
