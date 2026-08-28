const SELECTION_HIGHLIGHT_ATTRIBUTE = "data-l2-selection-highlight";

function selectionRects(range: Range) {
  const clientRects = typeof range.getClientRects === "function"
    ? Array.from(range.getClientRects())
    : [];
  const normalize = (rect: DOMRect | DOMRectReadOnly) => ({
    left: rect.left,
    top: rect.top,
    width: rect.width || rect.right - rect.left,
    height: rect.height || rect.bottom - rect.top,
  });
  const visibleRects = clientRects.map(normalize).filter((rect) => rect.width > 0 && rect.height > 0);
  if (visibleRects.length > 0) return visibleRects;

  const boundingRect = normalize(range.getBoundingClientRect());
  return boundingRect.width > 0 && boundingRect.height > 0 ? [boundingRect] : [];
}

export function showSelectionHighlight(range: Range) {
  clearSelectionHighlight();
  if (typeof document === "undefined") return;

  for (const rect of selectionRects(range)) {
    const highlight = document.createElement("span");
    highlight.setAttribute(SELECTION_HIGHLIGHT_ATTRIBUTE, "");
    highlight.setAttribute("aria-hidden", "true");
    Object.assign(highlight.style, {
      position: "fixed",
      left: `${rect.left}px`,
      top: `${rect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      borderRadius: "3px",
      backgroundColor: "var(--primary)",
      opacity: "0.26",
      pointerEvents: "none",
      zIndex: "250",
    });
    document.body.appendChild(highlight);
  }
}

export function clearSelectionHighlight() {
  if (typeof document !== "undefined") {
    document.querySelectorAll(`[${SELECTION_HIGHLIGHT_ATTRIBUTE}]`).forEach((highlight) => highlight.remove());
  }
}
